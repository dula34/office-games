import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from './app.js';
import { createHttpTestApp } from '../../testing/httpTestKit.js';

describe('static web serving', () => {
  let directory: string;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'office-games-web-'));
    await mkdir(join(directory, 'assets'));
    await writeFile(join(directory, 'index.html'), '<!doctype html><title>app</title>');
    await writeFile(join(directory, 'assets', 'app-abc123.js'), 'console.log(1)');
  });

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  function appWithWeb() {
    const core = createHttpTestApp();
    return buildApp(
      {
        sessionService: core.sessionService,
        historyService: core.historyService,
        playService: core.playService,
        sessions: core.sessions,
        hostAuth: core.hostAuth,
        clock: core.clock,
      },
      { webDirectory: directory },
    );
  }

  it('serves the app at the root and falls back to it for client-side routes', async () => {
    const app = appWithWeb();

    for (const url of ['/', '/play', '/play/emoji-quiz', '/display/123456?x=1']) {
      const response = await app.inject({ method: 'GET', url });
      expect(response.statusCode, url).toBe(200);
      expect(response.body).toContain('<title>app</title>');
      expect(response.headers['cache-control']).toBe('no-cache');
    }
  });

  it('serves hashed assets with long-lived caching', async () => {
    const response = await appWithWeb().inject({ method: 'GET', url: '/assets/app-abc123.js' });

    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toContain('text/javascript');
    expect(response.headers['cache-control']).toContain('immutable');
  });

  it('keeps unknown API routes as JSON 404s and never leaves the web directory', async () => {
    const app = appWithWeb();

    const api = await app.inject({ method: 'GET', url: '/api/nope' });
    expect(api.statusCode).toBe(404);
    expect(api.json()).toMatchObject({ error: 'NOT_FOUND' });

    const traversal = await app.inject({ method: 'GET', url: '/..%2F..%2Fetc%2Fpasswd' });
    expect(traversal.body).toContain('<title>app</title>');
  });
});
