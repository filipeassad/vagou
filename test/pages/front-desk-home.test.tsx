import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CID, me, membership, meRoute } from '../fixtures.ts';
import { mockApi } from '../mock-api.ts';
import { renderRoute } from '../render.tsx';

const frontDeskMe = me(
  [membership({ role: 'front_desk', unit: null, unit_relation: null, can_list_spots: false })],
  { name: 'Portaria', email: 'portaria@residencial-a.com' },
);

describe('entrada da portaria (T15, req. 4)', () => {
  it('entra direto na portaria do condomínio, sem vagas nem abas de gestão', async () => {
    mockApi(meRoute(frontDeskMe), { loggedIn: true });
    const { router } = renderRoute('/');

    await screen.findByRole('heading', { name: 'Portaria do Residencial A' });
    expect(router.state.location.pathname).toBe(`/condominios/${CID}`);
    screen.getByText(/conectado por até 30 dias/);
    expect(screen.queryByText('Vagas chegam em breve')).toBeNull();
    expect(screen.queryByRole('navigation', { name: 'Gestão do condomínio' })).toBeNull();
  });

  it.each(['moradores', 'convites', 'condominio', 'portaria', 'qr-code'])(
    'portaria que digita /%s volta para a própria entrada',
    async (page) => {
      mockApi(meRoute(frontDeskMe), { loggedIn: true });
      const { router } = renderRoute(`/condominios/${CID}/${page}`);

      await screen.findByRole('heading', { name: 'Portaria do Residencial A' });
      expect(router.state.location.pathname).toBe(`/condominios/${CID}`);
    },
  );

  it('sair no fim do turno volta para o login', async () => {
    const api = mockApi(
      { ...meRoute(frontDeskMe), 'POST /v1/auth/logout': { status: 204 } },
      { loggedIn: true },
    );
    const { router } = renderRoute(`/condominios/${CID}`);
    await screen.findByRole('heading', { name: 'Portaria do Residencial A' });

    fireEvent.click(screen.getByRole('button', { name: 'Sair' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/entrar'));
    expect(api.callsTo('POST', '/v1/auth/logout')).toHaveLength(1);
  });
});
