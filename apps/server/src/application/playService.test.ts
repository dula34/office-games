import { describe, expect, it } from 'vitest';
import { MINUTE, createTestApp, startedSession } from '../testing/testKit.js';

const SECOND = 1000;

async function setup() {
  const app = createTestApp();
  const ctx = await startedSession(app);
  return { app, ...ctx };
}

describe('PlayService', () => {
  it('shows every game as NOT_STARTED on a fresh dashboard', async () => {
    const { app, sessionId, foxes } = await setup();

    const dashboard = await app.playService.getTeamDashboard(sessionId, foxes.id);

    expect(dashboard.score).toBe(0);
    expect(dashboard.games.map((g) => [g.gameId, g.status])).toEqual([
      ['quiz', 'NOT_STARTED'],
      ['guess', 'NOT_STARTED'],
    ]);
  });

  it('does not leak the question content or correct answer before the question is opened', async () => {
    const { app, sessionId, foxes } = await setup();

    const state = await app.playService.openGame(sessionId, foxes.id, 'quiz');

    expect(JSON.stringify(state)).not.toContain('correctIndex');
    expect(state.question).toMatchObject({
      id: 'qz1',
      prompt: '',
      opened: false,
      remainingMs: null,
    });
    expect(state.question?.options).toBeUndefined();
    expect(state.lastResult).toBeNull();
  });

  it('plays a question: open, answer, reveal with speed bonus', async () => {
    const { app, sessionId, foxes, marek } = await setup();
    await app.playService.openGame(sessionId, foxes.id, 'quiz');
    const opened = await app.playService.openQuestion(sessionId, foxes.id, 'quiz', 'qz1');
    const rightIndex = opened.question?.options?.indexOf('Bratislava') ?? -1;

    app.clock.advance(6 * SECOND);
    const reveal = await app.playService.submitAnswer(
      sessionId,
      foxes.id,
      'quiz',
      marek.id,
      'qz1',
      {
        type: 'choice',
        index: rightIndex,
      },
    );

    expect(reveal).toMatchObject({
      isCorrect: true,
      basePoints: 100,
      bonusPoints: 40,
      points: 140,
      correctAnswer: { type: 'choice', index: rightIndex },
      explanation: 'Bratislava is the capital.',
      submittedBy: marek.id,
    });
    const dashboard = await app.playService.getTeamDashboard(sessionId, foxes.id);
    expect(dashboard.score).toBe(140);
    expect(dashboard.rank).toBe(1);
  });

  it('lets only the first submission of a team count', async () => {
    const { app, sessionId, foxes, marek, wolves } = await setup();
    const teammate = await app.sessionService.joinSession({
      pin: (await app.sessionService.getOverview(sessionId)).pin,
      name: 'Peter',
      teamId: foxes.id,
    });
    await app.playService.openGame(sessionId, foxes.id, 'quiz');
    await app.playService.openQuestion(sessionId, foxes.id, 'quiz', 'qz1');
    const answer = { type: 'choice', index: 1 } as const;

    await app.playService.submitAnswer(sessionId, foxes.id, 'quiz', marek.id, 'qz1', answer);

    await expect(
      app.playService.submitAnswer(sessionId, foxes.id, 'quiz', teammate.player.id, 'qz1', answer),
    ).rejects.toMatchObject({ code: 'QUESTION_MISMATCH' });
    await expect(
      app.playService.submitAnswer(sessionId, foxes.id, 'quiz', marek.id, 'qz1', answer),
    ).rejects.toMatchObject({ code: 'QUESTION_MISMATCH' });
    expect(wolves.id).not.toBe(foxes.id);
  });

  it('reports the streak of correct answers in the game state', async () => {
    const { app, sessionId, foxes, marek } = await setup();
    await app.playService.openGame(sessionId, foxes.id, 'quiz');
    const opened = await app.playService.openQuestion(sessionId, foxes.id, 'quiz', 'qz1');
    const rightIndex = opened.question?.options?.indexOf('Bratislava') ?? -1;

    await app.playService.submitAnswer(sessionId, foxes.id, 'quiz', marek.id, 'qz1', {
      type: 'choice',
      index: rightIndex,
    });
    const state = await app.playService.openGame(sessionId, foxes.id, 'quiz');

    expect(state.streak).toBe(1);
  });

  it('rejects answers from players of another team', async () => {
    const { app, sessionId, foxes, jana } = await setup();
    await app.playService.openGame(sessionId, foxes.id, 'quiz');
    await app.playService.openQuestion(sessionId, foxes.id, 'quiz', 'qz1');

    await expect(
      app.playService.submitAnswer(sessionId, foxes.id, 'quiz', jana.id, 'qz1', {
        type: 'choice',
        index: 1,
      }),
    ).rejects.toMatchObject({ code: 'PLAYER_NOT_IN_TEAM' });
  });

  it('expires an unanswered question with 0 points once its time is up', async () => {
    const { app, sessionId, foxes } = await setup();
    await app.playService.openGame(sessionId, foxes.id, 'quiz');
    await app.playService.openQuestion(sessionId, foxes.id, 'quiz', 'qz1');

    app.clock.advance(31 * SECOND);
    const state = await app.playService.getGameState(sessionId, foxes.id, 'quiz');

    expect(state.lastResult).toMatchObject({ outcome: 'EXPIRED', points: 0, questionId: 'qz1' });
    expect(state.question).toMatchObject({ id: 'qz2', opened: false });
    expect(state.status).toBe('IN_PROGRESS');
  });

  it('keeps the question timer while the team is away and resumes the same question', async () => {
    const { app, sessionId, foxes } = await setup();
    await app.playService.openGame(sessionId, foxes.id, 'quiz');
    await app.playService.openQuestion(sessionId, foxes.id, 'quiz', 'qz1');

    app.clock.advance(10 * SECOND);
    await app.playService.openGame(sessionId, foxes.id, 'guess');
    app.clock.advance(5 * SECOND);
    const state = await app.playService.getGameState(sessionId, foxes.id, 'quiz');

    expect(state.question).toMatchObject({ id: 'qz1', opened: true, remainingMs: 15 * SECOND });
  });

  it('freezes question timers while the session is paused', async () => {
    const { app, sessionId, foxes } = await setup();
    await app.playService.openGame(sessionId, foxes.id, 'quiz');
    await app.playService.openQuestion(sessionId, foxes.id, 'quiz', 'qz1');

    app.clock.advance(10 * SECOND);
    await app.sessionService.pause(sessionId);
    app.clock.advance(10 * MINUTE);
    const paused = await app.playService.getGameState(sessionId, foxes.id, 'quiz');
    expect(paused.question?.remainingMs).toBe(20 * SECOND);

    await expect(
      app.playService.openQuestion(sessionId, foxes.id, 'quiz', 'qz1'),
    ).rejects.toMatchObject({ code: 'SESSION_NOT_ACCEPTING_ANSWERS' });
  });

  it('does not advance when the client asks to open an outdated question', async () => {
    const { app, sessionId, foxes } = await setup();
    await app.playService.openGame(sessionId, foxes.id, 'quiz');
    await app.playService.openQuestion(sessionId, foxes.id, 'quiz', 'qz1');
    app.clock.advance(40 * SECOND);

    await expect(
      app.playService.openQuestion(sessionId, foxes.id, 'quiz', 'qz1'),
    ).rejects.toMatchObject({ code: 'QUESTION_MISMATCH' });
  });

  it('completes a game and scores estimation questions by closeness', async () => {
    const { app, sessionId, foxes, marek } = await setup();
    await app.playService.openGame(sessionId, foxes.id, 'guess');
    await app.playService.openQuestion(sessionId, foxes.id, 'guess', 'gs1');

    app.clock.advance(4 * SECOND);
    const reveal = await app.playService.submitAnswer(
      sessionId,
      foxes.id,
      'guess',
      marek.id,
      'gs1',
      {
        type: 'number',
        value: 200,
      },
    );
    const state = await app.playService.getGameState(sessionId, foxes.id, 'guess');

    expect(reveal.basePoints).toBe(100);
    expect(state).toMatchObject({ status: 'COMPLETED', answered: 1, total: 1, question: null });
  });

  it('closes open questions with 0 points when the session ends', async () => {
    const { app, sessionId, foxes, marek } = await setup();
    await app.playService.openGame(sessionId, foxes.id, 'quiz');
    await app.playService.openQuestion(sessionId, foxes.id, 'quiz', 'qz1');

    app.clock.advance(5 * SECOND);
    await app.sessionService.end(sessionId);
    const state = await app.playService.getGameState(sessionId, foxes.id, 'quiz');

    expect(state.lastResult).toMatchObject({ outcome: 'EXPIRED', points: 0 });
    await expect(
      app.playService.submitAnswer(sessionId, foxes.id, 'quiz', marek.id, 'qz1', {
        type: 'choice',
        index: 1,
      }),
    ).rejects.toMatchObject({ code: 'SESSION_NOT_ACCEPTING_ANSWERS' });
  });

  it('ranks teams on the leaderboard', async () => {
    const { app, sessionId, foxes, wolves, marek, jana } = await setup();
    for (const [team, player, pickCorrect] of [
      [foxes, marek, false],
      [wolves, jana, true],
    ] as const) {
      await app.playService.openGame(sessionId, team.id, 'quiz');
      const opened = await app.playService.openQuestion(sessionId, team.id, 'quiz', 'qz1');
      const right = opened.question?.options?.indexOf('Bratislava') ?? 0;
      const index = pickCorrect ? right : 1 - right;
      await app.playService.submitAnswer(sessionId, team.id, 'quiz', player.id, 'qz1', {
        type: 'choice',
        index,
      });
    }

    const leaderboard = await app.sessionService.getLeaderboard(sessionId);

    expect(leaderboard.map((t) => [t.teamId, t.rank])).toEqual([
      [wolves.id, 1],
      [foxes.id, 2],
    ]);
    expect(leaderboard[0]?.score).toBe(150);
  });

  it('scores from the question timer only, never from how much session time is left', async () => {
    const { app, sessionId, foxes, wolves, marek, jana } = await setup();

    // Foxes answer 3 seconds into a question right at the start of the session.
    await app.playService.openGame(sessionId, foxes.id, 'quiz');
    const opened = await app.playService.openQuestion(sessionId, foxes.id, 'quiz', 'qz1');
    const answer = {
      type: 'choice',
      index: opened.question?.options?.indexOf('Bratislava') ?? 0,
    } as const;
    app.clock.advance(3 * SECOND);
    const early = await app.playService.submitAnswer(
      sessionId,
      foxes.id,
      'quiz',
      marek.id,
      'qz1',
      answer,
    );

    // Wolves do the same 3 seconds after opening, but 40 minutes into the session.
    app.clock.advance(40 * MINUTE);
    await app.playService.openGame(sessionId, wolves.id, 'quiz');
    await app.playService.openQuestion(sessionId, wolves.id, 'quiz', 'qz1');
    app.clock.advance(3 * SECOND);
    const late = await app.playService.submitAnswer(
      sessionId,
      wolves.id,
      'quiz',
      jana.id,
      'qz1',
      answer,
    );

    expect(late.points).toBe(early.points);
    expect(late.bonusPoints).toBe(early.bonusPoints);
  });
});
