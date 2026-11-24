import { cleanup, configure } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';

// Fluxos com várias etapas (cadastrar, entrar, recarregar) passam de 1 s com a suíte
// inteira rodando; 3 s evita falso negativo sem esconder tela que nunca aparece.
configure({ asyncUtilTimeout: 3000 });

/**
 * `fetch` padrão dos testes: sem sessão (o refresh do início responde 401) e qualquer
 * outra chamada não simulada falha com o caminho, para o teste não ir à rede sem querer.
 * Cada teste troca com `vi.stubGlobal('fetch', ...)` quando precisa da API.
 */
beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (req: Request) => {
      const path = new URL(req.url).pathname;
      if (path === '/v1/auth/refresh') {
        return new Response(
          JSON.stringify({ error: { code: 'UNAUTHENTICATED', message: 'Faça login.' } }),
          { status: 401, headers: { 'content-type': 'application/json' } },
        );
      }
      throw new Error(`fetch não simulado no teste: ${req.method} ${path}`);
    }),
  );
});

// Sem `globals` do Vitest, o Testing Library não limpa a tela sozinho entre os testes.
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
