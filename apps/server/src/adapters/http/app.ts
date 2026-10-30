import Fastify, { type FastifyInstance } from 'fastify';
import { errorHandler } from './errorMapping.js';
import { registerRoutes, type RouteDeps } from './routes.js';

export function buildApp(deps: RouteDeps): FastifyInstance {
  const app = Fastify({ logger: false });
  app.setErrorHandler(errorHandler);

  // Action endpoints (start, open, ...) have no body; accept them even when a client sends a
  // JSON content type, instead of failing with "body cannot be empty".
  app.addContentTypeParser('application/json', { parseAs: 'string' }, (_request, body, done) => {
    if (body === '') return done(null, undefined);
    try {
      done(null, JSON.parse(body as string));
    } catch {
      done(Object.assign(new Error('Invalid JSON body'), { statusCode: 400 }), undefined);
    }
  });

  registerRoutes(app, deps);
  return app;
}
