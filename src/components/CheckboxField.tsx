import { useId, type InputHTMLAttributes } from 'react';
import styles from './CheckboxField.module.css';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & {
  label: string;
  /** Explica por que está desligado ou o que muda (ex.: regra de inquilinos). */
  hint?: string;
};

/** Caixa de marcar com rótulo clicável e área de toque grande. */
export function CheckboxField({ label, hint, id, ...input }: Props) {
  const fallbackId = useId();
  const inputId = id ?? fallbackId;
  const hintId = hint ? `${inputId}-hint` : undefined;
  return (
    <div className={styles.field}>
      <label htmlFor={inputId} className={styles.label}>
        <input
          id={inputId}
          type="checkbox"
          className={styles.box}
          aria-describedby={hintId}
          {...input}
        />
        <span>{label}</span>
      </label>
      {hint && (
        <p id={hintId} className={styles.hint}>
          {hint}
        </p>
      )}
    </div>
  );
}
