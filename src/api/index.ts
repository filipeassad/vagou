import { createSession } from './session.ts';

/** Sessão única do app (W3, W4): guarda o token em memória e renova quando vence. */
export const session = createSession();

/** Cliente da API com o token da sessão. */
export const api = session.api;

export { ApiError, request } from './client.ts';
