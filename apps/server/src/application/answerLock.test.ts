import { describe, expect, it } from 'vitest';
import { createTestApp, startedSession } from '../testing/testKit.js';
import { ANSWER_CLAIM_TTL_MS } from './answerClaims.js';

async function setup() {
  const app = createTestApp();
  const ctx = await startedSession(app);
  const peter = await app.sessionService.joinSession({
    pin: ctx.pin,
    name: 'Peter',
    teamId: ctx.foxes.id,
  });
  await app.playService.openGame(ctx.sessionId, ctx.foxes.id, 'quiz');
  await app.playService.openQuestion(ctx.sessionId, ctx.foxes.id, 'quiz', 'qz1');
  return { app, ...ctx, peter: peter.player };
}

describe('answer claims', () => {
  it('shows teammates who is answering and keeps them from claiming too', async () => {
    const { app, sessionId, foxes, marek, peter } = await setup();

    await app.playService.claimAnswer(sessionId, foxes.id, 'quiz', marek.id, 'qz1');
    const seen = await app.playService.openGame(sessionId, foxes.id, 'quiz');

    expect(seen.answering).toEqual({ playerId: marek.id, playerName: 'Marek' });
    await expect(
      app.playService.claimAnswer(sessionId, foxes.id, 'quiz', peter.id, 'qz1'),
    ).rejects.toMatchObject({ code: 'ANSWER_LOCKED' });
  });

  it('rejects a teammate answer while another player holds the claim', async () => {
    const { app, sessionId, foxes, marek, peter } = await setup();
    await app.playService.claimAnswer(sessionId, foxes.id, 'quiz', marek.id, 'qz1');

    await expect(
      app.playService.submitAnswer(sessionId, foxes.id, 'quiz', peter.id, 'qz1', {
        type: 'choice',
        index: 0,
      }),
    ).rejects.toMatchObject({ code: 'ANSWER_LOCKED' });
  });

  it('frees the question when the holder submits', async () => {
    const { app, sessionId, foxes, marek } = await setup();
    await app.playService.claimAnswer(sessionId, foxes.id, 'quiz', marek.id, 'qz1');

    await app.playService.submitAnswer(sessionId, foxes.id, 'quiz', marek.id, 'qz1', {
      type: 'choice',
      index: 0,
    });
    const next = await app.playService.openGame(sessionId, foxes.id, 'quiz');

    expect(next.answering).toBeNull();
  });

  it('lets the holder release and a teammate take over', async () => {
    const { app, sessionId, foxes, marek, peter } = await setup();
    await app.playService.claimAnswer(sessionId, foxes.id, 'quiz', marek.id, 'qz1');

    await app.playService.releaseAnswer(sessionId, foxes.id, 'quiz', marek.id);
    const state = await app.playService.claimAnswer(sessionId, foxes.id, 'quiz', peter.id, 'qz1');

    expect(state.answering?.playerName).toBe('Peter');
  });

  it('expires an abandoned claim', async () => {
    const { app, sessionId, foxes, marek, peter } = await setup();
    await app.playService.claimAnswer(sessionId, foxes.id, 'quiz', marek.id, 'qz1');

    app.clock.advance(ANSWER_CLAIM_TTL_MS + 1);
    const state = await app.playService.claimAnswer(sessionId, foxes.id, 'quiz', peter.id, 'qz1');

    expect(state.answering?.playerName).toBe('Peter');
  });

  it('announces a new holder to the team once, not on every heartbeat', async () => {
    const { app, sessionId, foxes, marek } = await setup();
    const before = app.events.events.length;

    await app.playService.claimAnswer(sessionId, foxes.id, 'quiz', marek.id, 'qz1');
    await app.playService.claimAnswer(sessionId, foxes.id, 'quiz', marek.id, 'qz1');

    expect(app.events.events.length - before).toBe(1);
  });
});
