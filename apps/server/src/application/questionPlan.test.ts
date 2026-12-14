import { describe, expect, it } from 'vitest';
import { MINUTE, createTestApp, guessGame, quizGame } from '../testing/testKit.js';
import type { Game } from '../domain/question.js';

const bigGame: Game = {
  id: 'big',
  type: 'general-knowledge',
  title: 'Big',
  questions: Array.from({ length: 10 }, (_, i) => ({
    id: `b${i + 1}`,
    answerType: 'boolean' as const,
    prompt: `Statement ${i + 1}`,
    correct: true,
    explanation: '',
    timeLimitSec: 20,
  })),
};

async function setup(
  options: Parameters<ReturnType<typeof createTestApp>['sessionService']['createSession']>[0],
) {
  const app = createTestApp([bigGame, quizGame, guessGame]);
  const session = await app.sessionService.createSession(options);
  const join = (name: string, createTeam = true) =>
    app.sessionService.joinSession({
      pin: session.pin,
      name,
      ...(createTeam && { createTeam: { name } }),
    });
  return { app, session, join };
}

describe('question limits', () => {
  it('rejects limits above the available questions', async () => {
    const app = createTestApp([bigGame]);

    await expect(
      app.sessionService.createSession({ durationMinutes: 60, questionLimit: 11 }),
    ).rejects.toMatchObject({
      code: 'INVALID_ARGUMENT',
    });
    await expect(
      app.sessionService.createSession({ durationMinutes: 60, gameLimits: { big: 11 } }),
    ).rejects.toMatchObject({ code: 'INVALID_ARGUMENT' });
  });

  it('shows the host what each game will use', async () => {
    const { app, session, join } = await setup({
      durationMinutes: 60,
      questionLimit: 4,
      gameLimits: { quiz: 1 },
    });
    await join('A');

    const host = await app.sessionService.getHostView(session.id);

    expect(host.questionPlan).toEqual([
      { gameId: 'big', title: 'Big', available: 10, selected: 4 },
      { gameId: 'quiz', title: 'Quiz', available: 2, selected: 1 },
      { gameId: 'guess', title: 'Estimation', available: 1, selected: 1 },
    ]);
  });

  it('gives every team the same questions in a different order, and the totals match the limit', async () => {
    const { app, session, join } = await setup({ durationMinutes: 60, questionLimit: 6 });
    const a = await join('Anna');
    const b = await join('Boris');
    await app.sessionService.start(session.id);
    const teamA = a.player.teamId as string;
    const teamB = b.player.teamId as string;

    const order = async (teamId: string) => {
      const ids: string[] = [];
      let state = await app.playService.openGame(session.id, teamId, 'big');
      expect(state.total).toBe(6);
      while (state.question) {
        ids.push(state.question.id);
        const player = (await app.sessionService.getHostView(session.id)).players.find(
          (p) => p.teamId === teamId,
        )!;
        await app.playService.openQuestion(session.id, teamId, 'big', state.question.id);
        await app.playService.submitAnswer(
          session.id,
          teamId,
          'big',
          player.id,
          state.question.id,
          {
            type: 'boolean',
            value: true,
          },
        );
        state = await app.playService.getGameState(session.id, teamId, 'big');
        app.clock.advance(1000);
      }
      return ids;
    };

    const first = await order(teamA);
    const second = await order(teamB);

    expect(first).toHaveLength(6);
    expect([...first].sort()).toEqual([...second].sort());
    expect(first).not.toEqual(second);
    const dashboard = await app.playService.getTeamDashboard(session.id, teamA);
    expect(dashboard.games.find((g) => g.gameId === 'big')).toMatchObject({
      total: 6,
      answered: 6,
      status: 'COMPLETED',
    });
    expect(dashboard.games.find((g) => g.gameId === 'quiz')?.total).toBe(2);
  });

  it('shows the question a team will get before it starts, and that is the one that opens', async () => {
    const { app, session, join } = await setup({ durationMinutes: 60 });
    const { player } = await join('Anna');
    await app.sessionService.start(session.id);
    const teamId = player.teamId as string;

    const preview = await app.playService.getGameState(session.id, teamId, 'big');
    const opened = await app.playService.openQuestion(
      session.id,
      teamId,
      'big',
      preview.question!.id,
    );

    expect(opened.question).toMatchObject({ id: preview.question!.id, opened: true });
  });
});

describe('game without a time limit', () => {
  it('has no countdown, never expires and counts elapsed time', async () => {
    const { app, session, join } = await setup({ durationMinutes: null });
    await join('Anna');
    await app.sessionService.start(session.id);

    app.clock.advance(500 * MINUTE);
    const overview = await app.sessionService.getOverview(session.id);

    expect(overview).toMatchObject({ status: 'RUNNING', durationMs: null, remainingMs: null });
    expect(overview.elapsedMs).toBe(500 * MINUTE);
  });

  it('can be paused and ended by the host, but not extended', async () => {
    const { app, session, join } = await setup({ durationMinutes: null });
    await join('Anna');
    await app.sessionService.start(session.id);
    app.clock.advance(10 * MINUTE);

    await expect(app.sessionService.extend(session.id, 5)).rejects.toMatchObject({
      code: 'INVALID_ARGUMENT',
    });
    await app.sessionService.pause(session.id);
    app.clock.advance(60 * MINUTE);
    expect((await app.sessionService.getOverview(session.id)).elapsedMs).toBe(10 * MINUTE);
    await app.sessionService.resume(session.id);
    expect((await app.sessionService.end(session.id)).status).toBe('FINISHED');
  });
});

describe('unlimited team size', () => {
  it('lets a team grow without a limit', async () => {
    const { app, session, join } = await setup({ durationMinutes: 60, maxTeamSize: null });
    const first = await join('P0');
    for (let i = 1; i <= 12; i++) {
      await app.sessionService.joinSession({
        pin: session.pin,
        name: `P${i}`,
        teamId: first.player.teamId as string,
      });
    }

    const host = await app.sessionService.getHostView(session.id);
    expect(host.teams[0]?.memberCount).toBe(13);
    expect(host.maxTeamSize).toBeNull();
  });

  it('is not allowed together with automatic teams', async () => {
    const app = createTestApp();

    await expect(
      app.sessionService.createSession({
        durationMinutes: 60,
        maxTeamSize: null,
        teamSelection: 'AUTO',
      }),
    ).rejects.toMatchObject({ code: 'INVALID_ARGUMENT' });
  });
});

describe('topics', () => {
  const topical = (id: string, category: 'film' | 'sport' | 'facts', count: number): Game => ({
    id,
    type: 'general-knowledge',
    title: id,
    questions: Array.from({ length: count }, (_, i) => ({
      id: `${id}${i + 1}`,
      answerType: 'boolean' as const,
      prompt: `${id} ${i + 1}`,
      category,
      correct: true,
      explanation: '',
      timeLimitSec: 20,
    })),
  });

  async function topicApp(
    options: Parameters<ReturnType<typeof createTestApp>['sessionService']['createSession']>[0],
  ) {
    const app = createTestApp([
      topical('movies', 'film', 6),
      topical('mixed', 'sport', 4),
      topical('stuff', 'facts', 5),
    ]);
    const session = await app.sessionService.createSession(options);
    const { player } = await app.sessionService.joinSession({
      pin: session.pin,
      name: 'Anna',
      createTeam: { name: 'Orly' },
    });
    return { app, session, player };
  }

  it('draws only from the chosen topics and leaves out games without any', async () => {
    const { app, session, player } = await topicApp({
      durationMinutes: null,
      categories: ['film', 'facts'],
    });
    await app.sessionService.start(session.id);

    const dashboard = await app.playService.getTeamDashboard(session.id, player.teamId as string);
    const host = await app.sessionService.getHostView(session.id);

    expect(dashboard.games.map((g) => [g.gameId, g.total])).toEqual([
      ['movies', 6],
      ['stuff', 5],
    ]);
    expect(host.gameCount).toBe(2);
    expect(host.questionPlan.find((g) => g.gameId === 'mixed')).toMatchObject({
      available: 0,
      selected: 0,
    });
    await expect(
      app.playService.openGame(session.id, player.teamId as string, 'mixed'),
    ).rejects.toMatchObject({
      code: 'GAME_NOT_FOUND',
    });
  });

  it('checks limits against the questions the chosen topics leave', async () => {
    const app = createTestApp([topical('movies', 'film', 6), topical('mixed', 'sport', 4)]);

    await expect(
      app.sessionService.createSession({
        durationMinutes: null,
        categories: ['sport'],
        questionLimit: 5,
      }),
    ).rejects.toMatchObject({ code: 'INVALID_ARGUMENT' });
    await expect(
      app.sessionService.createSession({
        durationMinutes: null,
        categories: ['sport'],
        questionLimit: 4,
      }),
    ).resolves.toBeDefined();
  });

  it('rejects an empty or unusable topic selection', async () => {
    const app = createTestApp([topical('movies', 'film', 6)]);

    await expect(
      app.sessionService.createSession({ durationMinutes: null, categories: [] }),
    ).rejects.toMatchObject({
      code: 'INVALID_ARGUMENT',
    });
    await expect(
      app.sessionService.createSession({ durationMinutes: null, categories: ['sport'] }),
    ).rejects.toMatchObject({
      code: 'INVALID_ARGUMENT',
    });
  });

  it('reports question counts per topic to the host and tags questions with their topic', async () => {
    const { app, session, player } = await topicApp({ durationMinutes: null });
    await app.sessionService.start(session.id);

    const info = await app.sessionService.getGamesInfo();
    const initial = await app.playService.openGame(session.id, player.teamId as string, 'movies');
    const state = await app.playService.openQuestion(
      session.id,
      player.teamId as string,
      'movies',
      initial.question!.id,
    );

    expect(info.find((g) => g.id === 'movies')?.categoryCounts).toEqual({ film: 6 });
    expect(state.question?.category).toBe('film');
  });
});

describe('choosing the games', () => {
  const pack = (id: string, count: number): Game => ({
    id,
    type: 'general-knowledge',
    title: id,
    questions: Array.from({ length: count }, (_, i) => ({
      id: `${id}${i + 1}`,
      answerType: 'boolean' as const,
      prompt: `${id} ${i + 1}`,
      correct: true,
      explanation: '',
      timeLimitSec: 20,
    })),
  });

  async function gameApp(gameIds?: string[], questionLimit?: number) {
    const app = createTestApp([pack('movies', 6), pack('sport', 4), pack('facts', 5)]);
    const session = await app.sessionService.createSession({
      durationMinutes: null,
      ...(gameIds && { gameIds }),
      ...(questionLimit && { questionLimit }),
    });
    const { player } = await app.sessionService.joinSession({
      pin: session.pin,
      name: 'Anna',
      createTeam: { name: 'Orly' },
    });
    return { app, session, player };
  }

  it('plays only the chosen games', async () => {
    const { app, session, player } = await gameApp(['movies', 'facts']);
    await app.sessionService.start(session.id);

    const dashboard = await app.playService.getTeamDashboard(session.id, player.teamId as string);
    const host = await app.sessionService.getHostView(session.id);

    expect(dashboard.games.map((g) => g.gameId)).toEqual(['movies', 'facts']);
    expect(host.gameCount).toBe(2);
    expect(host.questionPlan.find((g) => g.gameId === 'sport')).toMatchObject({
      available: 0,
      selected: 0,
    });
    await expect(
      app.playService.openGame(session.id, player.teamId as string, 'sport'),
    ).rejects.toMatchObject({
      code: 'GAME_NOT_FOUND',
    });
  });

  it('shows the plan for the chosen games before the start', async () => {
    const { app, session } = await gameApp(['sport']);

    const host = await app.sessionService.getHostView(session.id);

    expect(host.questionPlan.map((g) => [g.gameId, g.selected])).toEqual([
      ['movies', 0],
      ['sport', 4],
      ['facts', 0],
    ]);
  });

  it('checks limits only against the chosen games', async () => {
    const app = createTestApp([pack('movies', 6), pack('sport', 4)]);

    await expect(
      app.sessionService.createSession({
        durationMinutes: null,
        gameIds: ['sport'],
        questionLimit: 5,
      }),
    ).rejects.toMatchObject({ code: 'INVALID_ARGUMENT' });
    await expect(
      app.sessionService.createSession({
        durationMinutes: null,
        gameIds: ['movies'],
        questionLimit: 5,
      }),
    ).resolves.toBeDefined();
  });

  it('rejects an empty or unknown selection', async () => {
    const app = createTestApp([pack('movies', 6)]);

    await expect(
      app.sessionService.createSession({ durationMinutes: null, gameIds: [] }),
    ).rejects.toMatchObject({
      code: 'INVALID_ARGUMENT',
    });
    await expect(
      app.sessionService.createSession({ durationMinutes: null, gameIds: ['nope'] }),
    ).rejects.toMatchObject({
      code: 'GAME_NOT_FOUND',
    });
  });
});
