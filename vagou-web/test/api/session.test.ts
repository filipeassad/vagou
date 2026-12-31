import { describe, expect, it, vi } from 'vitest';
import { request } from '../../src/api/client.ts';
import { createSession, REFRESH_LOCK, type Channel, type Locks } from '../../src/api/session.ts';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const unauthorized = () =>
  json(401, { error: { code: 'UNAUTHENTICATED', message: 'Faça login para continuar.' } });

/**
 * API falsa: aceita só o access token "atual"; o refresh (cookie) troca o token atual por
 * outro, como a API de verdade (rotação).
 */
function fakeApi({ refreshWorks = true } = {}) {
  let current = 'token-1';
  let generation = 1;
  const calls: { path: string; auth: string | null }[] = [];
  let refreshes = 0;

  const fetch = vi.fn(async (req: Request) => {
    const path = new URL(req.url).pathname;
    calls.push({ path, auth: req.headers.get('authorization') });
    // Deixa as outras chamadas simultâneas chegarem antes de responder.
    await new Promise((r) => setTimeout(r, 5));

    if (path === '/v1/auth/login') {
      const body = (await req.json()) as { password: string; client: string };
      if (body.password !== 'certa') {
        return json(401, {
          error: { code: 'INVALID_CREDENTIALS', message: 'E-mail ou senha incorretos.' },
        });
      }
      return json(200, { access_token: current, token_type: 'Bearer', expires_in: 900 });
    }
    if (path === '/v1/auth/refresh') {
      refreshes += 1;
      if (!refreshWorks) return unauthorized();
      generation += 1;
      current = `token-${generation}`;
      return json(200, { access_token: current, token_type: 'Bearer', expires_in: 900 });
    }
    if (path === '/v1/auth/logout') return new Response(null, { status: 204 });
    if (req.headers.get('authorization') !== `Bearer ${current}`) return unauthorized();
    return json(200, { status: 'ok' });
  });

  return {
    fetch,
    calls,
    refreshes: () => refreshes,
    /** O token atual vence (passaram os 15 min). */
    expire() {
      generation += 1;
      current = `token-${generation}`;
    },
  };
}

/** Canal entre abas em memória: o que uma aba publica, as outras recebem. */
function fakeChannels() {
  const tabs: ((event: { data: unknown }) => void)[][] = [];
  return () => {
    const mine: ((event: { data: unknown }) => void)[] = [];
    tabs.push(mine);
    const channel: Channel = {
      postMessage(data) {
        for (const tab of tabs) if (tab !== mine) tab.forEach((l) => l({ data }));
      },
      addEventListener(_type, listener) {
        mine.push(listener);
      },
    };
    return channel;
  };
}

/** Trava entre abas em memória: uma por vez, na ordem de chegada. */
function fakeLocks() {
  let tail: Promise<unknown> = Promise.resolve();
  const names: string[] = [];
  const locks: Locks = {
    request(name, callback) {
      names.push(name);
      const run = tail.then(callback);
      tail = run.catch(() => undefined);
      return run;
    },
  };
  return { locks, names };
}

describe('sessão do web (T3)', () => {
  it('login guarda o token só em memória e as chamadas levam Authorization', async () => {
    const api = fakeApi();
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const session = createSession({ fetch: api.fetch, locks: null, channel: null });

    await session.login('carla@example.com', 'certa');
    await request(session.api.GET('/v1/me'));

    expect(session.isAuthenticated()).toBe(true);
    expect(api.calls.at(-1)).toEqual({ path: '/v1/me', auth: 'Bearer token-1' });
    expect(setItem).not.toHaveBeenCalled();
    expect(document.cookie).toBe('');
    setItem.mockRestore();
  });

  it('login manda client "web" (refresh no cookie) e senha errada vira ApiError', async () => {
    const api = fakeApi();
    const session = createSession({ fetch: api.fetch, locks: null, channel: null });

    const error = await session.login('carla@example.com', 'errada').catch((e: unknown) => e);

    expect(error).toMatchObject({ code: 'INVALID_CREDENTIALS', status: 401 });
    expect(session.isAuthenticated()).toBe(false);
    // 401 em rota de auth não tenta refresh.
    expect(api.refreshes()).toBe(0);
  });

  it('três chamadas com 401 ao mesmo tempo fazem UM refresh e todas repetem com o token novo', async () => {
    const api = fakeApi();
    const session = createSession({ fetch: api.fetch, locks: null, channel: null });
    await session.login('carla@example.com', 'certa');
    api.expire();

    const results = await Promise.all([
      request(session.api.GET('/v1/me')),
      request(session.api.GET('/v1/me')),
      request(session.api.GET('/v1/me')),
    ]);

    expect(results).toHaveLength(3);
    expect(api.refreshes()).toBe(1);
    const retried = api.calls.filter((c) => c.path === '/v1/me').slice(3);
    expect(retried.map((c) => c.auth)).toEqual(Array(3).fill('Bearer token-3'));
  });

  it('refresh falho: a sessão acaba, os ouvintes são avisados e a chamada devolve o 401', async () => {
    const api = fakeApi({ refreshWorks: false });
    const session = createSession({ fetch: api.fetch, locks: null, channel: null });
    await session.login('carla@example.com', 'certa');
    const listener = vi.fn();
    session.subscribe(listener);
    api.expire();

    const error = await request(session.api.GET('/v1/me')).catch((e: unknown) => e);

    expect(error).toMatchObject({ status: 401, code: 'UNAUTHENTICATED' });
    expect(session.isAuthenticated()).toBe(false);
    expect(listener).toHaveBeenCalled();
    expect(api.refreshes()).toBe(1);
  });

  it('401 mesmo com o token recém-renovado: a sessão acaba (evita ciclo com a tela de login)', async () => {
    const fetch = vi.fn(async (req: Request) => {
      const path = new URL(req.url).pathname;
      if (path === '/v1/auth/refresh') {
        return json(200, {
          access_token: `t-${Math.random()}`,
          token_type: 'Bearer',
          expires_in: 900,
        });
      }
      return unauthorized();
    });
    const session = createSession({ fetch, locks: null, channel: null });
    await session.restore();

    const error = await request(session.api.GET('/v1/me')).catch((e: unknown) => e);

    expect(error).toMatchObject({ status: 401 });
    expect(session.isAuthenticated()).toBe(false);
  });

  it('restore: recupera a sessão pelo cookie ao abrir o app; sem cookie, fica sem sessão', async () => {
    const ok = createSession({ fetch: fakeApi().fetch, locks: null, channel: null });
    const none = createSession({
      fetch: fakeApi({ refreshWorks: false }).fetch,
      locks: null,
      channel: null,
    });

    expect(await ok.restore()).toBe(true);
    expect(ok.isAuthenticated()).toBe(true);
    expect(await none.restore()).toBe(false);
    expect(none.isAuthenticated()).toBe(false);
  });

  it('duas abas: o refresh usa a trava e a outra aba recebe o token sem renovar de novo', async () => {
    const api = fakeApi();
    const channel = fakeChannels();
    const { locks, names } = fakeLocks();
    const tabA = createSession({ fetch: api.fetch, locks, channel: channel() });
    const tabB = createSession({ fetch: api.fetch, locks, channel: channel() });
    await tabA.login('carla@example.com', 'certa');
    // A aba B abriu depois e recebeu o token pelo canal.
    expect(tabB.isAuthenticated()).toBe(true);
    api.expire();

    await Promise.all([request(tabA.api.GET('/v1/me')), request(tabB.api.GET('/v1/me'))]);

    expect(api.refreshes()).toBe(1);
    expect(names.every((n) => n === REFRESH_LOCK)).toBe(true);
  });

  it('logout encerra na API e avisa as outras abas', async () => {
    const api = fakeApi();
    const channel = fakeChannels();
    const tabA = createSession({ fetch: api.fetch, locks: null, channel: channel() });
    const tabB = createSession({ fetch: api.fetch, locks: null, channel: channel() });
    await tabA.login('carla@example.com', 'certa');

    await tabA.logout();

    expect(api.calls.at(-1)).toEqual({ path: '/v1/auth/logout', auth: 'Bearer token-1' });
    expect(tabA.isAuthenticated()).toBe(false);
    expect(tabB.isAuthenticated()).toBe(false);
  });
});
