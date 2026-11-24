import { describe, expect, it, vi } from 'vitest';
import {
  ApiError,
  createApiClient,
  NETWORK_ERROR,
  request,
  UNEXPECTED_RESPONSE,
} from '../../src/api/client.ts';
import schema from '../../src/api/schema.d.ts?raw';
import contract from '../../../vagou-api/openapi.json';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

/** `fetch` falso que devolve a resposta dada e guarda as requisições. */
function fakeFetch(response: () => Response | Promise<Response>) {
  const calls: Request[] = [];
  const fetch = vi.fn(async (req: Request) => {
    calls.push(req);
    return response();
  });
  return { calls, api: createApiClient({ fetch }) };
}

const me = {
  id: '6f1c1d2e-0000-4000-8000-000000000001',
  name: 'Carla',
  email: 'carla@example.com',
  phone: '67999990000',
  is_admin: false,
  memberships: [
    {
      id: '6f1c1d2e-0000-4000-8000-000000000002',
      role: 'resident',
      status: 'approved',
      can_list_spots: false,
      unit_relation: 'owner',
      rejection_reason: null,
      condominium: {
        id: '6f1c1d2e-0000-4000-8000-000000000003',
        name: 'Residencial A',
        timezone: 'America/Sao_Paulo',
        public_code: 'K7M2Q9XA',
      },
      unit: null,
    },
  ],
};

describe('cliente da API (T2)', () => {
  it('sucesso: devolve o corpo tipado pelo contrato', async () => {
    const { api, calls } = fakeFetch(() => json(200, me));

    const data = await request(api.GET('/v1/me'));

    // Tipado: `public_code` existe no tipo gerado (T24 da API); sem ele, o typecheck quebra.
    const code: string | undefined = data.memberships[0]?.condominium.public_code;
    expect(code).toBe('K7M2Q9XA');
    expect(calls[0]!.method).toBe('GET');
    expect(new URL(calls[0]!.url).pathname).toBe('/v1/me');
  });

  it('manda o corpo em JSON e preenche os parâmetros do caminho', async () => {
    const { api, calls } = fakeFetch(() => new Response(null, { status: 204 }));

    const result = await request(
      api.PATCH('/v1/condominiums/{cid}/memberships/me', {
        params: { path: { cid: 'c1d2e3f4-0000-4000-8000-000000000009' } },
        body: { unit_relation: 'tenant' },
      }),
    );

    expect(result).toBeUndefined();
    const sent = calls[0]!;
    expect(new URL(sent.url).pathname).toBe(
      '/v1/condominiums/c1d2e3f4-0000-4000-8000-000000000009/memberships/me',
    );
    expect(sent.headers.get('content-type')).toBe('application/json');
    expect(await sent.json()).toEqual({ unit_relation: 'tenant' });
  });

  it('erro da API vira ApiError com code, message, status e details', async () => {
    const { api } = fakeFetch(() =>
      json(400, {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Dados inválidos.',
          details: [{ field: '/email', message: 'formato inválido' }],
        },
      }),
    );

    const error = await request(
      api.POST('/v1/auth/login', { body: { email: 'x', password: 'y' } }),
    ).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      code: 'VALIDATION_ERROR',
      message: 'Dados inválidos.',
      status: 400,
      details: [{ field: '/email', message: 'formato inválido' }],
    });
  });

  it('erro sem details devolve lista vazia', async () => {
    const { api } = fakeFetch(() =>
      json(410, { error: { code: 'INVITE_USED', message: 'Este convite já foi usado.' } }),
    );

    const error = (await request(
      api.POST('/v1/public/invites/lookup', { body: { token: 'x'.repeat(43) } }),
    ).catch((e: unknown) => e)) as ApiError;

    expect(error.code).toBe('INVITE_USED');
    expect(error.details).toEqual([]);
  });

  it('sem conexão vira NETWORK_ERROR (status 0) com mensagem em português', async () => {
    const { api } = fakeFetch(() => {
      throw new TypeError('Failed to fetch');
    });

    const error = (await request(api.GET('/v1/me')).catch((e: unknown) => e)) as ApiError;

    expect(error).toBeInstanceOf(ApiError);
    expect(error.code).toBe(NETWORK_ERROR);
    expect(error.status).toBe(0);
    expect(error.message).toMatch(/internet/);
  });

  it('resposta fora do formato da API (ex.: página de proxy) vira UNEXPECTED_RESPONSE', async () => {
    const { api } = fakeFetch(() => new Response('<html>Bad Gateway</html>', { status: 502 }));

    const error = (await request(api.GET('/v1/me')).catch((e: unknown) => e)) as ApiError;

    expect(error.code).toBe(UNEXPECTED_RESPONSE);
    expect(error.status).toBe(502);
  });

  it('usa o fetch global do momento da chamada (os testes trocam o fetch)', async () => {
    const api = createApiClient();
    const stub = vi.fn(async () => json(200, me));
    vi.stubGlobal('fetch', stub);

    await request(api.GET('/v1/me'));

    expect(stub).toHaveBeenCalledOnce();
  });
});

describe('tipos gerados em dia com o contrato da API', () => {
  it('toda rota do openapi.json da API está no schema.d.ts (senão: npm run api:types)', () => {
    const missing = Object.keys(contract.paths).filter((path) => !schema.includes(`"${path}": {`));
    expect(missing).toEqual([]);
  });
});
