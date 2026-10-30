import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import type { FastifyInstance } from 'fastify';

const CONTENT_TYPES: Record<string, string> = {
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.rtttl': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
};

export function registerMediaRoutes(app: FastifyInstance, mediaDirectory: string): void {
  const root = resolve(mediaDirectory);

  app.get<{ Params: { '*': string } }>('/api/media/*', async (request, reply) => {
    const target = resolve(root, request.params['*']);
    const contentType = CONTENT_TYPES[extname(target).toLowerCase()];
    // Reject path traversal and unknown file types before touching the disk.
    if (!target.startsWith(root + sep) || !contentType) {
      return reply.status(404).send({ error: 'NOT_FOUND', message: 'Media not found' });
    }
    try {
      const file = await readFile(target);
      return reply
        .header('content-type', contentType)
        .header('cache-control', 'public, max-age=3600')
        .send(file);
    } catch {
      return reply.status(404).send({ error: 'NOT_FOUND', message: 'Media not found' });
    }
  });
}
