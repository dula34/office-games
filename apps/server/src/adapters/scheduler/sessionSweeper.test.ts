import { describe, expect, it } from 'vitest';
import { MINUTE, createTestApp, startedSession } from '../../testing/testKit.js';
import { SessionSweeper } from './sessionSweeper.js';

describe('SessionSweeper', () => {
  it('expires open questions and finishes sessions without any client request', async () => {
    const app = createTestApp();
    const ctx = await startedSession(app);
    const sweeper = new SessionSweeper(app.sessions, app.sessionService, 1000);
    await app.playService.openGame(ctx.sessionId, ctx.foxes.id, 'quiz');
    await app.playService.openQuestion(ctx.sessionId, ctx.foxes.id, 'quiz', 'qz1');

    app.clock.advance(31_000);
    await sweeper.tick();

    const progress = await app.sessions.findProgress(ctx.sessionId, ctx.foxes.id, 'quiz');
    expect(progress?.records[0]).toMatchObject({ outcome: 'EXPIRED', points: 0 });
    expect(app.events.events.some((e) => e.type === 'progress.changed')).toBe(true);

    app.clock.advance(61 * MINUTE);
    await sweeper.tick();

    expect((await app.sessions.findById(ctx.sessionId))?.status).toBe('FINISHED');
    expect(await app.sessions.listRunning()).toEqual([]);
  });

  it('keeps ticking when one session fails', async () => {
    const app = createTestApp();
    const errors: unknown[] = [];
    const failing = { ...app.sessionService, sweep: () => Promise.reject(new Error('boom')) };
    await startedSession(app);
    const sweeper = new SessionSweeper(
      app.sessions,
      failing as unknown as typeof app.sessionService,
      1000,
      (error) => errors.push(error),
    );

    await sweeper.tick();

    expect(errors).toHaveLength(1);
  });
});
