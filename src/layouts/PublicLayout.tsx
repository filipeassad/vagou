import { Outlet } from 'react-router';
import styles from './layouts.module.css';

/** Telas sem login (QR Code, convite, entrar, senha): faixa listrada do mock no topo. */
export function PublicLayout() {
  return (
    <div className={styles.shell}>
      <div className={styles.stripe} aria-hidden="true" />
      <header className={styles.header}>
        <span className={styles.brand}>Vagou</span>
      </header>
      <main className={styles.main}>
        <Outlet />
      </main>
    </div>
  );
}
