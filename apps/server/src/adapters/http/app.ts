import Fastify, { type FastifyInstance } from 'fastify';
import { errorHandler } from './errorMapping.js';
import { registerMediaRoutes } from './mediaRoutes.js';
import { registerRoutes, type RouteDeps } from './routes.js';

export interface BuildAppOptions {
  /** Directory with question media (SVG, melodies); served read-only under /api/media. */
  mediaDirectory?: string;
}

export function buildApp(deps: RouteDeps, options: BuildAppOptions = {}): FastifyInstance {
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
  if (options.mediaDirectory) registerMediaRoutes(app, options.mediaDirectory);
  return app;
}
