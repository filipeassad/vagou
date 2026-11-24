import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { createSession, type Session } from '../src/api/session.ts';
import { createRoutes } from '../src/router.tsx';

/** Sessão de teste: usa o `fetch` global do momento (os testes trocam com `vi.stubGlobal`). */
export function testSession(): Session {
  return createSession({ locks: null, channel: null });
}

/** Abre o app numa rota, como se o usuário tivesse digitado o endereço. */
export function renderRoute(path: string, options: { dev?: boolean; session?: Session } = {}) {
  const session = options.session ?? testSession();
  const router = createMemoryRouter(createRoutes({ session, dev: options.dev ?? true }), {
    initialEntries: [path],
  });
  return { router, session, ...render(<RouterProvider router={router} />) };
}
