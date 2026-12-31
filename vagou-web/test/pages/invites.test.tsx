import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BLOCK_ID, CID, me, membership, meRoute, UNIT_ID } from '../fixtures.ts';
import { apiError, mockApi } from '../mock-api.ts';
import { renderRoute } from '../render.tsx';

const base = `/v1/condominiums/${CID}`;
const URL1 = 'http://localhost:5173/convite#token=' + 'x'.repeat(43);
const URL2 = 'http://localhost:5173/convite#token=' + 'y'.repeat(43);

type Invite = Record<string, unknown> & { id: string; status: string };

function invite(id: string, overrides: Partial<Invite> = {}): Invite {
  return {
    id,
    status: 'pending',
    unit: { id: UNIT_ID, number: '101', block: { id: BLOCK_ID, name: 'Bloco 2' } },
    unit_relation: 'owner',
    can_list_spots: false,
    created_at: '2026-11-23T12:00:00.000Z',
    expires_at: '2026-11-30T17:05:00.000Z',
    used_at: null,
    revoked_at: null,
    recipient_email: null,
    used_by: null,
    ...overrides,
  };
}

function invitesApi(
  invites: Invite[],
  { tenantsCanListSpots = true, send = 'ok' as 'ok' | 'fail' } = {},
) {
  return mockApi(
    {
      ...meRoute(me([membership({ role: 'manager' })])),
      [`GET ${base}`]: {
        body: {
          id: CID,
          name: 'Residencial A',
          address: 'x',
          tenants_can_list_spots: tenantsCanListSpots,
          invite_validity_days: 7,
          timezone: 'America/Sao_Paulo',
        },
      },
      [`GET ${base}/blocks`]: {
        body: {
          items: [{ id: BLOCK_ID, name: 'Bloco 2', units: [{ id: UNIT_ID, number: '101' }] }],
        },
      },
      [`GET ${base}/invites`]: () => ({ body: { items: invites } }),
      [`POST ${base}/invites`]: ({ body }) => {
        const created = invite(`i${invites.length + 1}`, body as object);
        invites.unshift(created);
        return { status: 201, body: { ...created, invite_url: URL1 } };
      },
      [`POST ${base}/invites/:id/revoke`]: ({ params }) => {
        invites.find((i) => i.id === params.id)!.status = 'revoked';
        return { status: 204 };
      },
      [`POST ${base}/invites/:id/send`]: ({ params, body }) => {
        if (send === 'fail') {
          return apiError(502, 'INVITE_SEND_FAILED', 'Não foi possível enviar o e-mail agora.');
        }
        const target = invites.find((i) => i.id === params.id)!;
        target.recipient_email = (body as { recipient: { email: string } }).recipient.email;
        return { body: { ...target, invite_url: URL2 } };
      },
    },
    { loggedIn: true },
  );
}

function fill(label: string, value: string, scope: Pick<typeof screen, 'getByLabelText'> = screen) {
  fireEvent.change(scope.getByLabelText(label), { target: { value } });
}

describe('convites (T10, req. 10, 11, 13, 14 e 17)', () => {
  it('gera o convite e mostra o link para copiar e mandar pelo WhatsApp', async () => {
    const api = invitesApi([]);
    renderRoute(`/condominios/${CID}/convites`);
    await screen.findByRole('heading', { name: 'Convidar um morador' });
    screen.getByText(/Vale por 7 dias/);

    fill('Unidade', UNIT_ID);
    fireEvent.click(screen.getByLabelText('Pode anunciar vagas'));
    fireEvent.click(screen.getByRole('button', { name: 'Gerar convite' }));

    const share = await screen.findByRole('region', { name: 'Convite gerado' });
    expect((within(share).getByLabelText('Link do convite') as HTMLInputElement).value).toBe(URL1);
    const whatsapp = within(share).getByRole('link', { name: 'Enviar pelo WhatsApp' });
    const text = new URL(whatsapp.getAttribute('href')!).searchParams.get('text')!;
    expect(text).toContain('Residencial A');
    expect(text).toContain('Bloco 2 · 101');
    expect(text).toContain(URL1);
    expect(text).toContain('30/11/2026, 14:05');
    expect(api.callsTo('POST', `${base}/invites`)[0]!.body).toEqual({
      unit_id: UNIT_ID,
      unit_relation: 'owner',
      can_list_spots: true,
    });
    await screen.findByRole('article', { name: 'Convite Bloco 2 · 101' });
  });

  it('inquilino com a regra desligada: "pode anunciar" trava', async () => {
    invitesApi([], { tenantsCanListSpots: false });
    renderRoute(`/condominios/${CID}/convites`);
    await screen.findByRole('heading', { name: 'Convidar um morador' });

    expect(screen.getByLabelText('Pode anunciar vagas').hasAttribute('disabled')).toBe(false);
    fireEvent.click(screen.getByRole('radio', { name: 'Inquilino' }));

    await waitFor(() =>
      expect(screen.getByLabelText('Pode anunciar vagas').hasAttribute('disabled')).toBe(true),
    );
  });

  it('envia por e-mail: avisa que o link anterior parou e mostra o novo', async () => {
    const api = invitesApi([invite('i1')]);
    renderRoute(`/condominios/${CID}/convites`);
    const card = await screen.findByRole('article', { name: 'Convite Bloco 2 · 101' });

    fireEvent.click(within(card).getByRole('button', { name: 'Enviar por e-mail' }));
    fill('Nome de quem recebe', ' Carla ', within(card));
    fill('E-mail de quem recebe', 'carla@example.com', within(card));
    fireEvent.click(within(card).getByRole('button', { name: 'Enviar' }));

    await within(card).findByText(/O link anterior deixou de valer/);
    expect((within(card).getByLabelText('Link do convite') as HTMLInputElement).value).toBe(URL2);
    expect(api.callsTo('POST', `${base}/invites/i1/send`)[0]!.body).toEqual({
      channel: 'email',
      recipient: { name: 'Carla', email: 'carla@example.com' },
    });
    // O aviso e a linha do convite (que recarregou com o destinatário).
    await waitFor(() =>
      expect(within(card).getAllByText(/Enviado para carla@example\.com/)).toHaveLength(2),
    );
  });

  it('falha no envio: mostra a mensagem e como conseguir um link', async () => {
    invitesApi([invite('i1')], { send: 'fail' });
    renderRoute(`/condominios/${CID}/convites`);
    const card = await screen.findByRole('article', { name: 'Convite Bloco 2 · 101' });

    fireEvent.click(within(card).getByRole('button', { name: 'Enviar por e-mail' }));
    fill('Nome de quem recebe', 'Carla', within(card));
    fill('E-mail de quem recebe', 'carla@example.com', within(card));
    fireEvent.click(within(card).getByRole('button', { name: 'Enviar' }));

    const alert = await within(card).findByRole('alert');
    expect(alert.textContent).toContain('Não foi possível enviar o e-mail agora.');
    expect(alert.textContent).toContain('cancele este convite e gere outro');
  });

  it('cancela convite pendente', async () => {
    const api = invitesApi([invite('i1')]);
    renderRoute(`/condominios/${CID}/convites`);
    const card = await screen.findByRole('article', { name: 'Convite Bloco 2 · 101' });

    fireEvent.click(within(card).getByRole('button', { name: 'Cancelar convite' }));

    await within(card).findByText('Cancelado');
    expect(api.callsTo('POST', `${base}/invites/i1/revoke`)).toHaveLength(1);
    expect(within(card).queryByRole('button', { name: 'Cancelar convite' })).toBeNull();
  });

  it('lista mostra a situação: usado por quem, vencido, cancelado', async () => {
    invitesApi([
      invite('i1', { status: 'used', used_by: { id: 'u', name: 'Carla Souza' } }),
      invite('i2', {
        status: 'expired',
        unit: { id: 'x', number: '202', block: { id: BLOCK_ID, name: 'Bloco 2' } },
      }),
    ]);
    renderRoute(`/condominios/${CID}/convites`);

    const used = await screen.findByRole('article', { name: 'Convite Bloco 2 · 101' });
    within(used).getByText('Usado');
    within(used).getByText(/Usado por Carla Souza/);
    const expired = screen.getByRole('article', { name: 'Convite Bloco 2 · 202' });
    within(expired).getByText('Vencido');
    expect(within(expired).queryByRole('button', { name: 'Enviar por e-mail' })).toBeNull();
  });
});
