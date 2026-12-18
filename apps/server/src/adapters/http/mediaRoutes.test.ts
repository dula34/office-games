import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from './app.js';
import { createHttpTestApp } from '../../testing/httpTestKit.js';

describe('media routes', () => {
  let directory: string;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'office-games-media-'));
    await mkdir(join(directory, 'logos'));
    await writeFile(
      join(directory, 'logos', 'l01.svg'),
      '<svg xmlns="http://www.w3.org/2000/svg"/>',
    );
    await writeFile(join(directory, 'secret.txt'), 'not media');
  });

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  function appWithMedia() {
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
      { mediaDirectory: directory },
    );
  }

  it('serves media with the right content type', async () => {
    const response = await appWithMedia().inject({
      method: 'GET',
      url: '/api/media/logos/l01.svg',
    });

    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toContain('image/svg+xml');
  });

  it('returns 404 for missing files, unknown types and path traversal', async () => {
    const app = appWithMedia();

    for (const url of [
      '/api/media/logos/nope.svg',
      '/api/media/secret.txt',
      '/api/media/..%2Fsecret.svg',
      '/api/media/%2e%2e/secret.txt',
    ]) {
      expect((await app.inject({ method: 'GET', url })).statusCode).toBe(404);
    }
  });
});
