import { describe, expect, it } from 'vitest';
import { createHttpTestApp } from '../../testing/httpTestKit.js';

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

describe('REST game flow', () => {
  it('runs a session from creation to a scored answer and the big screen', async () => {
    const { app, loginHost, clock } = createHttpTestApp();
    const host = await loginHost();
    const post = async (url: string, payload?: object, headers: Record<string, string> = {}) => {
      const response = await app.inject({ method: 'POST', url, payload, headers });
      return { status: response.statusCode, body: response.json() as Json };
    };
    const get = async (url: string) => {
      const response = await app.inject({ method: 'GET', url });
      return { status: response.statusCode, body: response.json() as Json };
    };

    const created = await post(
      '/api/sessions',
      { durationMinutes: 60, teamNames: ['Foxes', 'Wolves'] },
      host,
    );
    expect(created.status).toBe(201);
    const { id: sessionId, pin } = created.body;
    const foxesId = created.body.teams[0].id as string;

    const joined = await post('/api/join', { pin, name: 'Marek', teamId: foxesId });
    const playerId = joined.body.player.id as string;
    expect(joined.status).toBe(200);

    expect((await post(`/api/sessions/${sessionId}/start`, undefined, host)).body.status).toBe(
      'RUNNING',
    );

    const base = `/api/sessions/${sessionId}/teams/${foxesId}`;
    const dashboard = await get(`${base}/dashboard`);
    expect(dashboard.body.serverTimeMs).toBe(clock.now());

    const gameId = dashboard.body.games[0].gameId as string;
    const opened = await post(`${base}/games/${gameId}/open`);
    const questionId = opened.body.question.id as string;
    expect(JSON.stringify(opened.body)).not.toContain('correctIndex');

    await post(`${base}/games/${gameId}/questions/${questionId}/open`);
    clock.advance(3000);
    const answered = await post(`${base}/games/${gameId}/questions/${questionId}/answer`, {
      playerId,
      answer: { type: 'choice', index: 1 },
    });
    expect(answered.status).toBe(200);
    expect(answered.body).toMatchObject({ isCorrect: true, points: 145 });

    const second = await post(`${base}/games/${gameId}/questions/${questionId}/answer`, {
      playerId,
      answer: { type: 'choice', index: 1 },
    });
    expect(second.status).toBe(409);

    const display = await get(`/api/display/${pin}`);
    expect(display.body.leaderboard[0]).toMatchObject({ teamId: foxesId, score: 145, rank: 1 });
  });

  it('maps domain errors to HTTP statuses', async () => {
    const { app } = createHttpTestApp();

    const unknownPin = await app.inject({
      method: 'POST',
      url: '/api/join',
      payload: { pin: '999999', name: 'X' },
    });
    expect(unknownPin.statusCode).toBe(404);

    const unknownDisplay = await app.inject({ method: 'GET', url: '/api/display/000000' });
    expect(unknownDisplay.statusCode).toBe(404);
  });
});
