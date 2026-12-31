import { Link, Navigate, useLocation, useParams, useRouteError } from 'react-router';
import { ApiError } from '../api/client.ts';
import { Alert } from '../components/Alert.tsx';
import { Kicker } from '../components/Kicker.tsx';
import layout from '../layouts/layouts.module.css';
import styles from './pages.module.css';

/**
 * Erros da área logada (plano, seção 5): sessão acabou → login; sem vínculo com o
 * condomínio (removido, ou condomínio alheio) → início; cadastro pendente ou recusado →
 * início do condomínio. O resto mostra a mensagem da API.
 */
export function AppErrorPage() {
  const error = useRouteError();
  const location = useLocation();
  const { cid } = useParams();

  if (error instanceof ApiError) {
    if (error.status === 401) {
      return <Navigate to={`/entrar?voltar=${encodeURIComponent(location.pathname)}`} replace />;
    }
    if (error.code === 'CONDOMINIUM_NOT_FOUND') return <Navigate to="/" replace />;
    if ((error.code === 'MEMBERSHIP_PENDING' || error.code === 'MEMBERSHIP_REJECTED') && cid) {
      return <Navigate to={`/condominios/${cid}`} replace />;
    }
  }

  const message =
    error instanceof ApiError ? error.message : 'Algo deu errado. Tente de novo em instantes.';
  return (
    <main className={layout.main}>
      <div className={styles.stack}>
        <div>
          <Kicker>Ops</Kicker>
          <h1>Não deu para abrir esta tela</h1>
        </div>
        <Alert>{message}</Alert>
        <Link to="/" className={styles.buttonLink}>
          Voltar ao início
        </Link>
      </div>
    </main>
  );
}
