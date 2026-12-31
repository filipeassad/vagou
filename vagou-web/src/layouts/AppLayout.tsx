import { useState } from 'react';
import { Link, Navigate, Outlet, useLocation } from 'react-router';
import { useSession } from '../session-context.tsx';
import styles from './layouts.module.css';

/**
 * Telas com login: cabeçalho escuro com a marca e o botão de sair. Se a sessão acabar (refresh
 * falhou, ou saiu em outra aba), volta para o login.
 */
export function AppLayout() {
  const { session, authenticated } = useSession();
  const location = useLocation();
  const [leaving, setLeaving] = useState(false);

  if (!authenticated) {
    const voltar = leaving ? '' : `?voltar=${encodeURIComponent(location.pathname)}`;
    return <Navigate to={`/entrar${voltar}`} replace />;
  }

  async function logout() {
    setLeaving(true);
    await session.logout().catch(() => undefined);
  }

  return (
    <div className={styles.shell}>
      <header className={`${styles.header} ${styles.appHeader}`}>
        <div className={styles.appHeaderRow}>
          <Link to="/" className={styles.brandLink}>
            Vagou
          </Link>
          <button type="button" className={styles.logout} onClick={logout}>
            Sair
          </button>
        </div>
      </header>
      <Outlet />
    </div>
  );
}
