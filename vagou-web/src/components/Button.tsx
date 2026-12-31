import type { ButtonHTMLAttributes } from 'react';
import styles from './Button.module.css';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** primary: escuro (ação principal da tela, como no mock); secondary: contorno. */
  variant?: 'primary' | 'secondary';
};

/** Botão de largura total no celular. `type` padrão é `button`, para não enviar formulário sem querer. */
export function Button({ variant = 'primary', type = 'button', className, ...rest }: Props) {
  const classes = [styles.button, styles[variant], className].filter(Boolean).join(' ');
  return <button type={type} className={classes} {...rest} />;
}
