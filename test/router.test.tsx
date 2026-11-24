import { screen } from '@testing-library/react';
import { describe, it } from 'vitest';
import { renderRoute } from './render.tsx';

describe('roteamento (T1)', () => {
  it('endereço desconhecido mostra a página de não encontrado', async () => {
    renderRoute('/nao-existe');

    await screen.findByRole('heading', { name: 'Esse endereço não existe' });
    screen.getByRole('link', { name: 'volte para o início' });
  });

  it('a vitrine não existe no build de produção', async () => {
    renderRoute('/vitrine', { dev: false });

    await screen.findByRole('heading', { name: 'Esse endereço não existe' });
  });
});
