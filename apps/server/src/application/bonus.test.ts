import { describe, expect, it } from 'vitest';
import { createTestApp, startedSession } from '../testing/testKit.js';

type Context = Awaited<ReturnType<typeof startedSession>> & {
  app: ReturnType<typeof createTestApp>;
};

async function setup(bonusAttempts?: number): Promise<Context> {
  const app = createTestApp();
  if (bonusAttempts === undefined) return { app, ...(await startedSession(app)) };
  const created = await app.sessionService.createSession({
    durationMinutes: 60,
    teamNames: ['Foxes', 'Wolves'],
    bonusAttempts,
  });
  const [foxes, wolves] = created.teams as [(typeof created.teams)[0], (typeof created.teams)[0]];
  const marek = await app.sessionService.joinSession({
    pin: created.pin,
    name: 'Marek',
    teamId: foxes.id,
  });
  const jana = await app.sessionService.joinSession({
    pin: created.pin,
    name: 'Jana',
    teamId: wolves.id,
  });
  await app.sessionService.start(created.id);
  return {
    app,
    sessionId: created.id,
    pin: created.pin,
    foxes,
    wolves,
    marek: marek.player,
    jana: jana.player,
  };
}

/** Answers every question of every game (wrongly) so the team has completed all games. */
async function completeAllGames({ app, sessionId, foxes, marek }: Context): Promise<void> {
  for (const gameId of ['quiz', 'guess']) {
    let state = await app.playService.openGame(sessionId, foxes.id, gameId);
    while (state.question) {
      const { id, answerType } = state.question;
      const opened = await app.playService.openQuestion(sessionId, foxes.id, gameId, id);
      const wrongChoice = opened.question?.options?.indexOf('Košice') ?? 0;
      const answer =
        answerType === 'choice'
          ? ({ type: 'choice', index: wrongChoice } as const)
          : answerType === 'boolean'
            ? ({ type: 'boolean', value: false } as const)
            : ({ type: 'number', value: 0 } as const);
      await app.playService.submitAnswer(sessionId, foxes.id, gameId, marek.id, id, answer);
      state = await app.playService.getGameState(sessionId, foxes.id, gameId);
    }
  }
}

describe('bonus game', () => {
  it('stays locked until every game is completed', async () => {
    const ctx = await setup();

    const before = await ctx.app.playService.getTeamDashboard(ctx.sessionId, ctx.foxes.id);
    expect(before.bonus).toMatchObject({ status: 'LOCKED', attemptsMax: 10, attemptsUsed: 0 });
    await expect(
      ctx.app.playService.submitBonusRun(ctx.sessionId, ctx.foxes.id, ctx.marek.id, 3, 5000),
    ).rejects.toMatchObject({ code: 'BONUS_NOT_AVAILABLE' });

    await completeAllGames(ctx);
    const after = await ctx.app.playService.getTeamDashboard(ctx.sessionId, ctx.foxes.id);
    expect(after.bonus.status).toBe('AVAILABLE');
  });

  it('adds the obstacles of all attempts to the team score', async () => {
    const ctx = await setup();
    await completeAllGames(ctx);

    await ctx.app.playService.submitBonusRun(ctx.sessionId, ctx.foxes.id, ctx.marek.id, 2, 4000);
    const view = await ctx.app.playService.submitBonusRun(
      ctx.sessionId,
      ctx.foxes.id,
      ctx.marek.id,
      4,
      6000,
    );
    await ctx.app.playService.submitBonusRun(ctx.sessionId, ctx.foxes.id, ctx.marek.id, 1, 3000);

    expect(view).toMatchObject({ attemptsUsed: 2, bestScore: 4, points: 30 });
    const dashboard = await ctx.app.playService.getTeamDashboard(ctx.sessionId, ctx.foxes.id);
    expect(dashboard.score).toBe(35);
    expect(dashboard.bonus).toMatchObject({ attemptsUsed: 3, bestScore: 4, points: 35 });
    const leaderboard = await ctx.app.sessionService.getLeaderboard(ctx.sessionId);
    expect(leaderboard[0]).toMatchObject({ teamId: ctx.foxes.id, score: 35 });
  });

  it('shows finished games and bonus runs as highlights', async () => {
    const ctx = await setup();
    await completeAllGames(ctx);
    ctx.app.clock.advance(6000);
    await ctx.app.playService.submitBonusRun(ctx.sessionId, ctx.foxes.id, ctx.marek.id, 3, 5000);

    const { highlights } = await ctx.app.sessionService.getOverview(ctx.sessionId);

    expect(highlights[0]).toMatchObject({ kind: 'BONUS_RUN', teamName: 'Foxes', value: 3 });
    expect(
      highlights.filter((item) => item.kind === 'GAME_COMPLETED' || item.kind === 'PERFECT_GAME'),
    ).toHaveLength(2);
  });

  it('stops after the configured number of attempts', async () => {
    const ctx = await setup(2);
    await completeAllGames(ctx);

    await ctx.app.playService.submitBonusRun(ctx.sessionId, ctx.foxes.id, ctx.marek.id, 0, 1000);
    await ctx.app.playService.submitBonusRun(ctx.sessionId, ctx.foxes.id, ctx.marek.id, 0, 1000);

    const dashboard = await ctx.app.playService.getTeamDashboard(ctx.sessionId, ctx.foxes.id);
    expect(dashboard.bonus.status).toBe('EXHAUSTED');
    await expect(
      ctx.app.playService.submitBonusRun(ctx.sessionId, ctx.foxes.id, ctx.marek.id, 1, 5000),
    ).rejects.toMatchObject({ code: 'BONUS_NOT_AVAILABLE' });
  });

  it('can be turned off with zero attempts', async () => {
    const ctx = await setup(0);
    await completeAllGames(ctx);

    const dashboard = await ctx.app.playService.getTeamDashboard(ctx.sessionId, ctx.foxes.id);
    expect(dashboard.bonus.status).toBe('DISABLED');
  });

  it('rejects an impossibly fast score, forged timing and players of other teams', async () => {
    const ctx = await setup();
    await completeAllGames(ctx);

    await expect(
      ctx.app.playService.submitBonusRun(ctx.sessionId, ctx.foxes.id, ctx.marek.id, 50, 1000),
    ).rejects.toMatchObject({ code: 'INVALID_ARGUMENT' });
    await expect(
      ctx.app.playService.submitBonusRun(ctx.sessionId, ctx.foxes.id, ctx.jana.id, 1, 5000),
    ).rejects.toMatchObject({ code: 'PLAYER_NOT_IN_TEAM' });

    const { runToken } = await ctx.app.playService.startBonusRun(
      ctx.sessionId,
      ctx.foxes.id,
      ctx.marek.id,
    );
    ctx.app.clock.advance(1000);
    // Client claims 50 seconds elapsed, but server clock only saw 1 second.
    await expect(
      ctx.app.playService.submitBonusRun(
        ctx.sessionId,
        ctx.foxes.id,
        ctx.marek.id,
        20,
        50_000,
        runToken,
      ),
    ).rejects.toMatchObject({ code: 'INVALID_ARGUMENT' });
    // Token is single-use and cannot be replayed.
    await expect(
      ctx.app.playService.submitBonusRun(
        ctx.sessionId,
        ctx.foxes.id,
        ctx.marek.id,
        0,
        1000,
        runToken,
      ),
    ).rejects.toMatchObject({ code: 'INVALID_ARGUMENT' });
  });
});
