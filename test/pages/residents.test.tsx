import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Resident } from '../../src/pages/manager/ResidentsPage.tsx';
import { CID, me, membership, meRoute } from '../fixtures.ts';
import { apiError, mockApi } from '../mock-api.ts';
import { renderRoute } from '../render.tsx';

const base = `/v1/condominiums/${CID}`;

function resident(id: string, name: string, overrides: Partial<Resident> = {}): Resident {
  return {
    id,
    role: 'resident',
    status: 'pending',
    unit_relation: 'owner',
    can_list_spots: false,
    rejection_reason: null,
    created_at: '2026-11-20T15:00:00.000Z',
    decided_at: null,
    user: { id: `u-${id}`, name, email: `${id}@example.com`, phone: '67999990000' },
    unit: { id: 'unit', number: '101', block: { id: 'b', name: 'Bloco 2' } },
    ...overrides,
  };
}

/** API com estado: as ações mudam a lista, como a de verdade. */
function residentsApi(
  residents: Resident[],
  { tenantsCanListSpots = true, rejectPatch = false } = {},
) {
  const find = (id: string) => residents.find((r) => r.id === id)!;
  return mockApi(
    {
      ...meRoute(me([membership({ role: 'manager' })])),
      [`GET ${base}`]: {
        body: {
          id: CID,
          name: 'Residencial A',
          address: 'Rua das Flores, 100',
          tenants_can_list_spots: tenantsCanListSpots,
          invite_validity_days: 7,
          timezone: 'America/Sao_Paulo',
        },
      },
      [`GET ${base}/memberships`]: () => ({ body: { items: residents } }),
      [`POST ${base}/memberships/:id/approve`]: ({ params, body }) => {
        Object.assign(find(params.id!), { status: 'approved', ...(body as object) });
        return { status: 204 };
      },
      [`POST ${base}/memberships/:id/reject`]: ({ params, body }) => {
        Object.assign(find(params.id!), {
          status: 'rejected',
          rejection_reason: (body as { reason?: string }).reason ?? null,
        });
        return { status: 204 };
      },
      [`PATCH ${base}/memberships/:id`]: ({ params, body }) => {
        const target = find(params.id!);
        const wants = (body as { can_list_spots: boolean }).can_list_spots;
        if (rejectPatch || (wants && target.unit_relation === 'tenant' && !tenantsCanListSpots)) {
          return apiError(
            409,
            'TENANTS_CANNOT_LIST_SPOTS',
            'Este condomínio não permite inquilinos.',
          );
        }
        target.can_list_spots = wants;
        return { status: 204 };
      },
      [`POST ${base}/memberships/:id/remove`]: ({ params }) => {
        residents.splice(residents.indexOf(find(params.id!)), 1);
        return { status: 204 };
      },
    },
    { loggedIn: true },
  );
}

const card = (name: string) => screen.getByRole('article', { name });

describe('moradores (T9, req. 15–19 e 24)', () => {
  it('aprova com "pode anunciar" e o morador passa para a aba de aprovados', async () => {
    const api = residentsApi([resident('r1', 'Carlos Lima')]);
    renderRoute(`/condominios/${CID}/moradores`);

    await screen.findByRole('article', { name: 'Carlos Lima' });
    screen.getByRole('radio', { name: 'Pendentes (1)' });
    fireEvent.click(within(card('Carlos Lima')).getByLabelText('Pode anunciar vagas'));
    fireEvent.click(within(card('Carlos Lima')).getByRole('button', { name: 'Aprovar' }));

    await screen.findByRole('radio', { name: 'Aprovados (1)' });
    expect(api.callsTo('POST', `${base}/memberships/r1/approve`)[0]!.body).toEqual({
      can_list_spots: true,
    });
    expect(screen.queryByRole('article', { name: 'Carlos Lima' })).toBeNull();
    screen.getByText('Nenhum cadastro esperando aprovação.');
  });

  it('inquilino com a regra desligada: "pode anunciar" não fica marcável', async () => {
    residentsApi([resident('r1', 'Tiago', { unit_relation: 'tenant' })], {
      tenantsCanListSpots: false,
    });
    renderRoute(`/condominios/${CID}/moradores`);

    await screen.findByRole('article', { name: 'Tiago' });
    const checkbox = within(card('Tiago')).getByLabelText('Pode anunciar vagas');
    expect(checkbox.hasAttribute('disabled')).toBe(true);
    within(card('Tiago')).getByText('Este condomínio não permite que inquilinos anunciem vagas.');
  });

  it('recusa com motivo (opcional)', async () => {
    const api = residentsApi([resident('r1', 'Carlos Lima'), resident('r2', 'Bia Reis')]);
    renderRoute(`/condominios/${CID}/moradores`);
    await screen.findByRole('article', { name: 'Carlos Lima' });

    fireEvent.click(within(card('Carlos Lima')).getByRole('button', { name: 'Recusar' }));
    fireEvent.change(within(card('Carlos Lima')).getByLabelText('Motivo (o morador vai ver)'), {
      target: { value: '  Você mora no 202  ' },
    });
    fireEvent.click(within(card('Carlos Lima')).getByRole('button', { name: 'Confirmar recusa' }));
    await screen.findByRole('radio', { name: 'Recusados (1)' });

    fireEvent.click(within(card('Bia Reis')).getByRole('button', { name: 'Recusar' }));
    fireEvent.click(within(card('Bia Reis')).getByRole('button', { name: 'Confirmar recusa' }));
    await screen.findByRole('radio', { name: 'Recusados (2)' });

    expect(api.callsTo('POST', `${base}/memberships/r1/reject`)[0]!.body).toEqual({
      reason: 'Você mora no 202',
    });
    expect(api.callsTo('POST', `${base}/memberships/r2/reject`)[0]!.body).toEqual({});
  });

  it('aprovado: liga "pode anunciar"; se a API recusar, mostra o erro e a caixa volta', async () => {
    const api = residentsApi(
      [
        resident('r1', 'Ana Dona', { status: 'approved' }),
        resident('r2', 'Tiago', { status: 'approved', unit_relation: 'tenant' }),
      ],
      { tenantsCanListSpots: true },
    );
    renderRoute(`/condominios/${CID}/moradores?status=approved`);
    await screen.findByRole('article', { name: 'Ana Dona' });

    const ana = within(card('Ana Dona')).getByLabelText('Pode anunciar vagas') as HTMLInputElement;
    fireEvent.click(ana);
    await waitFor(() =>
      expect(api.callsTo('PATCH', `${base}/memberships/r1`)[0]?.body).toEqual({
        can_list_spots: true,
      }),
    );
    await waitFor(() => expect(ana.checked).toBe(true));
  });

  it('API recusa a mudança de permissão: erro no cartão e a caixa volta a desmarcada', async () => {
    residentsApi([resident('r2', 'Tiago', { status: 'approved', unit_relation: 'tenant' })], {
      rejectPatch: true,
    });
    renderRoute(`/condominios/${CID}/moradores?status=approved`);
    await screen.findByRole('article', { name: 'Tiago' });

    const box = within(card('Tiago')).getByLabelText('Pode anunciar vagas') as HTMLInputElement;
    fireEvent.click(box);

    await within(card('Tiago')).findByText('Este condomínio não permite inquilinos.');
    await waitFor(() => expect(box.checked).toBe(false));
  });

  it('inquilino sem permissão e regra desligada: a caixa já vem travada', async () => {
    residentsApi([resident('r2', 'Tiago', { status: 'approved', unit_relation: 'tenant' })], {
      tenantsCanListSpots: false,
    });
    renderRoute(`/condominios/${CID}/moradores?status=approved`);
    await screen.findByRole('article', { name: 'Tiago' });

    const box = within(card('Tiago')).getByLabelText('Pode anunciar vagas') as HTMLInputElement;
    expect(box.disabled).toBe(true);
    expect(box.checked).toBe(false);
  });

  it('remover pede confirmação e tira o morador da lista', async () => {
    const api = residentsApi([resident('r1', 'Carlos Lima', { status: 'approved' })]);
    renderRoute(`/condominios/${CID}/moradores?status=approved`);
    await screen.findByRole('article', { name: 'Carlos Lima' });

    fireEvent.click(
      within(card('Carlos Lima')).getByRole('button', { name: 'Remover do condomínio' }),
    );
    expect(api.callsTo('POST', `${base}/memberships/r1/remove`)).toHaveLength(0);
    within(card('Carlos Lima')).getByText(/perde o acesso na hora/);
    fireEvent.click(within(card('Carlos Lima')).getByRole('button', { name: 'Confirmar remoção' }));

    await screen.findByText('Nenhum morador aprovado ainda.');
    expect(api.callsTo('POST', `${base}/memberships/r1/remove`)).toHaveLength(1);
  });

  it('o síndico aparece na lista sem o botão de remover', async () => {
    residentsApi([
      resident('m1', 'Maria Síndica', { role: 'manager', status: 'approved', unit: null }),
    ]);
    renderRoute(`/condominios/${CID}/moradores?status=approved`);

    await screen.findByRole('article', { name: 'Maria Síndica' });
    within(card('Maria Síndica')).getByText('Síndico');
    expect(
      within(card('Maria Síndica')).queryByRole('button', { name: 'Remover do condomínio' }),
    ).toBeNull();
  });

  it('erro de uma ação aparece no cartão certo', async () => {
    mockApi(
      {
        ...meRoute(me([membership({ role: 'manager' })])),
        [`GET ${base}`]: {
          body: {
            id: CID,
            name: 'Residencial A',
            address: 'x',
            tenants_can_list_spots: true,
            invite_validity_days: 7,
            timezone: 'America/Sao_Paulo',
          },
        },
        [`GET ${base}/memberships`]: {
          body: { items: [resident('r1', 'Carlos Lima'), resident('r2', 'Bia Reis')] },
        },
        [`POST ${base}/memberships/r1/approve`]: apiError(
          409,
          'INVALID_MEMBERSHIP_STATUS',
          'Este cadastro não está aguardando aprovação.',
        ),
      },
      { loggedIn: true },
    );
    renderRoute(`/condominios/${CID}/moradores`);
    await screen.findByRole('article', { name: 'Carlos Lima' });

    fireEvent.click(within(card('Carlos Lima')).getByRole('button', { name: 'Aprovar' }));

    await within(card('Carlos Lima')).findByText('Este cadastro não está aguardando aprovação.');
    expect(within(card('Bia Reis')).queryByRole('alert')).toBeNull();
  });

  it('condomínio que sumiu (404 da API) volta para o início', async () => {
    let meCalls = 0;
    mockApi(
      {
        // Depois do 404, o vínculo também some de /v1/me (a API não lista mais).
        'GET /v1/me': () => ({
          body: me(meCalls++ === 0 ? [membership({ role: 'manager' })] : []),
        }),
        [`GET ${base}`]: apiError(404, 'CONDOMINIUM_NOT_FOUND'),
        [`GET ${base}/memberships`]: apiError(404, 'CONDOMINIUM_NOT_FOUND'),
      },
      { loggedIn: true },
    );
    const { router } = renderRoute(`/condominios/${CID}/moradores`);

    await screen.findByRole('heading', { name: 'Você ainda não está em nenhum condomínio' });
    expect(router.state.location.pathname).toBe('/');
  });
});
