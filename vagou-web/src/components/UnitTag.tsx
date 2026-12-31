import styles from './UnitTag.module.css';

/**
 * Etiqueta escura com texto amarelo do mock (`G2 · 47`). Na 001 mostra bloco e unidade
 * como o síndico cadastrou (ex.: "Bloco 2 · 101"); na 002 servirá também para a vaga.
 */
export function UnitTag({ block, unit }: { block: string; unit: string }) {
  return (
    <span className={styles.tag}>
      {block} · {unit}
    </span>
  );
}
