import { Link, redirect, useLoaderData, type LoaderFunction } from 'react-router';
import type { Session } from '../../api/session.ts';
import { Card } from '../../components/Card.tsx';
import { Kicker } from '../../components/Kicker.tsx';
import { StatusPill } from '../../components/StatusPill.tsx';
import layout from '../../layouts/layouts.module.css';
import { requireMe, roleLabel, type Me, type MyMembership } from '../../lib/me.ts';
import styles from '../pages.module.css';

/**
 * `/`: decide pela situação em `GET /v1/me` (req. 15, 26). Um único condomínio → vai
 * direto para ele; vários → escolher; nenhum → explica como entrar.
 */
export function homeLoader(session: Session): LoaderFunction {
  return async ({ request }) => {
    const me = await requireMe(session, request);
    const [only] = me.memberships;
    if (me.memberships.length === 1 && only && !me.is_admin) {
      throw redirect(`/condominios/${only.condominium.id}`);
    }
    return me;
  };
}

export const statusPill: Record<
  MyMembership['status'],
  { tone: 'ok' | 'warn' | 'danger'; label: string }
> = {
  approved: { tone: 'ok', label: 'Aprovado' },
  pending: { tone: 'warn', label: 'Aguardando aprovação' },
  rejected: { tone: 'danger', label: 'Recusado' },
};

export function HomePage() {
  const me = useLoaderData() as Me;
  const firstName = me.name.split(' ')[0];

  return (
    <main className={layout.main}>
      <div className={styles.stack}>
        <div>
          <Kicker>Início</Kicker>
          <h1>Olá, {firstName}</h1>
        </div>

        {me.memberships.length === 0 && (
          <Card>
            <h3>Você ainda não está em nenhum condomínio</h3>
            <p className={styles.lead}>
              Para entrar, use o QR Code do seu condomínio (no elevador ou no mural) ou o convite
              que o síndico enviou.
            </p>
          </Card>
        )}

        {me.memberships.length > 0 && <h2>Seus condomínios</h2>}
        {me.memberships.map((m) => (
          <Link key={m.id} to={`/condominios/${m.condominium.id}`} className={styles.cardLink}>
            <Card>
              <div className={styles.row}>
                <h3>{m.condominium.name}</h3>
                <StatusPill tone={statusPill[m.status].tone}>
                  {statusPill[m.status].label}
                </StatusPill>
              </div>
              <p className={styles.lead}>{roleLabel[m.role]}</p>
            </Card>
          </Link>
        ))}

        {me.is_admin && (
          <Link to="/admin" className={styles.cardLink}>
            <Card highlight>
              <h3>Painel do admin</h3>
              <p className={styles.lead}>Condomínios e síndicos da plataforma.</p>
            </Card>
          </Link>
        )}
      </div>
    </main>
  );
}
