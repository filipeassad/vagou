import type { ReactNode } from 'react';
import styles from './Alert.module.css';

/**
 * Aviso no topo do formulário. `danger` é anunciado pelo leitor de tela na hora
 * (`role="alert"`); os outros, quando ele chegar ao aviso (`role="status"`).
 */
export function Alert({
  tone = 'danger',
  children,
}: {
  tone?: 'danger' | 'ok' | 'info' | 'warn';
  children: ReactNode;
}) {
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={`${styles.alert} ${styles[tone]}`}
    >
      {children}
    </div>
  );
}
