import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import type { Config } from '../../src/config/env.ts';
import { buildTestApp } from '../helper.ts';

/** IP que a API enxerga (é o que o limite de tentativas usa), atrás ou não do nginx. */
describe('TRUST_PROXY', () => {
  let app: FastifyInstance;

  afterEach(async () => {
    await app.close();
  });

  async function seenIp(
    config: Partial<Config>,
    remoteAddress: string,
    forwardedFor?: string,
  ): Promise<string> {
    app = await buildTestApp({
      config,
      beforeReady: (instance) => {
        instance.get('/__ip', async (request) => ({ ip: request.ip }));
      },
    });
    const res = await app.inject({
      method: 'GET',
      url: '/__ip',
      remoteAddress,
      headers: forwardedFor ? { 'x-forwarded-for': forwardedFor } : {},
    });
    return (res.json() as { ip: string }).ip;
  }

  it('atrás do nginx confiável, vale o IP que o nginx acrescentou', async () => {
    expect(await seenIp({ TRUST_PROXY: '127.0.0.1' }, '127.0.0.1', '203.0.113.5')).toBe(
      '203.0.113.5',
    );
  });

  it('IP forjado pelo cliente no X-Forwarded-For é ignorado', async () => {
    // O cliente mandou "1.1.1.1"; o nginx acrescentou o IP real no fim.
    expect(await seenIp({ TRUST_PROXY: '127.0.0.1' }, '127.0.0.1', '1.1.1.1, 203.0.113.5')).toBe(
      '203.0.113.5',
    );
  });

  it('conexão que não vem do proxy confiável não escolhe o próprio IP', async () => {
    expect(await seenIp({ TRUST_PROXY: '127.0.0.1' }, '198.51.100.7', '1.1.1.1')).toBe(
      '198.51.100.7',
    );
  });

  it('sem TRUST_PROXY, o X-Forwarded-For é ignorado', async () => {
    expect(await seenIp({}, '127.0.0.1', '203.0.113.5')).toBe('127.0.0.1');
  });
});
