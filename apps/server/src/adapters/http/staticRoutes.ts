import { readFile } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import type { FastifyInstance } from 'fastify';

const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

const SPA_ENTRY = 'index.html';

/** Serves the built web app and falls back to index.html so client-side routes survive a reload. */
export function registerStaticRoutes(app: FastifyInstance, webDirectory: string): void {
  const root = resolve(webDirectory);

  app.setNotFoundHandler(async (request, reply) => {
    const isApi = request.url.startsWith('/api/') || request.url.startsWith('/ws');
    if ((request.method !== 'GET' && request.method !== 'HEAD') || isApi) {
      return reply.status(404).send({ error: 'NOT_FOUND', message: 'Route not found' });
    }

    const requested = decodeURIComponent(request.url.split('?')[0] ?? '/');
    let target = resolve(join(root, requested === '/' ? SPA_ENTRY : requested));
    if (!target.startsWith(root + sep)) target = join(root, SPA_ENTRY);

    let body = await readFile(target).catch(() => null);
    if (body === null || !CONTENT_TYPES[extname(target)]) {
      target = join(root, SPA_ENTRY);
      body = await readFile(target).catch(() => null);
    }
    if (body === null)
      return reply.status(404).send({ error: 'NOT_FOUND', message: 'Web app not built' });

    const hashedAsset = target.includes(`${sep}assets${sep}`);
    return reply
      .header('content-type', CONTENT_TYPES[extname(target)] ?? 'application/octet-stream')
      .header('cache-control', hashedAsset ? 'public, max-age=31536000, immutable' : 'no-cache')
      .send(body);
  });
}
