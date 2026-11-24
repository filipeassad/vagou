import { useId, type SelectHTMLAttributes } from 'react';
import styles from './TextField.module.css';

type Props = SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  options: readonly { value: string; label: string }[];
  /** Primeira opção vazia (ex.: "Escolha o bloco"). */
  placeholder?: string;
  error?: string;
};

/** Lista de escolha com rótulo e erro, no mesmo visual do `TextField`. */
export function SelectField({ label, options, placeholder, error, id, ...select }: Props) {
  const fallbackId = useId();
  const selectId = id ?? fallbackId;
  const errorId = error ? `${selectId}-error` : undefined;

  return (
    <div className={styles.field}>
      <label htmlFor={selectId} className={styles.label}>
        {label}
      </label>
      <select
        id={selectId}
        className={styles.input}
        aria-invalid={error ? true : undefined}
        aria-describedby={errorId}
        {...select}
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {error && (
        <p id={errorId} className={styles.error}>
          {error}
        </p>
      )}
    </div>
  );
}
