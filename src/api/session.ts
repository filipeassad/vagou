import { createApiClient, request, toApiError, type ApiClient } from './client.ts';

/** Nome da trava entre abas (Web Locks API) e do canal entre abas (BroadcastChannel). */
export const REFRESH_LOCK = 'vagou-refresh';
export const SESSION_CHANNEL = 'vagou-session';

type Fetch = (request: Request) => Promise<Response>;

/** Só o que usamos da Web Locks API; os testes passam uma versão falsa. */
export type Locks = {
  request<T>(name: string, callback: () => Promise<T>): Promise<T>;
};

/** Só o que usamos do BroadcastChannel; os testes passam uma versão falsa. */
export type Channel = {
  postMessage(message: unknown): void;
  addEventListener(type: 'message', listener: (event: { data: unknown }) => void): void;
};

type Message = { type: 'token'; accessToken: string } | { type: 'logout' };

export type SessionOptions = {
  fetch?: Fetch;
  locks?: Locks | null;
  channel?: Channel | null;
};

/**
 * Sessão do web (plano 001, W3 e W4).
 *
 * - O access token (15 min) fica **só em memória**: nada de `localStorage` (princípio VI).
 *   O refresh token fica no cookie `HttpOnly` da API, que o JavaScript nem enxerga.
 * - Toda chamada leva `Authorization: Bearer`. Resposta 401 → um refresh e repete a chamada
 *   uma vez; se o refresh falhar, a sessão acaba e os ouvintes são avisados (tela de login).
 * - **Um refresh por vez.** A API troca o refresh a cada uso e, se o mesmo for usado duas
 *   vezes, encerra todas as sessões do usuário. Então: chamadas simultâneas na mesma aba
 *   esperam o mesmo refresh; entre abas, a trava `vagou-refresh` faz uma esperar a outra, e
 *   o token novo é repassado às outras abas pelo canal `vagou-session`. A aba que estava
 *   esperando vê que o token já mudou e não renova de novo.
 */
export function createSession(options: SessionOptions = {}) {
  const baseFetch: Fetch = options.fetch ?? ((req) => globalThis.fetch(req));
  const locks =
    options.locks !== undefined
      ? options.locks
      : ((globalThis.navigator as { locks?: Locks } | undefined)?.locks ?? null);
  const channel =
    options.channel !== undefined
      ? options.channel
      : typeof BroadcastChannel === 'function'
        ? new BroadcastChannel(SESSION_CHANNEL)
        : null;

  let accessToken: string | null = null;
  let inFlight: Promise<boolean> | null = null;
  let restored: Promise<void> | null = null;
  const listeners = new Set<() => void>();

  function setToken(token: string | null, { broadcast }: { broadcast: boolean }) {
    const changed = token !== accessToken;
    accessToken = token;
    if (broadcast) {
      channel?.postMessage(
        token ? ({ type: 'token', accessToken: token } satisfies Message) : { type: 'logout' },
      );
    }
    if (changed) listeners.forEach((listener) => listener());
  }

  channel?.addEventListener('message', (event) => {
    const message = event.data as Message;
    if (message?.type === 'token') setToken(message.accessToken, { broadcast: false });
    if (message?.type === 'logout') setToken(null, { broadcast: false });
  });

  const url = (path: string) => `${globalThis.location?.origin ?? ''}${path}`;

  /** Troca o refresh (cookie) por um access token novo. Sem cookie válido → `false`. */
  async function callRefresh(): Promise<boolean> {
    let response: Response;
    try {
      response = await baseFetch(new Request(url('/v1/auth/refresh'), { method: 'POST' }));
    } catch {
      return false;
    }
    if (!response.ok) {
      setToken(null, { broadcast: true });
      return false;
    }
    const body = (await response.json().catch(() => null)) as { access_token?: unknown } | null;
    if (typeof body?.access_token !== 'string') return false;
    setToken(body.access_token, { broadcast: true });
    return true;
  }

  /**
   * Renova a sessão se o token que falhou ainda for o atual. Se outra chamada (ou outra
   * aba) já renovou enquanto esta esperava, só usa o token novo.
   */
  function refresh(failedToken: string | null): Promise<boolean> {
    if (accessToken !== null && accessToken !== failedToken) return Promise.resolve(true);
    if (inFlight) return inFlight;

    const run = async () => {
      if (accessToken !== null && accessToken !== failedToken) return true;
      return callRefresh();
    };
    inFlight = (locks ? locks.request(REFRESH_LOCK, run) : run()).finally(() => {
      inFlight = null;
    });
    return inFlight;
  }

  function withToken(req: Request, token: string | null) {
    if (token) req.headers.set('authorization', `Bearer ${token}`);
    else req.headers.delete('authorization');
    return req;
  }

  /** `fetch` usado pelo cliente da API: põe o token e trata o 401 (W3). */
  const authFetch: Fetch = async (req) => {
    const isAuthRoute = new URL(req.url).pathname.startsWith('/v1/auth/');
    const retry = isAuthRoute ? null : req.clone();
    const sentToken = accessToken;
    const response = await baseFetch(withToken(req, sentToken));
    if (response.status !== 401 || !retry) return response;

    const renewed = await refresh(sentToken);
    if (!renewed) return response;
    const retried = await baseFetch(withToken(retry, accessToken));
    // Recusado mesmo com o token recém-renovado: a sessão não vale mais. Encerrar evita que
    // a tela de login (que devolve quem tem sessão) e a tela recusada fiquem num ciclo.
    if (retried.status === 401) setToken(null, { broadcast: true });
    return retried;
  };

  const api: ApiClient = createApiClient({ fetch: authFetch });

  return {
    /** Cliente da API já autenticado. */
    api,

    /** Há sessão nesta aba (token em memória)? */
    isAuthenticated: () => accessToken !== null,

    /** Avisado quando a sessão começa ou acaba (login, logout, refresh que falhou). */
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    /** Tenta recuperar a sessão pelo cookie (`true` se conseguiu). */
    restore(): Promise<boolean> {
      return refresh(null);
    },

    /**
     * Espera a recuperação da sessão ao abrir o app, feita uma única vez. Os `loader`s
     * rodam em paralelo: todo loader que depende de login chama isto antes de decidir.
     */
    ready(): Promise<void> {
      restored ??= refresh(null).then(
        () => undefined,
        () => undefined,
      );
      return restored;
    },

    /** Entra com e-mail e senha. Erros (senha errada, bloqueio) chegam como `ApiError`. */
    async login(email: string, password: string) {
      const body = await request(
        api.POST('/v1/auth/login', { body: { email, password, client: 'web' } }),
      );
      setToken(body.access_token, { broadcast: true });
    },

    /** Sai: a API encerra a sessão e apaga o cookie; esta e as outras abas esquecem o token. */
    async logout() {
      try {
        const response = await baseFetch(
          withToken(new Request(url('/v1/auth/logout'), { method: 'POST' }), accessToken),
        );
        if (!response.ok && response.status !== 401) {
          throw toApiError(response.status, await response.json().catch(() => null));
        }
      } finally {
        setToken(null, { broadcast: true });
      }
    },
  };
}

export type Session = ReturnType<typeof createSession>;
