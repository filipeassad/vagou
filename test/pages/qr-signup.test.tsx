import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CID, me, membership, meRoute, UNIT_ID } from '../fixtures.ts';
import { apiError, mockApi } from '../mock-api.ts';
import { renderRoute } from '../render.tsx';

const condo = {
  name: 'Residencial A',
  blocks: [
    { id: 'b1', name: 'Bloco 1', units: [{ id: 'u11', number: '11' }] },
    {
      id: 'b2',
      name: 'Bloco 2',
      units: [
        { id: UNIT_ID, number: '101' },
        { id: 'u202', number: '202' },
      ],
    },
  ],
};
const publicCondo = { 'GET /v1/public/condominiums/K7M2Q9XA': { body: condo } };
const pendingMe = me([membership({ status: 'pending' })]);
const tokenReply = { body: { access_token: 't', token_type: 'Bearer', expires_in: 900 } };

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

async function chooseUnit(block: string, unit: string) {
  fill('Bloco ou torre', block);
  await waitFor(() =>
    expect(screen.getByLabelText('Unidade').hasAttribute('disabled')).toBe(false),
  );
  fill('Unidade', unit);
}

describe('cadastro pelo QR Code (T6, req. 6–9)', () => {
  it('só as unidades do bloco escolhido aparecem', async () => {
    mockApi(publicCondo);
    renderRoute('/c/k7m2q9xa');

    await screen.findByRole('heading', { name: 'Residencial A' });
    fill('Bloco ou torre', 'b2');
    const options = within(screen.getByLabelText('Unidade'))
      .getAllByRole('option')
      .map((o) => o.textContent);
    expect(options).toEqual(['Escolha', '101', '202']);
  });

  it('cadastra, entra e vai para a espera da aprovação', async () => {
    let loggedIn = false;
    const api = mockApi({
      ...publicCondo,
      'POST /v1/public/condominiums/K7M2Q9XA/signup': {
        status: 201,
        body: { membership_id: pendingMe.memberships[0]!.id, status: 'pending' },
      },
      'POST /v1/auth/login': () => {
        loggedIn = true;
        return tokenReply;
      },
      'GET /v1/me': () => (loggedIn ? { body: pendingMe } : apiError(401, 'UNAUTHENTICATED')),
    });
    const { router } = renderRoute('/c/K7M2Q9XA');
    await screen.findByLabelText('Nome completo');

    fill('Nome completo', ' Carlos Lima ');
    fill('E-mail', 'carlos@example.com');
    fill('Telefone', '(67) 99999-0000');
    fill('Senha', 'senha-do-carlos');
    await chooseUnit('b2', UNIT_ID);
    fireEvent.click(screen.getByRole('radio', { name: 'Inquilino' }));
    fireEvent.click(screen.getByRole('button', { name: 'Enviar cadastro' }));

    await screen.findByRole('heading', { name: 'Aguardando aprovação do síndico' });
    expect(router.state.location.pathname).toBe(`/condominios/${CID}`);
    expect(api.callsTo('POST', '/v1/public/condominiums/K7M2Q9XA/signup')[0]!.body).toEqual({
      name: 'Carlos Lima',
      email: 'carlos@example.com',
      phone: '(67) 99999-0000',
      password: 'senha-do-carlos',
      unit_id: UNIT_ID,
      unit_relation: 'tenant',
    });
    expect(api.callsTo('POST', '/v1/auth/login')[0]!.body).toMatchObject({
      email: 'carlos@example.com',
      client: 'web',
    });
  });

  it('e-mail já cadastrado: oferece entrar e voltar para este link', async () => {
    mockApi({
      ...publicCondo,
      'POST /v1/public/condominiums/K7M2Q9XA/signup': apiError(409, 'EMAIL_ALREADY_REGISTERED'),
    });
    renderRoute('/c/K7M2Q9XA');
    await screen.findByLabelText('Nome completo');
    fill('Nome completo', 'Carlos Lima');
    fill('E-mail', 'carlos@example.com');
    fill('Telefone', '(67) 99999-0000');
    fill('Senha', 'senha-do-carlos');
    await chooseUnit('b1', 'u11');

    fireEvent.click(screen.getByRole('button', { name: 'Enviar cadastro' }));

    await screen.findByRole('heading', { name: 'Você já tem conta no Vagou' });
    expect(screen.getByRole('link', { name: 'Entrar e continuar' }).getAttribute('href')).toBe(
      '/entrar?voltar=%2Fc%2FK7M2Q9XA',
    );
  });

  it('quem já tem conta e está logado só escolhe a unidade (POST /v1/me/memberships)', async () => {
    let joined = false;
    const api = mockApi(
      {
        ...publicCondo,
        'GET /v1/me': () => ({ body: joined ? pendingMe : me([]) }),
        'POST /v1/me/memberships': () => {
          joined = true;
          return {
            status: 201,
            body: { membership_id: pendingMe.memberships[0]!.id, status: 'pending' },
          };
        },
      },
      { loggedIn: true },
    );
    renderRoute('/c/K7M2Q9XA');

    await screen.findByText(/Você está entrando como Carla Souza/);
    expect(screen.queryByLabelText('Senha')).toBeNull();
    await chooseUnit('b2', 'u202');
    fireEvent.click(screen.getByRole('button', { name: 'Enviar cadastro' }));

    await screen.findByRole('heading', { name: 'Aguardando aprovação do síndico' });
    expect(api.callsTo('POST', '/v1/me/memberships')[0]!.body).toEqual({
      public_code: 'K7M2Q9XA',
      unit_id: 'u202',
      unit_relation: 'owner',
    });
  });

  it('quem já tem vínculo com este condomínio vai direto para ele', async () => {
    mockApi({ ...publicCondo, ...meRoute(me()) }, { loggedIn: true });
    const { router } = renderRoute('/c/K7M2Q9XA');

    await screen.findByRole('heading', { name: 'Bem-vindo ao Residencial A' });
    expect(router.state.location.pathname).toBe(`/condominios/${CID}`);
  });

  it('código inexistente explica o que fazer', async () => {
    mockApi({
      'GET /v1/public/condominiums/ZZZZZZZZ': apiError(404, 'CONDOMINIUM_NOT_FOUND'),
    });
    renderRoute('/c/ZZZZZZZZ');

    await screen.findByRole('heading', { name: 'Não encontramos este condomínio' });
  });

  it('erro de campo da API aparece no campo', async () => {
    mockApi({
      ...publicCondo,
      'POST /v1/public/condominiums/K7M2Q9XA/signup': {
        status: 400,
        body: {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Dados inválidos.',
            details: [{ field: '/phone', message: 'Telefone inválido' }],
          },
        },
      },
    });
    renderRoute('/c/K7M2Q9XA');
    await screen.findByLabelText('Nome completo');
    fill('Nome completo', 'Carlos Lima');
    fill('E-mail', 'carlos@example.com');
    fill('Telefone', '12345678');
    fill('Senha', 'senha-do-carlos');
    await chooseUnit('b1', 'u11');

    fireEvent.click(screen.getByRole('button', { name: 'Enviar cadastro' }));

    await screen.findByText('Telefone inválido');
    expect(screen.getByLabelText('Telefone').getAttribute('aria-invalid')).toBe('true');
  });
});
