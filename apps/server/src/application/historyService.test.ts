import { describe, expect, it } from 'vitest';
import type { AnswerRecord, GameProgress } from '../domain/gameProgress.js';
import { createTestApp, startedSession } from '../testing/testKit.js';

function record(
  questionId: string,
  isCorrect: boolean,
  submittedBy: string | null,
  atMs: number,
  extra: Partial<AnswerRecord> = {},
): AnswerRecord {
  return {
    questionId,
    outcome: submittedBy === null ? 'EXPIRED' : 'ANSWERED',
    answer: null,
    isCorrect,
    basePoints: isCorrect ? 100 : 0,
    bonusPoints: 0,
    points: isCorrect ? 100 : 0,
    submittedBy,
    resolvedAtActiveMs: atMs,
    ...extra,
  };
}

function progress(teamId: string, records: AnswerRecord[]): GameProgress {
  return {
    teamId,
    gameId: 'quiz',
    questionIds: ['qz1', 'qz2'],
    openedAtActiveMs: null,
    extraHints: 0,
    records,
  };
}

async function playedGame() {
  const app = createTestApp();
  const ctx = await startedSession(app);
  // Foxes answer both questions correctly (one with a speed bonus); Wolves get one wrong, one missed.
  await app.sessions.saveProgress(
    ctx.sessionId,
    progress(ctx.foxes.id, [
      record('qz1', true, ctx.marek.id, 1000, { bonusPoints: 20, points: 120 }),
      record('qz2', true, ctx.marek.id, 2000),
    ]),
  );
  await app.sessions.saveProgress(
    ctx.sessionId,
    progress(ctx.wolves.id, [
      record('qz1', false, ctx.jana.id, 1500),
      record('qz2', false, null, 2500),
    ]),
  );
  await app.sessions.saveBonusRun(ctx.sessionId, {
    teamId: ctx.foxes.id,
    playerId: ctx.marek.id,
    score: 3,
    durationMs: 5000,
    playedAtActiveMs: 3000,
  });
  await app.sessionService.end(ctx.sessionId);
  return { app, ...ctx };
}

describe('HistoryService', () => {
  it('lists stored games with the winner and accuracy', async () => {
    const { app, sessionId } = await playedGame();

    const [item] = await app.historyService.list();

    expect(item).toMatchObject({
      sessionId,
      status: 'FINISHED',
      teamCount: 2,
      playerCount: 2,
      answered: 3,
      accuracyPct: 67,
      protected: false,
      winner: { teamName: 'Foxes', score: 235 },
    });
  });

  it('reports teams, players, questions and highlights', async () => {
    const { app, sessionId } = await playedGame();

    const report = await app.historyService.report(sessionId);

    expect(report.teams.map((team) => [team.name, team.rank, team.score])).toEqual([
      ['Foxes', 1, 235],
      ['Wolves', 2, 0],
    ]);
    expect(report.teams[0]).toMatchObject({ bonusPoints: 15, correct: 2, bestStreak: 2 });
    expect(report.teams[1]).toMatchObject({ wrong: 1, expired: 1, accuracyPct: 0 });
    expect(report.players[0]).toMatchObject({ name: 'Marek', correct: 2, speedBonus: 20 });
    expect(report.questions[0]).toMatchObject({ questionId: 'qz1', attempts: 2, correctPct: 50 });
    expect(report.bonus[0]).toMatchObject({ teamName: 'Foxes', totalScore: 3, bestScore: 3 });
    const kinds = report.highlights.map((highlight) => highlight.kind);
    expect(kinds).toEqual(
      expect.arrayContaining([
        'CLOSE_RACE',
        'PERFECT_GAME',
        'BIGGEST_SPEED_BONUS',
        'BEST_BONUS_RUN',
      ]),
    );
  });

  it('summarizes how every question fared over all stored games', async () => {
    const { app } = await playedGame();

    const insights = await app.historyService.questionInsights();

    expect(insights).toMatchObject({ sessions: 1, attempts: 4 });
    expect(insights.questions.map((question) => question.questionId).sort()).toEqual([
      'qz1',
      'qz2',
    ]);
  });

  it('keeps protected games out of the cleanup but not out of a manual delete', async () => {
    const { app, sessionId } = await playedGame();
    await app.historyService.setProtected(sessionId, true);

    expect(await app.sessions.deleteFinishedBefore(Number.MAX_SAFE_INTEGER)).toBe(0);
    expect((await app.historyService.list())[0]?.protected).toBe(true);

    await app.historyService.remove(sessionId);
    expect(await app.historyService.list()).toEqual([]);
  });

  it('does not delete a running game', async () => {
    const app = createTestApp();
    const { sessionId } = await startedSession(app);

    await expect(app.historyService.remove(sessionId)).rejects.toMatchObject({
      code: 'INVALID_SESSION_STATE',
    });
  });

  it('fails for an unknown game', async () => {
    const app = createTestApp();

    await expect(app.historyService.report('nope')).rejects.toMatchObject({
      code: 'SESSION_NOT_FOUND',
    });
  });
});
