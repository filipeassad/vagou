import { useState } from 'react';
import { SelectField } from './SelectField.tsx';

export type BlockOption = { id: string; name: string; units: { id: string; number: string }[] };

type Props = {
  /** Só os blocos e unidades do condomínio, vindos da API (req. 8). */
  blocks: readonly BlockOption[];
  /** Nome do campo da unidade no formulário. */
  name?: string;
  defaultUnitId?: string | null;
  required?: boolean;
  error?: string;
};

/**
 * Bloco e unidade em duas listas: a de unidades mostra só as do bloco escolhido. Só a
 * unidade vai no formulário (`unit_id`); o bloco serve para filtrar.
 */
export function UnitPicker({
  blocks,
  name = 'unit_id',
  defaultUnitId = null,
  required = true,
  error,
}: Props) {
  const initialBlock =
    blocks.find((b) => b.units.some((u) => u.id === defaultUnitId))?.id ??
    (blocks.length === 1 ? blocks[0]!.id : '');
  const [blockId, setBlockId] = useState(initialBlock);
  const [unitId, setUnitId] = useState(defaultUnitId ?? '');
  const units = blocks.find((b) => b.id === blockId)?.units ?? [];

  return (
    <>
      <SelectField
        label="Bloco ou torre"
        value={blockId}
        onChange={(e) => {
          setBlockId(e.target.value);
          setUnitId('');
        }}
        placeholder="Escolha"
        options={blocks.map((b) => ({ value: b.id, label: b.name }))}
        required={required}
      />
      <SelectField
        label="Unidade"
        name={name}
        value={unitId}
        onChange={(e) => setUnitId(e.target.value)}
        placeholder={blockId ? 'Escolha' : 'Escolha o bloco primeiro'}
        options={units.map((u) => ({ value: u.id, label: u.number }))}
        disabled={!blockId}
        required={required}
        error={error}
      />
    </>
  );
}
