import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { apiError, mockApi } from '../mock-api.ts';
import { renderRoute } from '../render.tsx';

const TOKEN = 'a'.repeat(43);
const health = { 'GET /v1/health': { body: { status: 'ok' } } };
const tokenReply = { body: { access_token: 'token-novo', token_type: 'Bearer', expires_in: 900 } };

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe('entrar (T4, req. 20 e 22)', () => {
  it('entra com e-mail e senha (client web) e vai para o início', async () => {
    const api = mockApi({ ...health, 'POST /v1/auth/login': tokenReply });
    const { router, session } = renderRoute('/entrar');

    await screen.findByLabelText('E-mail');
    fill('E-mail', '  carla@example.com ');
    fill('Senha', 'senha-da-carla');
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(api.callsTo('POST', '/v1/auth/login')[0]!.body).toEqual({
      email: 'carla@example.com',
      password: 'senha-da-carla',
      client: 'web',
    });
    expect(session.isAuthenticated()).toBe(true);
  });

  it('volta para a página pedida (?voltar=), mas só dentro do app', async () => {
    mockApi({ ...health, 'POST /v1/auth/login': tokenReply });
    const inside = renderRoute('/entrar?voltar=%2Fcondominios%2Fabc');
    await screen.findByText('Entre para continuar.');
    fill('E-mail', 'carla@example.com');
    fill('Senha', 'senha-da-carla');
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    await waitFor(() => expect(inside.router.state.location.pathname).toBe('/condominios/abc'));
    inside.unmount();

    const outside = renderRoute('/entrar?voltar=%2F%2Fsite-malicioso.com');
    await screen.findByLabelText('E-mail');
    fill('E-mail', 'carla@example.com');
    fill('Senha', 'senha-da-carla');
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    await waitFor(() => expect(outside.router.state.location.pathname).toBe('/'));
  });

  it('senha errada mostra a mensagem da API; bloqueio também pausa o botão', async () => {
    let attempts = 0;
    mockApi({
      'POST /v1/auth/login': () =>
        ++attempts === 1
          ? apiError(401, 'INVALID_CREDENTIALS', 'E-mail ou senha incorretos.')
          : apiError(429, 'LOGIN_BLOCKED', 'Muitas tentativas erradas. Aguarde 15 minutos.'),
    });
    renderRoute('/entrar');
    await screen.findByLabelText('E-mail');
    fill('E-mail', 'carla@example.com');
    fill('Senha', 'errada');

    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    expect((await screen.findByRole('alert')).textContent).toBe('E-mail ou senha incorretos.');
    expect(screen.getByRole('button', { name: 'Entrar' }).hasAttribute('disabled')).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    await screen.findByText('Muitas tentativas erradas. Aguarde 15 minutos.');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Entrar' }).hasAttribute('disabled')).toBe(true),
    );
  });

  it('quem já tem sessão não vê a tela de login', async () => {
    mockApi(health, { loggedIn: true });
    const { router } = renderRoute('/entrar');

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });
});

describe('esqueci minha senha (T4, req. 21)', () => {
  it('mostra a mesma resposta, exista o e-mail ou não', async () => {
    const api = mockApi({
      'POST /v1/auth/forgot-password': { status: 202, body: { status: 'ok' } },
    });
    renderRoute('/esqueci-senha');
    await screen.findByLabelText('E-mail');

    fill('E-mail', ' ninguem@example.com ');
    fireEvent.click(screen.getByRole('button', { name: 'Enviar link' }));

    await screen.findByText(/Se houver uma conta com esse e-mail/);
    expect(api.callsTo('POST', '/v1/auth/forgot-password')[0]!.body).toEqual({
      email: 'ninguem@example.com',
    });
  });
});

describe('redefinir e definir senha (T4, req. 1 e 21)', () => {
  it('lê o token do link, apaga da barra de endereço e manda no corpo', async () => {
    const api = mockApi({ 'POST /v1/auth/reset-password': { status: 204 } });
    const { router } = renderRoute(`/redefinir-senha#token=${TOKEN}`);

    await screen.findByRole('heading', { name: 'Crie uma senha nova' });
    await waitFor(() => expect(router.state.location.hash).toBe(''));
    fill('Senha nova', 'uma frase bem grande');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar senha' }));

    await screen.findByText(/Senha alterada/);
    expect(api.callsTo('POST', '/v1/auth/reset-password')[0]!.body).toEqual({
      token: TOKEN,
      password: 'uma frase bem grande',
    });
    screen.getByRole('link', { name: 'Entrar' });
  });

  it('link vencido ou usado oferece pedir outro', async () => {
    mockApi({
      'POST /v1/auth/reset-password': apiError(
        400,
        'INVALID_RESET_TOKEN',
        'Este link de redefinição é inválido ou já venceu.',
      ),
    });
    renderRoute(`/redefinir-senha#token=${TOKEN}`);
    await screen.findByLabelText('Senha nova');

    fill('Senha nova', 'uma frase bem grande');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar senha' }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('inválido ou já venceu');
    screen.getByRole('link', { name: 'Pedir um novo link' });
  });

  it('primeiro acesso do síndico usa o texto de "definir senha"', async () => {
    mockApi({ 'POST /v1/auth/reset-password': { status: 204 } });
    renderRoute(`/definir-senha#token=${TOKEN}`);

    await screen.findByRole('heading', { name: 'Defina a sua senha' });
    fill('Senha nova', 'uma frase bem grande');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar senha' }));

    await screen.findByText(/Senha definida/);
  });

  it('sem token no link: explica e oferece pedir outro', async () => {
    renderRoute('/redefinir-senha');

    await screen.findByRole('heading', { name: 'Link incompleto' });
    screen.getByRole('link', { name: 'Pedir um novo link' });
  });
});
