import Fastify, { type FastifyInstance } from 'fastify';
import type { HealthResponse } from '@office-games/shared';

export function buildApp(): FastifyInstance {
  const app = Fastify({ logger: false });

  app.get('/api/health', async (): Promise<HealthResponse> => ({ status: 'ok' }));

  return app;
}
