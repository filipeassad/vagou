import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Button } from '../../src/components/Button.tsx';
import { ChoiceChips } from '../../src/components/ChoiceChips.tsx';
import { StatusPill } from '../../src/components/StatusPill.tsx';
import { UnitTag } from '../../src/components/UnitTag.tsx';
import { renderRoute } from '../render.tsx';

const relations = [
  { value: 'owner', label: 'Proprietário' },
  { value: 'tenant', label: 'Inquilino' },
] as const;

describe('componentes base (T1)', () => {
  it('a vitrine mostra os componentes do mock', async () => {
    renderRoute('/vitrine');

    await screen.findByRole('heading', { name: 'Componentes do Vagou' });
    screen.getByText('Bloco 2 · 101');
    for (const status of ['Aprovado', 'Pendente', 'Recusado']) {
      expect(screen.getAllByText(status).length).toBeGreaterThan(0);
    }
    screen.getByRole('group', { name: 'Você é' });
    screen.getByRole('button', { name: 'Continuar' });
    screen.getByRole('button', { name: 'Já tenho conta' });
  });

  it('botão não envia formulário sem querer (type="button" por padrão)', () => {
    const submit = vi.fn((event: Event) => event.preventDefault());
    render(
      <form onSubmit={(e) => submit(e.nativeEvent)}>
        <Button>Ação</Button>
        <Button type="submit">Enviar</Button>
      </form>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Ação' }));
    expect(submit).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }));
    expect(submit).toHaveBeenCalledOnce();
  });

  it('chips são rádios: um escolhido por vez, com nome no formulário', () => {
    const onChange = vi.fn();
    render(
      <form aria-label="cadastro">
        <ChoiceChips
          name="unit_relation"
          legend="Você é"
          options={relations}
          defaultValue="owner"
          onChange={onChange}
        />
      </form>,
    );

    const tenant = screen.getByRole('radio', { name: 'Inquilino' }) as HTMLInputElement;
    fireEvent.click(tenant);

    expect(onChange).toHaveBeenCalledWith('tenant');
    expect(tenant.checked).toBe(true);
    expect((screen.getByRole('radio', { name: 'Proprietário' }) as HTMLInputElement).checked).toBe(
      false,
    );
    const form = screen.getByRole('form', { name: 'cadastro' }) as HTMLFormElement;
    expect(new FormData(form).get('unit_relation')).toBe('tenant');
  });

  it('pílula e etiqueta mostram o texto recebido', () => {
    render(
      <>
        <StatusPill tone="ok">Aprovado</StatusPill>
        <UnitTag block="Torre A" unit="1204" />
      </>,
    );

    screen.getByText('Aprovado');
    screen.getByText('Torre A · 1204');
  });
});
