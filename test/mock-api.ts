import { vi } from 'vitest';

type Reply = { status?: number; body?: unknown };
type Context = { req: Request; params: Record<string, string>; body: unknown; url: URL };
type Handler = Reply | ((ctx: Context) => Reply | Promise<Reply>);

/** Chamada registrada: método, caminho, corpo (JSON) e o Authorization enviado. */
export type Call = { method: string; path: string; body: unknown; auth: string | null };

/** Resposta de erro no formato da API. */
export const apiError = (status: number, code: string, message = `erro ${code}`) => ({
  status,
  body: { error: { code, message } },
});

/**
 * API falsa para os testes de tela. `routes` mapeia "MÉTODO /caminho/:param" para a
 * resposta (ou uma função que a monta). Com `loggedIn`, o refresh do início devolve um
 * token (sessão recuperada); sem ele, 401. Chamada não prevista falha com o caminho.
 */
export function mockApi(routes: Record<string, Handler>, { loggedIn = false } = {}) {
  const calls: Call[] = [];
  const table = Object.entries(routes).map(([key, handler]) => {
    const [method, pattern] = key.split(' ') as [string, string];
    const names: string[] = [];
    const regex = new RegExp(
      '^' +
        pattern.replace(/:(\w+)/g, (_m, name: string) => {
          names.push(name);
          return '([^/]+)';
        }) +
        '$',
    );
    return { method, regex, names, handler };
  });

  const fetch = vi.fn(async (req: Request) => {
    const url = new URL(req.url);
    const text = await req.clone().text();
    const body: unknown = text ? JSON.parse(text) : undefined;
    calls.push({
      method: req.method,
      path: url.pathname,
      body,
      auth: req.headers.get('authorization'),
    });

    for (const route of table) {
      const match = route.method === req.method && url.pathname.match(route.regex);
      if (!match) continue;
      const params = Object.fromEntries(route.names.map((n, i) => [n, match[i + 1]!]));
      const reply =
        typeof route.handler === 'function'
          ? await route.handler({ req, params, body, url })
          : route.handler;
      return toResponse(reply);
    }
    if (req.method === 'POST' && url.pathname === '/v1/auth/refresh') {
      return loggedIn
        ? toResponse({
            body: { access_token: 'token-teste', token_type: 'Bearer', expires_in: 900 },
          })
        : toResponse(apiError(401, 'UNAUTHENTICATED', 'Faça login para continuar.'));
    }
    throw new Error(`fetch não simulado no teste: ${req.method} ${url.pathname}`);
  });

  vi.stubGlobal('fetch', fetch);
  return {
    fetch,
    calls,
    /** Chamadas a um caminho (sem o refresh do início). */
    callsTo: (method: string, path: string) =>
      calls.filter((c) => c.method === method && c.path === path),
  };
}

function toResponse({ status = 200, body }: Reply) {
  if (status === 204 || body === undefined) return new Response(null, { status });
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}
