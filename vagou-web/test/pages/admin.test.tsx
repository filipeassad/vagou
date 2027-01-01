import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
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
  manager: { id: 'm1', name: 'Ana Prado', email: 'ana@example.com', password_set: true },
};
const SETUP_URL = 'http://165.227.80.240:8080/definir-senha#token=abc123';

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
          manager: {
            id: 'm-novo',
            name: input.manager.name,
            email: input.manager.email,
            password_set: false,
          },
        };
        condos.push(created);
        return { status: 201, body: created };
      },
      'POST /v1/admin/condominiums/c2/manager/setup-link': () => ({
        body: { url: SETUP_URL, expires_at: '2026-11-30T17:05:00.000Z' },
      }),
      [`POST /v1/admin/condominiums/${CID}/manager`]: ({ body }) => {
        if ((body as { email: string }).email !== 'joao@example.com') {
          return apiError(
            409,
            'NOT_APPROVED_RESIDENT',
            'O novo síndico precisa ser morador aprovado.',
          );
        }
        residencialA.manager = {
          id: 'u-joao',
          name: 'João Lima',
          email: 'joao@example.com',
          password_set: true,
        };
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
  afterEach(() => {
    vi.restoreAllMocks();
  });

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

  it('gera o link de senha do síndico para copiar ou mandar pelo WhatsApp', async () => {
    const pending: Condo = {
      ...residencialA,
      id: 'c2',
      name: 'Residencial B',
      manager: { id: 'm2', name: 'Bruno Dias', email: 'bruno@example.com', password_set: false },
    };
    const api = adminApi([residencialA, pending]);
    // jsdom não tem área de transferência: o helper cai no execCommand('copy').
    const execCommand = vi.fn(() => true);
    document.execCommand = execCommand;
    renderRoute('/admin');

    // Quem já definiu a senha não ganha o botão.
    const a = await screen.findByRole('article', { name: 'Residencial A' });
    expect(within(a).queryByRole('button', { name: 'Gerar link de senha' })).toBeNull();

    const b = screen.getByRole('article', { name: 'Residencial B' });
    fireEvent.click(within(b).getByRole('button', { name: 'Gerar link de senha' }));

    const share = await within(b).findByRole('region', { name: 'Link de senha do síndico' });
    expect((within(share).getByLabelText('Link de definir senha') as HTMLInputElement).value).toBe(
      SETUP_URL,
    );
    const whatsapp = within(share).getByRole('link', { name: 'Enviar pelo WhatsApp' });
    const text = new URL(whatsapp.getAttribute('href')!).searchParams.get('text')!;
    expect(text).toContain('Bruno Dias');
    expect(text).toContain('Residencial B');
    expect(text).toContain(SETUP_URL);
    expect(text).toContain('30/11/2026, 14:05');
    expect(api.callsTo('POST', '/v1/admin/condominiums/c2/manager/setup-link')).toHaveLength(1);

    fireEvent.click(within(share).getByRole('button', { name: 'Copiar link' }));
    await within(share).findByRole('button', { name: 'Link copiado' });
    expect(execCommand).toHaveBeenCalledWith('copy');
  });

  it('quem não é admin não vê a tela', async () => {
    mockApi({ 'GET /v1/me': { body: me([]) } }, { loggedIn: true });
    const { router } = renderRoute('/admin');

    await screen.findByRole('heading', { name: 'Você ainda não está em nenhum condomínio' });
    expect(router.state.location.pathname).toBe('/');
  });
});
