import { createContext, useContext, useSyncExternalStore, type ReactNode } from 'react';
import type { Session } from './api/session.ts';

const SessionContext = createContext<Session | null>(null);

/** Disponibiliza a sessão para as telas (o roteador recebe a mesma sessão em `createRoutes`). */
export function SessionProvider({ session, children }: { session: Session; children: ReactNode }) {
  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;
}

/** A sessão e se há login, atualizando a tela quando entra ou sai. */
export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error('useSession fora do SessionProvider');
  const authenticated = useSyncExternalStore(session.subscribe, session.isAuthenticated);
  return { session, authenticated };
}
