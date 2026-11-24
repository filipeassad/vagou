import createClient, { type Client } from 'openapi-fetch';
import type { components, paths } from './schema.d.ts';

/** Formato de erro de toda resposta da API (`{ error: { code, message, details? } }`). */
export type ErrorBody = components['schemas']['ErrorResponse'];

/** Código usado quando nem chegou resposta da API (sem internet, servidor fora). */
export const NETWORK_ERROR = 'NETWORK_ERROR';
/** Código usado quando a resposta não veio no formato da API (ex.: página de erro de um proxy). */
export const UNEXPECTED_RESPONSE = 'UNEXPECTED_RESPONSE';

/**
 * Erro único das chamadas à API (W8). `message` já está em português e pode ir para a tela;
 * as telas decidem pelo `code` quando precisam de tratamento próprio (plano, seção 5).
 */
export class ApiError extends Error {
  readonly code: string;
  /** Status HTTP; 0 quando não houve resposta. */
  readonly status: number;
  readonly details: NonNullable<ErrorBody['error']['details']>;

  constructor(status: number, body: ErrorBody['error']) {
    super(body.message);
    this.name = 'ApiError';
    this.status = status;
    this.code = body.code;
    this.details = body.details ?? [];
  }
}

function isErrorBody(value: unknown): value is ErrorBody {
  const error = (value as ErrorBody | null)?.error;
  return typeof error?.code === 'string' && typeof error.message === 'string';
}

/** Converte qualquer falha de uma chamada em `ApiError`. */
export function toApiError(status: number, body: unknown): ApiError {
  if (isErrorBody(body)) return new ApiError(status, body.error);
  return new ApiError(status, {
    code: UNEXPECTED_RESPONSE,
    message: 'Algo deu errado do nosso lado. Tente de novo em instantes.',
  });
}

export type ApiClient = Client<paths>;

/**
 * Cliente tipado pelo contrato (`schema.d.ts`, gerado do `openapi.json` da API por
 * `npm run api:types`). Mesma origem da página: o caminho já começa com `/v1` (W13).
 *
 * `fetch` é lido a cada chamada, não na criação: os testes trocam o `fetch` global.
 */
export function createApiClient(options: { fetch?: (request: Request) => Promise<Response> } = {}) {
  const doFetch = options.fetch ?? ((request: Request) => globalThis.fetch(request));
  return createClient<paths>({
    // Origem da página: no navegador é o mesmo que um caminho relativo, e funciona também
    // no ambiente de teste, onde `Request` exige endereço completo.
    baseUrl: globalThis.location?.origin ?? '',
    fetch: async (request) => {
      try {
        return await doFetch(request);
      } catch {
        throw new ApiError(0, {
          code: NETWORK_ERROR,
          message: 'Sem conexão com o Vagou. Confira a internet e tente de novo.',
        });
      }
    },
  });
}

type Result<T> = { data?: T; error?: unknown; response: Response };

/**
 * Devolve o `data` de uma chamada ou lança `ApiError`. Para loaders e actions:
 * `const me = await request(api.GET('/v1/me'))`.
 */
export async function request<T>(call: Promise<Result<T>>): Promise<T> {
  const { data, error, response } = await call;
  if (!response.ok) throw toApiError(response.status, error);
  return data as T;
}
