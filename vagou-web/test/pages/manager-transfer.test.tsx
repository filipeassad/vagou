import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { MyMembership } from '../../src/lib/me.ts';
import { BLOCK_ID, CID, me, membership, UNIT_ID } from '../fixtures.ts';
import { mockApi } from '../mock-api.ts';
import { renderRoute } from '../render.tsx';

const base = `/v1/condominiums/${CID}`;
const condo = {
  id: CID,
  name: 'Residencial A',
  address: 'x',
  tenants_can_list_spots: true,
  invite_validity_days: 7,
  timezone: 'America/Sao_Paulo',
};
const joao = {
  id: 'r-joao',
  role: 'resident',
  status: 'approved',
  unit_relation: 'owner',
  can_list_spots: false,
  rejection_reason: null,
  created_at: '2026-11-20T15:00:00.000Z',
  decided_at: null,
  user: { id: 'u-joao', name: 'João Lima', email: 'joao@example.com', phone: null },
  unit: { id: 'u202', number: '202', block: { id: BLOCK_ID, name: 'Bloco 2' } },
};

/** Síndica Maria; a API troca o papel como a de verdade (com ou sem unidade). */
function transferApi(maria: MyMembership) {
  let current: MyMembership[] = [maria];
  return mockApi(
    {
      'GET /v1/me': () => ({ body: me(current, { name: 'Maria Souza' }) }),
      [`GET ${base}`]: { body: condo },
      [`GET ${base}/memberships`]: { body: { items: [joao] } },
      [`POST ${base}/manager`]: () => {
        const became = maria.unit ? 'resident' : 'removed';
        current = became === 'resident' ? [{ ...maria, role: 'resident' }] : [];
        return {
          body: {
            condominium: { id: CID, name: 'Residencial A' },
            manager: { user_id: 'u-joao', name: 'João Lima', email: 'joao@example.com' },
            previous_manager: { user_id: 'u-maria', name: 'Maria Souza', became },
          },
        };
      },
    },
    { loggedIn: true },
  );
}

async function openTransfer() {
  const card = await screen.findByRole('article', { name: 'João Lima' });
  fireEvent.click(within(card).getByRole('button', { name: 'Passar o papel de síndico' }));
  return card;
}

describe('troca de síndico (T13, req. 5)', () => {
  it('síndica com unidade passa o papel, continua moradora e perde as abas de gestão', async () => {
    const api = transferApi(membership({ role: 'manager' }));
    const { router } = renderRoute(`/condominios/${CID}/moradores?status=approved`);

    const card = await openTransfer();
    within(card).getByText(/Você continua morador da sua unidade/);
    fireEvent.click(within(card).getByRole('button', { name: 'Confirmar troca de síndico' }));

    await screen.findByRole('heading', { name: 'Bem-vindo ao Residencial A' });
    expect(router.state.location.pathname).toBe(`/condominios/${CID}`);
    expect(screen.queryByRole('navigation', { name: 'Gestão do condomínio' })).toBeNull();
    expect(api.callsTo('POST', `${base}/manager`)[0]!.body).toEqual({ membership_id: 'r-joao' });
  });

  it('síndica sem unidade é avisada de que sai do condomínio; depois da troca, vai ao início', async () => {
    transferApi(membership({ role: 'manager', unit: null, unit_relation: null }));
    const { router } = renderRoute(`/condominios/${CID}/moradores?status=approved`);

    const card = await openTransfer();
    within(card).getByText(/ao passar o papel, você sai do condomínio/);
    fireEvent.click(within(card).getByRole('button', { name: 'Confirmar troca de síndico' }));

    await screen.findByRole('heading', { name: 'Você ainda não está em nenhum condomínio' });
    expect(router.state.location.pathname).toBe('/');
  });

  it('cancelar a troca não chama a API', async () => {
    const api = transferApi(membership({ role: 'manager' }));
    renderRoute(`/condominios/${CID}/moradores?status=approved`);

    const card = await openTransfer();
    fireEvent.click(within(card).getByRole('button', { name: 'Cancelar' }));

    within(card).getByRole('button', { name: 'Passar o papel de síndico' });
    expect(api.callsTo('POST', `${base}/manager`)).toHaveLength(0);
  });
});

describe('minha unidade (T13; T23 da API)', () => {
  it('síndico sem unidade informa a unidade na aba Condomínio', async () => {
    let maria = membership({ role: 'manager', unit: null, unit_relation: null });
    const api = mockApi(
      {
        'GET /v1/me': () => ({ body: me([maria]) }),
        [`GET ${base}`]: { body: condo },
        [`GET ${base}/blocks`]: {
          body: {
            items: [{ id: BLOCK_ID, name: 'Bloco 2', units: [{ id: UNIT_ID, number: '101' }] }],
          },
        },
        [`PATCH ${base}/memberships/me`]: () => {
          maria = membership({ role: 'manager' });
          return { status: 204 };
        },
      },
      { loggedIn: true },
    );
    renderRoute(`/condominios/${CID}/condominio`);
    const form = await screen.findByRole('form', { name: 'Minha unidade' });
    within(form).getByText(/Sem unidade, você sai do condomínio na troca/);

    fireEvent.change(within(form).getByLabelText('Unidade'), { target: { value: UNIT_ID } });
    fireEvent.click(within(form).getByRole('button', { name: 'Salvar minha unidade' }));

    await within(form).findByText('Unidade salva.');
    expect(api.callsTo('PATCH', `${base}/memberships/me`)[0]!.body).toEqual({
      unit_id: UNIT_ID,
      unit_relation: 'owner',
    });
    await waitFor(() => within(form).getByText('Você mora em'));
  });
});
