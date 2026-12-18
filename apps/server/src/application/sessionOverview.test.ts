import { describe, expect, it } from 'vitest';
import { createTestApp, startedSession } from '../testing/testKit.js';

async function setup() {
  const app = createTestApp();
  const ctx = await startedSession(app);
  return { app, ...ctx };
}

async function answerCorrectly(
  app: Awaited<ReturnType<typeof setup>>['app'],
  ctx: Awaited<ReturnType<typeof setup>>,
) {
  await app.playService.openGame(ctx.sessionId, ctx.foxes.id, 'quiz');
  const opened = await app.playService.openQuestion(ctx.sessionId, ctx.foxes.id, 'quiz', 'qz1');
  const rightIndex = opened.question?.options?.indexOf('Bratislava') ?? 0;
  app.clock.advance(3000);
  await app.playService.submitAnswer(ctx.sessionId, ctx.foxes.id, 'quiz', ctx.marek.id, 'qz1', {
    type: 'choice',
    index: rightIndex,
  });
  return rightIndex;
}

describe('session overview', () => {
  it('contains the join link, game count and answer totals', async () => {
    const { app, sessionId, pin } = await setup();

    const overview = await app.sessionService.getOverview(sessionId);

    expect(overview.joinUrl).toBe(`http://localhost:5173/?pin=${pin}`);
    expect(overview.gameCount).toBe(2);
    expect(overview.answeredTotal).toBe(0);
    expect(overview.highlights).toEqual([]);
    expect(overview.awards).toEqual([]);
  });

  it('lists highlights and awards from the answers', async () => {
    const ctx = await setup();
    await answerCorrectly(ctx.app, ctx);
    await ctx.app.playService.openQuestion(ctx.sessionId, ctx.foxes.id, 'quiz', 'qz2');
    ctx.app.clock.advance(2000);
    await ctx.app.playService.submitAnswer(
      ctx.sessionId,
      ctx.foxes.id,
      'quiz',
      ctx.marek.id,
      'qz2',
      {
        type: 'boolean',
        value: false,
      },
    );

    const { highlights, awards, answeredTotal } = await ctx.app.sessionService.getOverview(
      ctx.sessionId,
    );

    expect(answeredTotal).toBe(2);
    expect(highlights.map((item) => [item.kind, item.gameTitle])).toEqual([
      ['GAME_COMPLETED', 'Quiz'],
    ]);
    expect(awards).toContainEqual(expect.objectContaining({ kind: 'MVP', value: 1 }));
  });

  it('reviews a game with the teammate who answered each question', async () => {
    const ctx = await setup();
    const rightIndex = await answerCorrectly(ctx.app, ctx);

    const review = await ctx.app.playService.getGameReview(ctx.sessionId, ctx.foxes.id, 'quiz');

    expect(review).toMatchObject({ gameId: 'quiz', title: 'Quiz' });
    expect(review.items).toHaveLength(1);
    expect(review.items[0]).toMatchObject({
      index: 0,
      questionId: 'qz1',
      submittedByName: 'Marek',
      givenAnswer: { type: 'choice', index: rightIndex },
    });
    expect(review.items[0]?.correctAnswer).toBeDefined();
  });

  it('builds the host view with players and team progress', async () => {
    const ctx = await setup();
    await ctx.app.playService.openGame(ctx.sessionId, ctx.foxes.id, 'quiz');
    await ctx.app.playService.openQuestion(ctx.sessionId, ctx.foxes.id, 'quiz', 'qz1');

    const host = await ctx.app.sessionService.getHostView(ctx.sessionId);

    expect(host.players.map((player) => player.name)).toEqual(['Marek', 'Jana']);
    expect(host.teamProgress.find((team) => team.id === ctx.foxes.id)).toMatchObject({
      memberCount: 1,
      currentGameTitle: 'Quiz',
    });
    expect(
      host.teamProgress.find((team) => team.id === ctx.wolves.id)?.currentGameTitle,
    ).toBeNull();
  });

  describe('hidden leaderboard', () => {
    it('hides scores and order on the display view but not for the host', async () => {
      const ctx = await setup();
      await answerCorrectly(ctx.app, ctx);
      await ctx.app.sessionService.setLeaderboardHidden(ctx.sessionId, true);

      const display = await ctx.app.sessionService.getDisplayOverview(ctx.sessionId);
      const host = await ctx.app.sessionService.getHostView(ctx.sessionId);

      expect(display.leaderboardHidden).toBe(true);
      expect(host.leaderboardHidden).toBe(true);
      expect(display.leaderboard.every((entry) => entry.score === 0)).toBe(true);
      expect(display.leaderboard.map((entry) => entry.teamId)).toEqual(
        [ctx.foxes, ctx.wolves].sort((a, b) => a.name.localeCompare(b.name)).map((team) => team.id),
      );
      expect(display.highlights).toEqual([]);
      expect(host.leaderboard[0]).toMatchObject({ teamId: ctx.foxes.id, score: 145 });
    });

    it('reveals the final results once the session finishes', async () => {
      const ctx = await setup();
      await answerCorrectly(ctx.app, ctx);
      await ctx.app.sessionService.setLeaderboardHidden(ctx.sessionId, true);
      await ctx.app.sessionService.end(ctx.sessionId);

      const display = await ctx.app.sessionService.getDisplayOverview(ctx.sessionId);

      expect(display.leaderboardHidden).toBe(false);
      expect(display.leaderboard[0]).toMatchObject({ teamId: ctx.foxes.id, score: 145, rank: 1 });
    });
  });
});

describe('leaving a session', () => {
  it('removes the player so the member count and team list stay correct', async () => {
    const ctx = await setup();
    const teammate = await ctx.app.sessionService.joinSession({
      pin: ctx.pin,
      name: 'Peter',
      teamId: ctx.foxes.id,
    });
    const before = await ctx.app.playService.getTeamDashboard(ctx.sessionId, ctx.foxes.id);
    expect(before.members.map((member) => member.name)).toEqual(['Marek', 'Peter']);

    await ctx.app.sessionService.leave(ctx.sessionId, teammate.player.id);

    const after = await ctx.app.playService.getTeamDashboard(ctx.sessionId, ctx.foxes.id);
    expect(after.members.map((member) => member.name)).toEqual(['Marek']);
    const overview = await ctx.app.sessionService.getOverview(ctx.sessionId);
    expect(overview.teams.find((team) => team.id === ctx.foxes.id)?.memberCount).toBe(1);
  });

  it('is idempotent and publishes a session change for other devices', async () => {
    const ctx = await setup();
    ctx.app.events.events.length = 0;

    await ctx.app.sessionService.leave(ctx.sessionId, ctx.marek.id);
    await ctx.app.sessionService.leave(ctx.sessionId, ctx.marek.id);

    expect(ctx.app.events.events.filter((event) => event.type === 'session.changed')).toHaveLength(
      2,
    );
    expect(
      (await ctx.app.sessionService.getHostView(ctx.sessionId)).players.map((p) => p.name),
    ).toEqual(['Jana']);
  });

  it('stops a removed player from answering for the team', async () => {
    const ctx = await setup();
    await ctx.app.playService.openGame(ctx.sessionId, ctx.foxes.id, 'quiz');
    await ctx.app.playService.openQuestion(ctx.sessionId, ctx.foxes.id, 'quiz', 'qz1');
    await ctx.app.sessionService.leave(ctx.sessionId, ctx.marek.id);

    await expect(
      ctx.app.playService.submitAnswer(ctx.sessionId, ctx.foxes.id, 'quiz', ctx.marek.id, 'qz1', {
        type: 'choice',
        index: 1,
      }),
    ).rejects.toMatchObject({ code: 'PLAYER_NOT_IN_TEAM' });
  });
});

describe('join QR code on the big screen', () => {
  it('is off by default and can be toggled by the host, also while the game runs', async () => {
    const ctx = await setup();

    expect((await ctx.app.sessionService.getDisplayOverview(ctx.sessionId)).joinQrVisible).toBe(
      false,
    );
    await ctx.app.sessionService.setJoinQrVisible(ctx.sessionId, true);

    const display = await ctx.app.sessionService.getDisplayOverview(ctx.sessionId);
    expect(display).toMatchObject({ joinQrVisible: true, status: 'RUNNING' });
    expect(display.joinUrl).toContain(display.pin);
  });

  it('can be chosen when the game is created and still lets late players join', async () => {
    const app = createTestApp();
    const session = await app.sessionService.createSession({
      durationMinutes: null,
      joinQrVisible: true,
    });
    await app.sessionService.joinSession({
      pin: session.pin,
      name: 'Anna',
      createTeam: { name: 'Orly' },
    });
    await app.sessionService.start(session.id);

    const late = await app.sessionService.joinSession({ pin: session.pin, name: 'Boris' });

    expect((await app.sessionService.getDisplayOverview(session.id)).joinQrVisible).toBe(true);
    expect(late.player.teamId).not.toBeNull();
  });

  it('adds closing statistics only once the game is finished', async () => {
    const ctx = await setup();
    await answerCorrectly(ctx.app, ctx);

    expect((await ctx.app.sessionService.getOverview(ctx.sessionId)).finale).toBeNull();

    await ctx.app.sessionService.end(ctx.sessionId);
    const finale = (await ctx.app.sessionService.getOverview(ctx.sessionId)).finale;

    expect(finale).toMatchObject({ answered: 1, accuracyPct: 100 });
  });
});
