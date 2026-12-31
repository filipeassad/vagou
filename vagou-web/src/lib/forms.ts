import { ApiError } from '../api/client.ts';

/** O que uma `action` devolve quando a API recusa: a tela mostra a mensagem e os campos. */
export type ActionError = {
  error: { code: string; message: string; fields: Record<string, string> };
};

/**
 * Converte um erro em resposta de `action`. `ApiError` vira mensagem para a tela (e erros
 * por campo, a partir do `details` da API: `/email` → `email`); outros erros sobem para a
 * tela de erro do roteador.
 */
export function actionError(error: unknown): ActionError {
  if (!(error instanceof ApiError)) throw error;
  const fields: Record<string, string> = {};
  for (const detail of error.details) {
    const name = detail.field.replace(/^\//, '').replace(/\//g, '.');
    if (name) fields[name] ??= detail.message;
  }
  return { error: { code: error.code, message: error.message, fields } };
}

/** Texto de um campo do formulário (vazio se não veio). */
export function field(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === 'string' ? value : '';
}

/**
 * Destino depois do login (`?voltar=/caminho`). Só caminhos do próprio app: evita que um
 * link malicioso mande o usuário para outro site depois de entrar.
 */
export function safeRedirect(target: string | null, fallback = '/'): string {
  if (!target || !target.startsWith('/') || target.startsWith('//') || target.startsWith('/\\')) {
    return fallback;
  }
  return target;
}

/**
 * Token dos links de e-mail (`#token=...`, W7). Fica no fragmento, que o navegador não
 * manda a servidores; a tela lê daqui e apaga da barra de endereço.
 */
export function tokenFromHash(hash: string): string | null {
  const token = new URLSearchParams(hash.replace(/^#/, '')).get('token');
  return token && token.length >= 20 ? token : null;
}
