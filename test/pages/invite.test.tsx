import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CID, me, meRoute } from '../fixtures.ts';
import { apiError, mockApi } from '../mock-api.ts';
import { renderRoute } from '../render.tsx';

const TOKEN = 'c'.repeat(43);
const invite = {
  condominium: { name: 'Residencial A' },
  unit: { number: '101', block: { name: 'Bloco 2' } },
  unit_relation: 'owner',
  expires_at: '2026-11-30T17:05:00.000Z',
};
const accepted = {
  status: 201,
  body: {
    membership_id: 'm1',
    status: 'approved',
    condominium: { id: CID, name: 'Residencial A' },
  },
};
const lookup = { 'POST /v1/public/invites/lookup': { body: invite } };
const tokenReply = { body: { access_token: 't', token_type: 'Bearer', expires_in: 900 } };

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe('aceite de convite (T7, req. 10 e 12–14)', () => {
  it('mostra condomínio, unidade e validade no fuso do condomínio; o token sai da URL', async () => {
    const api = mockApi(lookup);
    const { router } = renderRoute(`/convite#token=${TOKEN}`);

    await screen.findByRole('heading', { name: 'Residencial A' });
    screen.getByText('Bloco 2 · 101');
    // 17:05 UTC = 14:05 em São Paulo.
    screen.getByText('Vale até 30/11/2026, 14:05.');
    expect(router.state.location.hash).toBe('');
    expect(api.callsTo('POST', '/v1/public/invites/lookup')[0]!.body).toEqual({ token: TOKEN });
  });

  it('cria a conta já aprovada, entra e vai para o condomínio', async () => {
    let loggedIn = false;
    const api = mockApi({
      ...lookup,
      'POST /v1/public/invites/accept': accepted,
      'POST /v1/auth/login': () => {
        loggedIn = true;
        return tokenReply;
      },
      'GET /v1/me': () => (loggedIn ? { body: me() } : apiError(401, 'UNAUTHENTICATED')),
    });
    const { router } = renderRoute(`/convite#token=${TOKEN}`);
    await screen.findByLabelText('Nome completo');

    fill('Nome completo', 'Carla Souza');
    fill('E-mail', 'carla@example.com');
    fill('Telefone', '67 99999-4321');
    fill('Senha', 'senha-da-carla');
    fireEvent.click(screen.getByRole('button', { name: 'Criar conta e entrar' }));

    await screen.findByRole('heading', { name: 'Bem-vindo ao Residencial A' });
    expect(router.state.location.pathname).toBe(`/condominios/${CID}`);
    expect(api.callsTo('POST', '/v1/public/invites/accept')[0]!.body).toEqual({
      token: TOKEN,
      name: 'Carla Souza',
      email: 'carla@example.com',
      phone: '67 99999-4321',
      password: 'senha-da-carla',
    });
  });

  it('e-mail já cadastrado: entra na própria tela e aceita com a conta existente', async () => {
    let loggedIn = false;
    const api = mockApi({
      ...lookup,
      'POST /v1/public/invites/accept': apiError(409, 'EMAIL_ALREADY_REGISTERED'),
      'POST /v1/auth/login': () => {
        loggedIn = true;
        return tokenReply;
      },
      'POST /v1/me/invites/accept': accepted,
      'GET /v1/me': () => (loggedIn ? { body: me() } : apiError(401, 'UNAUTHENTICATED')),
    });
    renderRoute(`/convite#token=${TOKEN}`);
    await screen.findByLabelText('Nome completo');
    fill('Nome completo', 'Carla Souza');
    fill('E-mail', 'carla@example.com');
    fill('Telefone', '67 99999-4321');
    fill('Senha', 'senha-qualquer');
    fireEvent.click(screen.getByRole('button', { name: 'Criar conta e entrar' }));

    await screen.findByText(/já tem conta no Vagou/);
    expect((screen.getByLabelText('E-mail') as HTMLInputElement).value).toBe('carla@example.com');
    fill('Senha', 'senha-da-carla');
    fireEvent.click(screen.getByRole('button', { name: 'Entrar e aceitar' }));

    await screen.findByRole('heading', { name: 'Bem-vindo ao Residencial A' });
    expect(api.callsTo('POST', '/v1/me/invites/accept')[0]!.body).toEqual({ token: TOKEN });
  });

  it('quem já está logado só aceita', async () => {
    const api = mockApi(
      { ...lookup, 'POST /v1/me/invites/accept': accepted, ...meRoute(me()) },
      { loggedIn: true },
    );
    renderRoute(`/convite#token=${TOKEN}`);

    fireEvent.click(await screen.findByRole('button', { name: 'Aceitar convite' }));

    await screen.findByRole('heading', { name: 'Bem-vindo ao Residencial A' });
    expect(api.callsTo('POST', '/v1/me/invites/accept')).toHaveLength(1);
  });

  it.each([
    ['INVITE_USED', 'Este convite já foi usado. Peça um novo convite ao síndico.'],
    ['INVITE_EXPIRED', 'Este convite venceu. Peça um novo convite ao síndico.'],
    ['INVITE_REVOKED', 'Este convite foi cancelado. Peça um novo convite ao síndico.'],
  ])('%s: tela final pedindo um novo convite ao síndico', async (code, message) => {
    mockApi({ 'POST /v1/public/invites/lookup': apiError(410, code, message) });
    renderRoute(`/convite#token=${TOKEN}`);

    await screen.findByRole('heading', { name: 'Este convite não vale mais' });
    screen.getByText(message);
    screen.getByText('Peça um novo convite ao síndico do seu condomínio.');
  });

  it('convite usado por outra pessoa no meio do caminho também cai na tela final', async () => {
    mockApi({
      ...lookup,
      'POST /v1/public/invites/accept': apiError(410, 'INVITE_USED', 'Este convite já foi usado.'),
    });
    renderRoute(`/convite#token=${TOKEN}`);
    await screen.findByLabelText('Nome completo');
    fill('Nome completo', 'Pedro');
    fill('E-mail', 'pedro@example.com');
    fill('Telefone', '67 99999-4321');
    fill('Senha', 'senha-do-pedro');

    fireEvent.click(screen.getByRole('button', { name: 'Criar conta e entrar' }));

    await screen.findByRole('heading', { name: 'Este convite não vale mais' });
  });

  it('link sem token explica o problema', async () => {
    renderRoute('/convite');

    await screen.findByRole('heading', { name: 'Este convite não vale mais' });
    await waitFor(() => screen.getByText(/link do convite está incompleto/));
  });
});
