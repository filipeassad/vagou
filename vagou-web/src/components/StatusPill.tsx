import type { ReactNode } from 'react';
import styles from './StatusPill.module.css';

export type Tone = 'ok' | 'warn' | 'danger' | 'info';

/** Pílula de situação do mock (ex.: Aprovado = ok, Pendente = warn, Recusado = danger). */
export function StatusPill({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={`${styles.pill} ${styles[tone]}`}>{children}</span>;
}
