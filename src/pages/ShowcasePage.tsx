import { useState } from 'react';
import { Button } from '../components/Button.tsx';
import { Card } from '../components/Card.tsx';
import { ChoiceChips } from '../components/ChoiceChips.tsx';
import { Kicker } from '../components/Kicker.tsx';
import { StatusPill } from '../components/StatusPill.tsx';
import { UnitTag } from '../components/UnitTag.tsx';

const relations = [
  { value: 'owner', label: 'Proprietário' },
  { value: 'tenant', label: 'Inquilino' },
] as const;

/**
 * Vitrine dos componentes (só em desenvolvimento, `/vitrine`): para conferir o visual do
 * mock no celular e no computador sem passar por um fluxo inteiro.
 */
export function ShowcasePage() {
  const [relation, setRelation] = useState<'owner' | 'tenant'>('owner');

  return (
    <div style={{ display: 'grid', gap: 'var(--gap)' }}>
      <div>
        <Kicker>Vitrine</Kicker>
        <h1>Componentes do Vagou</h1>
      </div>

      <Card>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
          <UnitTag block="Bloco 2" unit="101" />
          <StatusPill tone="warn">Pendente</StatusPill>
        </div>
        <p style={{ marginTop: 8 }}>Carlos Souza · proprietário</p>
      </Card>

      <Card highlight>
        <h3>Convite gerado</h3>
        <p>Vale por 7 dias. Compartilhe o link com o morador.</p>
      </Card>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        <StatusPill tone="ok">Aprovado</StatusPill>
        <StatusPill tone="warn">Pendente</StatusPill>
        <StatusPill tone="danger">Recusado</StatusPill>
        <StatusPill tone="info">Convite enviado</StatusPill>
      </div>

      <ChoiceChips
        name="unit_relation"
        legend="Você é"
        options={relations}
        value={relation}
        onChange={setRelation}
      />

      <Button>Continuar</Button>
      <Button variant="secondary">Já tenho conta</Button>
    </div>
  );
}
