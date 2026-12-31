import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import QRCode from 'qrcode';
import { describe, expect, it } from 'vitest';
import { CID, me, membership, meRoute } from '../fixtures.ts';
import { apiError, mockApi } from '../mock-api.ts';
import { renderRoute } from '../render.tsx';

const base = `/v1/condominiums/${CID}`;
const managerMe = meRoute(me([membership({ role: 'manager' })]));

describe('acesso da portaria (T12, req. 4)', () => {
  it('mostra o acesso atual e troca e-mail e senha', async () => {
    let email: string | null = 'portaria-antiga@example.com';
    const api = mockApi(
      {
        ...managerMe,
        [`GET ${base}/front-desk`]: () => ({ body: { email } }),
        [`PUT ${base}/front-desk`]: ({ body }) => {
          email = (body as { email: string }).email;
          return { body: { email } };
        },
      },
      { loggedIn: true },
    );
    renderRoute(`/condominios/${CID}/portaria`);

    await screen.findByText('portaria-antiga@example.com');
    fireEvent.change(screen.getByLabelText('E-mail da portaria'), {
      target: { value: ' portaria@residencial-a.com ' },
    });
    fireEvent.change(screen.getByLabelText('Senha da portaria'), {
      target: { value: 'senha-da-portaria' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Trocar acesso' }));

    await screen.findByText(/Acesso salvo para portaria@residencial-a.com/);
    expect(api.callsTo('PUT', `${base}/front-desk`)[0]!.body).toEqual({
      email: 'portaria@residencial-a.com',
      password: 'senha-da-portaria',
    });
    // A senha não fica no campo depois de salvar.
    await waitFor(() =>
      expect((screen.getByLabelText('Senha da portaria') as HTMLInputElement).value).toBe(''),
    );
  });

  it('sem acesso ainda: oferece criar; e-mail de morador mostra o erro da API', async () => {
    mockApi(
      {
        ...managerMe,
        [`GET ${base}/front-desk`]: { body: { email: null } },
        [`PUT ${base}/front-desk`]: apiError(
          409,
          'FRONT_DESK_EMAIL_IN_USE',
          'Este e-mail já é usado por outra conta.',
        ),
      },
      { loggedIn: true },
    );
    renderRoute(`/condominios/${CID}/portaria`);

    await screen.findByText('A portaria ainda não tem acesso.');
    fireEvent.change(screen.getByLabelText('E-mail da portaria'), {
      target: { value: 'carla@example.com' },
    });
    fireEvent.change(screen.getByLabelText('Senha da portaria'), {
      target: { value: 'senha-da-portaria' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Criar acesso' }));

    await screen.findByText('Este e-mail já é usado por outra conta.');
  });
});

describe('cartaz do QR Code (T12, req. 6)', () => {
  it('o QR Code leva para /c/<código do condomínio>', async () => {
    mockApi(managerMe, { loggedIn: true });
    renderRoute(`/condominios/${CID}/qr-code`);

    const expected = `${window.location.origin}/c/K7M2Q9XA`;
    const qr = await screen.findByRole('img', { name: `QR Code para ${expected}` });
    const svg = await QRCode.toString(expected, {
      type: 'svg',
      margin: 0,
      errorCorrectionLevel: 'M',
    });
    // O navegador reescreve o markup ao inserir; normaliza o esperado do mesmo jeito.
    const normalized = document.createElement('div');
    normalized.innerHTML = svg;
    await waitFor(() => expect(qr.innerHTML).toBe(normalized.innerHTML));
    within(screen.getByRole('region', { name: 'Cartaz' })).getByText('Residencial A');
    screen.getByRole('button', { name: 'Imprimir cartaz' });
  });

  it('morador não abre o cartaz nem a portaria', async () => {
    mockApi(meRoute(me()), { loggedIn: true });
    const qr = renderRoute(`/condominios/${CID}/qr-code`);
    await screen.findByRole('heading', { name: 'Bem-vindo ao Residencial A' });
    expect(qr.router.state.location.pathname).toBe(`/condominios/${CID}`);
    qr.unmount();

    const frontDesk = renderRoute(`/condominios/${CID}/portaria`);
    await screen.findByRole('heading', { name: 'Bem-vindo ao Residencial A' });
    expect(frontDesk.router.state.location.pathname).toBe(`/condominios/${CID}`);
  });
});
