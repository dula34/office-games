import Fastify, { type FastifyInstance } from 'fastify';
import { errorHandler } from './errorMapping.js';
import { registerRoutes, type RouteDeps } from './routes.js';

export function buildApp(deps: RouteDeps): FastifyInstance {
  const app = Fastify({ logger: false });
  app.setErrorHandler(errorHandler);
  registerRoutes(app, deps);
  return app;
}
