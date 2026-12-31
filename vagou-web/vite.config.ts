import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  server: {
    // Em desenvolvimento, /v1/* vai para a API local, no mesmo caminho: o cookie do
    // refresh token (Path=/v1/auth) só chega à API se o caminho não for reescrito (W13).
    proxy: {
      '/v1': 'http://localhost:3333',
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['test/setup.ts'],
    css: { modules: { classNameStrategy: 'non-scoped' } },
  },
});
