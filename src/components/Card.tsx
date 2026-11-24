import type { HTMLAttributes } from 'react';
import styles from './Card.module.css';

type Props = HTMLAttributes<HTMLDivElement> & {
  /** Destaque amarelo do mock (ex.: o item escolhido). */
  highlight?: boolean;
};

/** Cartão branco do mock: itens de lista e blocos de formulário. */
export function Card({ highlight = false, className, ...rest }: Props) {
  const classes = [styles.card, highlight && styles.highlight, className].filter(Boolean).join(' ');
  return <div className={classes} {...rest} />;
}
