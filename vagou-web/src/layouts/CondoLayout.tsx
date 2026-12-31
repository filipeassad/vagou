import { NavLink, Outlet, useRouteLoaderData, type LoaderFunction } from 'react-router';
import type { Session } from '../api/session.ts';
import { requireMembership, type MyMembership } from '../lib/me.ts';
import styles from './layouts.module.css';

export type CondoData = { membership: MyMembership };

/** Vínculo com o condomínio da URL; sem vínculo, volta para o início (req. 24, 26). */
export function condoLoader(session: Session): LoaderFunction {
  return async ({ request, params }) => {
    const { membership } = await requireMembership(session, request, params.cid);
    return { membership } satisfies CondoData;
  };
}

/** Dados do condomínio atual para as telas filhas. */
export function useCondo() {
  return useRouteLoaderData('condo') as CondoData;
}

const managerTabs = [
  { to: '', label: 'Início', end: true },
  { to: 'moradores', label: 'Moradores', end: false },
  { to: 'convites', label: 'Convites', end: false },
  { to: 'condominio', label: 'Condomínio', end: false },
];

/**
 * Área de um condomínio: nome no topo e, para o síndico aprovado, a barra inferior com as
 * abas de gestão (decisão da revisão do plano). Morador e portaria não veem as abas; a API
 * recusa as rotas de gestão de qualquer forma.
 */
export function CondoLayout() {
  const { membership } = useCondo();
  const isManager = membership.role === 'manager' && membership.status === 'approved';

  return (
    <>
      <div className={styles.condoBar}>
        <span className={styles.condoName}>{membership.condominium.name}</span>
      </div>
      <main className={`${styles.main} ${isManager ? styles.withTabs : ''}`}>
        <Outlet />
      </main>
      {isManager && (
        <nav className={styles.tabs} aria-label="Gestão do condomínio">
          {managerTabs.map((tab) => (
            <NavLink
              key={tab.label}
              to={tab.to}
              end={tab.end}
              className={({ isActive }) => `${styles.tab} ${isActive ? styles.tabActive : ''}`}
            >
              {tab.label}
            </NavLink>
          ))}
        </nav>
      )}
    </>
  );
}
