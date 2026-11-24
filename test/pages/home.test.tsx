import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CID, CID_B, me, membership, meRoute } from '../fixtures.ts';
import { apiError, mockApi } from '../mock-api.ts';
import { renderRoute } from '../render.tsx';

const condoB = {
  id: CID_B,
  name: 'Residencial B',
  timezone: 'America/Sao_Paulo',
  public_code: 'B2B2B2B2',
};

describe('início pelo vínculo (T5, req. 15 e 26)', () => {
  it('sem sessão: vai para o login e volta depois', async () => {
    mockApi({});
    const { router } = renderRoute('/');

    await waitFor(() => expect(router.state.location.pathname).toBe('/entrar'));
    expect(router.state.location.search).toBe('?voltar=%2F');
  });

  it('um condomínio só: vai direto para ele; morador aprovado não vê as abas de gestão', async () => {
    mockApi(meRoute(me()), { loggedIn: true });
    const { router } = renderRoute('/');

    await screen.findByRole('heading', { name: 'Bem-vindo ao Residencial A' });
    expect(router.state.location.pathname).toBe(`/condominios/${CID}`);
    screen.getByText('Bloco 2 · 101');
    expect(screen.queryByRole('navigation', { name: 'Gestão do condomínio' })).toBeNull();
  });

  it('síndico vê as quatro abas de gestão', async () => {
    mockApi(
      {
        ...meRoute(me([membership({ role: 'manager' })])),
        [`GET /v1/condominiums/${CID}`]: {
          body: {
            id: CID,
            name: 'Residencial A',
            address: 'x',
            tenants_can_list_spots: true,
            invite_validity_days: 7,
            timezone: 'America/Sao_Paulo',
          },
        },
        [`GET /v1/condominiums/${CID}/memberships`]: { body: { items: [] } },
      },
      { loggedIn: true },
    );
    renderRoute(`/condominios/${CID}`);

    const nav = await screen.findByRole('navigation', { name: 'Gestão do condomínio' });
    const tabs = [...nav.querySelectorAll('a')].map((a) => a.textContent);
    expect(tabs).toEqual(['Início', 'Moradores', 'Convites', 'Condomínio']);
    fireEvent.click(screen.getByRole('link', { name: 'Moradores' }));
    await screen.findByRole('heading', { name: 'Quem mora no condomínio' });
  });

  it('morador que digita a URL de gestão volta para o início do condomínio', async () => {
    mockApi(meRoute(me()), { loggedIn: true });
    const { router } = renderRoute(`/condominios/${CID}/moradores`);

    await screen.findByRole('heading', { name: 'Bem-vindo ao Residencial A' });
    expect(router.state.location.pathname).toBe(`/condominios/${CID}`);
  });

  it('condomínio sem vínculo na URL (de outra pessoa ou removido) volta para o início', async () => {
    mockApi(meRoute(me([membership(), membership({ condominium: condoB })])), { loggedIn: true });
    const { router } = renderRoute('/condominios/99999999-9999-4999-8999-999999999999');

    await screen.findByRole('heading', { name: 'Seus condomínios' });
    expect(router.state.location.pathname).toBe('/');
  });

  it('vários condomínios: escolhe; admin vê o painel', async () => {
    mockApi(
      meRoute(
        me([membership(), membership({ condominium: condoB, status: 'pending' })], {
          is_admin: true,
        }),
      ),
      { loggedIn: true },
    );
    renderRoute('/');

    await screen.findByRole('heading', { name: 'Olá, Carla' });
    screen.getByRole('heading', { name: 'Residencial A' });
    screen.getByRole('heading', { name: 'Residencial B' });
    screen.getByText('Aguardando aprovação');
    screen.getByRole('link', { name: /Painel do admin/ });
  });

  it('sem nenhum condomínio: explica como entrar', async () => {
    mockApi(meRoute(me([])), { loggedIn: true });
    renderRoute('/');

    await screen.findByRole('heading', { name: 'Você ainda não está em nenhum condomínio' });
  });

  it('pendente vê a espera; recusado vê o motivo; nenhum dos dois vê vagas', async () => {
    mockApi(meRoute(me([membership({ status: 'pending' })])), { loggedIn: true });
    const pending = renderRoute(`/condominios/${CID}`);
    await screen.findByRole('heading', { name: 'Aguardando aprovação do síndico' });
    expect(screen.queryByText('Vagas chegam em breve')).toBeNull();
    pending.unmount();

    mockApi(
      {
        ...meRoute(me([membership({ status: 'rejected', rejection_reason: 'Você mora no 202' })])),
        'GET /v1/public/condominiums/K7M2Q9XA': { body: { name: 'Residencial A', blocks: [] } },
      },
      { loggedIn: true },
    );
    renderRoute(`/condominios/${CID}`);
    await screen.findByRole('heading', { name: 'O síndico não aprovou o seu cadastro' });
    screen.getByText('Você mora no 202');
    expect(screen.queryByText('Vagas chegam em breve')).toBeNull();
  });

  it('portaria vê só a própria entrada, sem abas', async () => {
    mockApi(meRoute(me([membership({ role: 'front_desk', unit: null, unit_relation: null })])), {
      loggedIn: true,
    });
    renderRoute(`/condominios/${CID}`);

    await screen.findByRole('heading', { name: 'Portaria do Residencial A' });
    expect(screen.queryByRole('navigation', { name: 'Gestão do condomínio' })).toBeNull();
  });

  it('sair encerra a sessão na API e volta para o login', async () => {
    const api = mockApi(
      { ...meRoute(me()), 'POST /v1/auth/logout': { status: 204 } },
      { loggedIn: true },
    );
    const { router } = renderRoute(`/condominios/${CID}`);
    await screen.findByRole('heading', { name: 'Bem-vindo ao Residencial A' });

    fireEvent.click(screen.getByRole('button', { name: 'Sair' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/entrar'));
    expect(api.callsTo('POST', '/v1/auth/logout')).toHaveLength(1);
  });

  it('sessão que acaba no meio (401 mesmo depois do refresh) leva ao login', async () => {
    mockApi({ 'GET /v1/me': apiError(401, 'UNAUTHENTICATED', 'Faça login.') }, { loggedIn: true });
    const { router } = renderRoute(`/condominios/${CID}`);

    await waitFor(() => expect(router.state.location.pathname).toBe('/entrar'));
  });
});
