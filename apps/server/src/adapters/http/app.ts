import Fastify, { type FastifyInstance } from 'fastify';
import { errorHandler } from './errorMapping.js';
import { LoginThrottle } from './loginThrottle.js';
import { registerMediaRoutes } from './mediaRoutes.js';
import { registerStaticRoutes } from './staticRoutes.js';
import { registerRoutes, type RouteDeps } from './routes.js';

export interface BuildAppOptions {
  /** Directory with question media (SVG, melodies); served read-only under /api/media. */
  mediaDirectory?: string;
  /** Built web app; when set, it is served with a single-page-app fallback. */
  webDirectory?: string;
  /** Fastify log level; logging is off when omitted. */
  logLevel?: string;
  loginThrottle?: LoginThrottle;
  /** Use X-Forwarded-For for the client IP (login throttling); only behind a trusted proxy. */
  trustProxy?: boolean;
}

export function buildApp(
  deps: Omit<RouteDeps, 'loginThrottle'>,
  options: BuildAppOptions = {},
): FastifyInstance {
  const app = Fastify({
    logger: options.logLevel ? { level: options.logLevel } : false,
    trustProxy: options.trustProxy ?? false,
  });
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

  registerRoutes(app, {
    ...deps,
    loginThrottle: options.loginThrottle ?? new LoginThrottle(deps.clock),
  });
  if (options.mediaDirectory) registerMediaRoutes(app, options.mediaDirectory);
  if (options.webDirectory) registerStaticRoutes(app, options.webDirectory);
  return app;
}
