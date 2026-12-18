import { describe, expect, it } from 'vitest';
import { createHttpTestApp } from '../../testing/httpTestKit.js';
import { startedSession } from '../../testing/testKit.js';

describe('history routes', () => {
  it('require the host login', async () => {
    const { app } = createHttpTestApp();

    const response = await app.inject({ method: 'GET', url: '/api/host/history' });

    expect(response.statusCode).toBe(401);
  });

  it('list, protect, report and delete a game', async () => {
    const kit = createHttpTestApp();
    const headers = await kit.loginHost();
    const { sessionId } = await startedSession(kit);
    await kit.sessionService.end(sessionId);

    const list = await kit.app.inject({ method: 'GET', url: '/api/host/history', headers });
    expect(list.json<{ items: { sessionId: string }[] }>().items[0]?.sessionId).toBe(sessionId);

    const keep = await kit.app.inject({
      method: 'PUT',
      url: `/api/host/history/${sessionId}/protected`,
      headers,
      payload: { protected: true },
    });
    expect(keep.statusCode).toBe(204);

    const report = await kit.app.inject({
      method: 'GET',
      url: `/api/host/history/${sessionId}`,
      headers,
    });
    expect(report.json<{ summary: { protected: boolean } }>().summary.protected).toBe(true);

    const questions = await kit.app.inject({
      method: 'GET',
      url: '/api/host/history/questions',
      headers,
    });
    expect(questions.statusCode).toBe(200);

    const removed = await kit.app.inject({
      method: 'DELETE',
      url: `/api/host/history/${sessionId}`,
      headers,
    });
    expect(removed.statusCode).toBe(204);
    const gone = await kit.app.inject({
      method: 'GET',
      url: `/api/host/history/${sessionId}`,
      headers,
    });
    expect(gone.statusCode).toBe(404);
  });
});
