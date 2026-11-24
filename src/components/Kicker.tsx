import type { ReactNode } from 'react';
import styles from './Kicker.module.css';

/** Rótulo acima do título, com o traço amarelo do mock (ex.: "Cadastro"). */
export function Kicker({ children }: { children: ReactNode }) {
  return <p className={styles.kicker}>{children}</p>;
}
