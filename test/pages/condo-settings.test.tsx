import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CID, me, membership, meRoute } from '../fixtures.ts';
import { apiError, mockApi } from '../mock-api.ts';
import { renderRoute } from '../render.tsx';

const base = `/v1/condominiums/${CID}`;
type Block = { id: string; name: string; units: { id: string; number: string }[] };

/** API com estado: blocos e unidades mudam como na de verdade. */
function settingsApi(blocks: Block[]) {
  const condo = {
    id: CID,
    name: 'Residencial A',
    address: 'Rua das Flores, 100',
    tenants_can_list_spots: true,
    invite_validity_days: 7,
    timezone: 'America/Sao_Paulo',
  };
  let seq = 0;
  const block = (id: string) => blocks.find((b) => b.id === id)!;
  return mockApi(
    {
      ...meRoute(me([membership({ role: 'manager' })])),
      [`GET ${base}`]: () => ({ body: condo }),
      [`PATCH ${base}`]: ({ body }) => {
        Object.assign(condo, body);
        return { body: condo };
      },
      [`GET ${base}/blocks`]: () => ({ body: { items: blocks } }),
      [`POST ${base}/blocks`]: ({ body }) => {
        const created = { id: `b${++seq}`, name: (body as { name: string }).name, units: [] };
        blocks.push(created);
        return { status: 201, body: { id: created.id, name: created.name } };
      },
      [`PATCH ${base}/blocks/:blockId`]: ({ params, body }) => {
        block(params.blockId!).name = (body as { name: string }).name;
        return { body: { id: params.blockId, name: block(params.blockId!).name } };
      },
      [`DELETE ${base}/blocks/:blockId`]: ({ params }) => {
        if (block(params.blockId!).units.length > 0) {
          return apiError(409, 'BLOCK_NOT_EMPTY', 'O bloco ainda tem unidades.');
        }
        blocks.splice(blocks.indexOf(block(params.blockId!)), 1);
        return { status: 204 };
      },
      [`POST ${base}/units`]: ({ body }) => {
        const { block_id, number } = body as { block_id: string; number: string };
        if (block(block_id).units.some((u) => u.number === number)) {
          return apiError(409, 'UNIT_NUMBER_TAKEN', 'Já existe uma unidade com esse número.');
        }
        const unit = { id: `u${++seq}`, number };
        block(block_id).units.push(unit);
        return { status: 201, body: { ...unit, block_id } };
      },
      [`PATCH ${base}/units/:unitId`]: ({ params, body }) => {
        const unit = blocks.flatMap((b) => b.units).find((u) => u.id === params.unitId)!;
        unit.number = (body as { number: string }).number;
        return { body: unit };
      },
      [`DELETE ${base}/units/:unitId`]: () =>
        apiError(409, 'UNIT_HAS_RESIDENTS', 'A unidade tem moradores vinculados.'),
    },
    { loggedIn: true },
  );
}

describe('dados do condomínio, blocos e unidades (T11, req. 2, 3 e 13)', () => {
  it('salva nome, endereço, fuso, validade dos convites e a regra de inquilinos', async () => {
    const api = settingsApi([]);
    renderRoute(`/condominios/${CID}/condominio`);
    const form = await screen.findByRole('form', { name: 'Dados do condomínio' });

    fireEvent.change(within(form).getByLabelText('Endereço'), {
      target: { value: '  Rua Nova, 200 ' },
    });
    fireEvent.change(within(form).getByLabelText('Fuso horário'), {
      target: { value: 'America/Campo_Grande' },
    });
    fireEvent.change(within(form).getByLabelText('Validade dos convites (dias)'), {
      target: { value: '15' },
    });
    fireEvent.click(within(form).getByLabelText('Inquilinos podem anunciar vagas'));
    fireEvent.click(within(form).getByRole('button', { name: 'Salvar dados' }));

    await within(form).findByText('Dados salvos.');
    expect(api.callsTo('PATCH', base)[0]!.body).toEqual({
      name: 'Residencial A',
      address: 'Rua Nova, 200',
      timezone: 'America/Campo_Grande',
      tenants_can_list_spots: false,
      invite_validity_days: 15,
    });
  });

  it('cria bloco e unidade; número repetido mostra o erro da API', async () => {
    const api = settingsApi([]);
    renderRoute(`/condominios/${CID}/condominio`);
    const newBlock = await screen.findByRole('form', { name: 'Novo bloco' });

    fireEvent.change(within(newBlock).getByLabelText('Novo bloco ou torre'), {
      target: { value: 'Bloco 2' },
    });
    fireEvent.click(within(newBlock).getByRole('button', { name: 'Adicionar bloco' }));
    const block = await screen.findByRole('region', { name: 'Bloco 2' });
    // O campo de novo bloco voltou vazio.
    await waitFor(() =>
      expect((screen.getByLabelText('Novo bloco ou torre') as HTMLInputElement).value).toBe(''),
    );

    fireEvent.change(within(block).getByLabelText('Nova unidade'), { target: { value: '101' } });
    fireEvent.click(within(block).getByRole('button', { name: 'Adicionar' }));
    await within(block).findByRole('button', { name: 'Editar unidade 101' });
    expect(api.callsTo('POST', `${base}/units`)[0]!.body).toEqual({
      block_id: 'b1',
      number: '101',
    });

    fireEvent.change(within(block).getByLabelText('Nova unidade'), { target: { value: '101' } });
    fireEvent.click(within(block).getByRole('button', { name: 'Adicionar' }));
    await within(block).findByText('Já existe uma unidade com esse número.');
  });

  it('renomeia bloco; excluir pede confirmação e mostra o erro de bloco com unidades', async () => {
    const api = settingsApi([{ id: 'b1', name: 'Bloco 2', units: [{ id: 'u1', number: '101' }] }]);
    renderRoute(`/condominios/${CID}/condominio`);
    let block = await screen.findByRole('region', { name: 'Bloco 2' });

    fireEvent.click(within(block).getByRole('button', { name: 'Renomear' }));
    fireEvent.change(within(block).getByLabelText('Nome do bloco'), {
      target: { value: 'Torre B' },
    });
    fireEvent.click(within(block).getByRole('button', { name: 'Salvar nome' }));
    block = await screen.findByRole('region', { name: 'Torre B' });

    fireEvent.click(within(block).getByRole('button', { name: 'Excluir bloco' }));
    expect(api.callsTo('DELETE', `${base}/blocks/b1`)).toHaveLength(0);
    fireEvent.click(within(block).getByRole('button', { name: 'Confirmar exclusão' }));
    await within(block).findByText('O bloco ainda tem unidades.');
  });

  it('editar unidade: muda o número; excluir com moradores mostra o erro', async () => {
    const api = settingsApi([{ id: 'b1', name: 'Bloco 2', units: [{ id: 'u1', number: '101' }] }]);
    renderRoute(`/condominios/${CID}/condominio`);
    const block = await screen.findByRole('region', { name: 'Bloco 2' });

    fireEvent.click(within(block).getByRole('button', { name: 'Editar unidade 101' }));
    fireEvent.change(within(block).getByLabelText('Número da unidade 101'), {
      target: { value: '102' },
    });
    fireEvent.click(within(block).getByRole('button', { name: 'Salvar' }));
    await within(block).findByRole('button', { name: 'Editar unidade 102' });
    expect(api.callsTo('PATCH', `${base}/units/u1`)[0]!.body).toEqual({ number: '102' });

    fireEvent.click(within(block).getByRole('button', { name: 'Editar unidade 102' }));
    fireEvent.click(within(block).getByRole('button', { name: 'Excluir' }));
    await within(block).findByText('A unidade tem moradores vinculados.');
  });
});
