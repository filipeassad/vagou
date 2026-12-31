import type { FastifyServerOptions } from 'fastify';
import type { DestinationStream } from 'pino';
import type { Config } from './env.ts';
import { loggerOptions } from './logger.ts';

/**
 * Opções do `Fastify()`, iguais no server.ts e nos testes.
 *
 * `trustProxy`: só os IPs de `TRUST_PROXY` (o nginx) podem informar o IP do cliente pelo
 * X-Forwarded-For. O Fastify lê o cabeçalho da direita para a esquerda e para no primeiro
 * endereço não confiável, que é o que o nginx acrescentou; o que o cliente mandou antes é
 * ignorado. Sem `TRUST_PROXY`, vale o IP da conexão.
 */
export function fastifyOptions(
  config: Pick<Config, 'LOG_LEVEL' | 'TRUST_PROXY'>,
  stream?: DestinationStream,
): FastifyServerOptions {
  return {
    logger: loggerOptions(config, stream),
    trustProxy: config.TRUST_PROXY ?? false,
  };
}
