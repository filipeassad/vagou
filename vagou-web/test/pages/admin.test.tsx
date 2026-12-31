import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CID, me } from '../fixtures.ts';
import { apiError, mockApi } from '../mock-api.ts';
import { renderRoute } from '../render.tsx';

type Condo = Record<string, unknown> & { id: string; name: string };
const residencialA: Condo = {
  id: CID,
  name: 'Residencial A',
  address: 'Rua das Flores, 100',
  public_code: 'K7M2Q9XA',
  timezone: 'America/Sao_Paulo',
  created_at: '2026-11-22T12:00:00.000Z',
  manager: { id: 'm1', name: 'Ana Prado', email: 'ana@example.com' },
};

function adminApi(condos: Condo[]) {
  return mockApi(
    {
      'GET /v1/me': { body: me([], { is_admin: true, name: 'Admin Vagou' }) },
      'GET /v1/admin/condominiums': () => ({ body: { items: condos } }),
      'POST /v1/admin/condominiums': ({ body }) => {
        const input = body as {
          name: string;
          address: string;
          timezone: string;
          manager: { name: string; email: string };
        };
        const created = {
          id: 'c-novo',
          name: input.name,
          address: input.address,
          public_code: 'NOVO2345',
          timezone: input.timezone,
          created_at: '2026-11-23T12:00:00.000Z',
          manager: { id: 'm-novo', name: input.manager.name, email: input.manager.email },
        };
        condos.push(created);
        return { status: 201, body: created };
      },
      [`POST /v1/admin/condominiums/${CID}/manager`]: ({ body }) => {
        if ((body as { email: string }).email !== 'joao@example.com') {
          return apiError(
            409,
            'NOT_APPROVED_RESIDENT',
            'O novo síndico precisa ser morador aprovado.',
          );
        }
        residencialA.manager = { id: 'u-joao', name: 'João Lima', email: 'joao@example.com' };
        return {
          body: {
            condominium: { id: CID, name: 'Residencial A' },
            manager: { user_id: 'u-joao', name: 'João Lima', email: 'joao@example.com' },
            previous_manager: { user_id: 'm1', name: 'Ana Prado', became: 'resident' },
          },
        };
      },
    },
    { loggedIn: true },
  );
}

function fill(scope: HTMLElement, label: string, value: string) {
  fireEvent.change(within(scope).getByLabelText(label), { target: { value } });
}

describe('tela do admin (T14, req. 1 e 5)', () => {
  it('lista os condomínios com síndico e código do QR Code', async () => {
    adminApi([residencialA, { ...residencialA, id: 'c2', name: 'Residencial B', manager: null }]);
    renderRoute('/admin');

    const a = await screen.findByRole('article', { name: 'Residencial A' });
    within(a).getByText('K7M2Q9XA');
    within(a).getByText('Ana Prado');
    within(screen.getByRole('article', { name: 'Residencial B' })).getByText('Sem síndico');
  });

  it('cadastra condomínio e síndico; o síndico recebe o e-mail para definir a senha', async () => {
    const api = adminApi([]);
    renderRoute('/admin');
    const form = await screen.findByRole('form', { name: 'Novo condomínio' });

    fill(form, 'Nome do condomínio', ' Residencial C ');
    fill(form, 'Endereço', 'Av. Brasil, 1');
    fill(form, 'Fuso horário', 'America/Campo_Grande');
    fill(form, 'Nome do síndico', 'Bruno Dias');
    fill(form, 'E-mail do síndico', 'bruno@example.com');
    fireEvent.click(within(form).getByRole('button', { name: 'Cadastrar condomínio' }));

    await screen.findByText(/Bruno Dias recebeu um e-mail para definir a senha/);
    screen.getByText('NOVO2345', { selector: 'strong' });
    expect(api.callsTo('POST', '/v1/admin/condominiums')[0]!.body).toEqual({
      name: 'Residencial C',
      address: 'Av. Brasil, 1',
      timezone: 'America/Campo_Grande',
      manager: { name: 'Bruno Dias', email: 'bruno@example.com' },
    });
    await screen.findByRole('article', { name: 'Residencial C' });
  });

  it('troca o síndico pelo e-mail de um morador aprovado; erro da API aparece', async () => {
    adminApi([residencialA]);
    renderRoute('/admin');
    const card = await screen.findByRole('article', { name: 'Residencial A' });

    fireEvent.click(within(card).getByRole('button', { name: 'Trocar síndico' }));
    fill(card, 'E-mail do novo síndico', 'carla@example.com');
    fireEvent.click(within(card).getByRole('button', { name: 'Confirmar troca' }));
    await within(card).findByText('O novo síndico precisa ser morador aprovado.');

    fireEvent.click(within(card).getByRole('button', { name: 'Trocar síndico' }));
    fill(card, 'E-mail do novo síndico', 'joao@example.com');
    fireEvent.click(within(card).getByRole('button', { name: 'Confirmar troca' }));
    await within(card).findByText('João Lima agora é o síndico.');
    await waitFor(() => within(card).getByText('João Lima', { selector: 'strong' }));
  });

  it('quem não é admin não vê a tela', async () => {
    mockApi({ 'GET /v1/me': { body: me([]) } }, { loggedIn: true });
    const { router } = renderRoute('/admin');

    await screen.findByRole('heading', { name: 'Você ainda não está em nenhum condomínio' });
    expect(router.state.location.pathname).toBe('/');
  });
});
