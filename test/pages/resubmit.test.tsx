import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BLOCK_ID, CID, me, membership, UNIT_ID } from '../fixtures.ts';
import { apiError, mockApi } from '../mock-api.ts';
import { renderRoute } from '../render.tsx';

const publicCondo = {
  'GET /v1/public/condominiums/K7M2Q9XA': {
    body: {
      name: 'Residencial A',
      blocks: [
        {
          id: BLOCK_ID,
          name: 'Bloco 2',
          units: [
            { id: UNIT_ID, number: '101' },
            { id: 'u202', number: '202' },
          ],
        },
      ],
    },
  },
};

describe('corrigir e reenviar (T8, req. 18)', () => {
  it('recusado corrige a unidade pelo código do QR (T24) e volta para a espera', async () => {
    let resent = false;
    const rejected = membership({ status: 'rejected', rejection_reason: 'Você mora no 202' });
    const api = mockApi(
      {
        ...publicCondo,
        'GET /v1/me': () => ({
          body: me([
            resent ? { ...rejected, status: 'pending', rejection_reason: null } : rejected,
          ]),
        }),
        [`PATCH /v1/condominiums/${CID}/memberships/me`]: () => {
          resent = true;
          return { status: 204 };
        },
      },
      { loggedIn: true },
    );
    renderRoute(`/condominios/${CID}`);

    await screen.findByRole('heading', { name: 'Corrigir e enviar de novo' });
    // Começa com a unidade atual escolhida.
    expect((screen.getByLabelText('Unidade') as HTMLSelectElement).value).toBe(UNIT_ID);
    fireEvent.change(screen.getByLabelText('Unidade'), { target: { value: 'u202' } });
    fireEvent.click(screen.getByRole('radio', { name: 'Inquilino' }));
    fireEvent.click(screen.getByRole('button', { name: 'Enviar para o síndico' }));

    await screen.findByRole('heading', { name: 'Aguardando aprovação do síndico' });
    expect(api.callsTo('PATCH', `/v1/condominiums/${CID}/memberships/me`)[0]!.body).toEqual({
      unit_id: 'u202',
      unit_relation: 'tenant',
    });
  });

  it('erro da API aparece e o formulário continua', async () => {
    mockApi(
      {
        ...publicCondo,
        'GET /v1/me': {
          body: me([membership({ status: 'rejected', rejection_reason: null })]),
        },
        [`PATCH /v1/condominiums/${CID}/memberships/me`]: apiError(
          404,
          'UNIT_NOT_FOUND',
          'Unidade não encontrada neste condomínio.',
        ),
      },
      { loggedIn: true },
    );
    renderRoute(`/condominios/${CID}`);
    await screen.findByText('O síndico não informou o motivo.');

    fireEvent.click(screen.getByRole('button', { name: 'Enviar para o síndico' }));

    await screen.findByText('Unidade não encontrada neste condomínio.');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Enviar para o síndico' })).toBeTruthy(),
    );
  });

  it('pendente não vê o formulário de correção', async () => {
    mockApi(
      { 'GET /v1/me': { body: me([membership({ status: 'pending' })]) } },
      { loggedIn: true },
    );
    renderRoute(`/condominios/${CID}`);

    await screen.findByRole('heading', { name: 'Aguardando aprovação do síndico' });
    expect(screen.queryByRole('heading', { name: 'Corrigir e enviar de novo' })).toBeNull();
  });
});
