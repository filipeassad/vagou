import styles from './ChoiceChips.module.css';

type Option<T extends string> = { value: T; label: string };

type Props<T extends string> = {
  /** Vai no formulário com este nome (funciona com `<Form>` do React Router). */
  name: string;
  legend: string;
  options: readonly Option<T>[];
  /** Controlado: com `value` e `onChange`. Sem eles, usa `defaultValue`. */
  value?: T;
  defaultValue?: T;
  onChange?: (value: T) => void;
  required?: boolean;
};

/**
 * Chips do mock como escolha única (ex.: proprietário/inquilino). Por baixo são botões de
 * rádio: teclado, leitor de tela e envio de formulário funcionam sem código a mais.
 */
export function ChoiceChips<T extends string>({
  name,
  legend,
  options,
  value,
  defaultValue,
  onChange,
  required,
}: Props<T>) {
  return (
    <fieldset className={styles.group}>
      <legend className={styles.legend}>{legend}</legend>
      <div className={styles.chips}>
        {options.map((option) => (
          <label key={option.value} className={styles.chip}>
            <input
              type="radio"
              className={styles.input}
              name={name}
              value={option.value}
              required={required}
              {...(value !== undefined
                ? { checked: value === option.value }
                : { defaultChecked: defaultValue === option.value })}
              onChange={() => onChange?.(option.value)}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
