import { describe, expect, it } from 'vitest';
import { MINUTE, createTestApp, startedSession } from '../testing/testKit.js';
import { SessionCleanup } from './sessionCleanup.js';

const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const policy = { inactiveAfterMs: 12 * HOUR, retainFinishedMs: 30 * DAY };

function setup() {
  const app = createTestApp();
  const cleanup = new SessionCleanup(app.sessions, app.sessionService, app.clock, policy);
  return { app, cleanup };
}

describe('SessionCleanup', () => {
  it('ends a game nobody touched for 12 hours, even one without a timer', async () => {
    const { app, cleanup } = setup();
    const created = await app.sessionService.createSession({ durationMinutes: null });
    await app.sessionService.start(created.id);

    app.clock.advance(12 * HOUR - MINUTE);
    expect(await cleanup.run()).toEqual({ ended: 0, deleted: 0 });

    app.clock.advance(2 * MINUTE);
    expect(await cleanup.run()).toEqual({ ended: 1, deleted: 0 });
    expect((await app.sessions.findById(created.id))?.status).toBe('FINISHED');
  });

  it('also ends a game that was created but never started, and a paused one', async () => {
    const { app, cleanup } = setup();
    const lobby = await app.sessionService.createSession({ durationMinutes: 60 });
    const paused = await app.sessionService.createSession({ durationMinutes: 60 });
    await app.sessionService.start(paused.id);
    await app.sessionService.pause(paused.id);

    app.clock.advance(13 * HOUR);
    const result = await cleanup.run();

    expect(result.ended).toBe(2);
    expect((await app.sessions.findById(lobby.id))?.status).toBe('FINISHED');
    expect((await app.sessions.findById(paused.id))?.status).toBe('FINISHED');
  });

  it('counts answers as activity', async () => {
    const { app, cleanup } = setup();
    const ctx = await startedSession(app);
    await app.sessionService.extend(ctx.sessionId, 24 * 60);

    app.clock.advance(11 * HOUR);
    await app.playService.openGame(ctx.sessionId, ctx.foxes.id, 'quiz');
    await app.playService.openQuestion(ctx.sessionId, ctx.foxes.id, 'quiz', 'qz1');
    app.clock.advance(11 * HOUR);

    expect((await cleanup.run()).ended).toBe(0);
    expect((await app.sessions.findById(ctx.sessionId))?.status).toBe('RUNNING');
  });

  it('deletes finished games after the retention period only', async () => {
    const { app, cleanup } = setup();
    const created = await app.sessionService.createSession({ durationMinutes: 60 });
    await app.sessionService.start(created.id);
    await app.sessionService.end(created.id);

    app.clock.advance(29 * DAY);
    expect((await cleanup.run()).deleted).toBe(0);

    app.clock.advance(2 * DAY);
    expect((await cleanup.run()).deleted).toBe(1);
    expect(await app.sessions.findById(created.id)).toBeNull();
  });

  it('does nothing when both rules are switched off', async () => {
    const app = createTestApp();
    const cleanup = new SessionCleanup(app.sessions, app.sessionService, app.clock, {
      inactiveAfterMs: 0,
      retainFinishedMs: 0,
    });
    const created = await app.sessionService.createSession({ durationMinutes: null });
    await app.sessionService.start(created.id);
    await app.sessionService.end(created.id);
    const running = await app.sessionService.createSession({ durationMinutes: null });

    app.clock.advance(400 * DAY);

    expect(await cleanup.run()).toEqual({ ended: 0, deleted: 0 });
    expect(await app.sessions.findById(created.id)).not.toBeNull();
    expect((await app.sessions.findById(running.id))?.status).toBe('LOBBY');
  });
});
