import { describe, expect, it } from 'vitest';
import type { GameProgress } from '../domain/gameProgress.js';
import type { Session } from '../domain/session.js';
import { teamStats, totalQuestions } from './teamStats.js';

const session = {
  decks: { quiz: ['q1', 'q2', 'q3', 'q4'], film: ['q5', 'q6'] },
  players: [
    { id: 'p1', name: 'Marek', teamId: 't1' },
    { id: 'p2', name: 'Jana', teamId: 't1' },
    { id: 'p3', name: 'Ivo', teamId: 't2' },
  ],
} as unknown as Session;

function record(
  overrides: Partial<GameProgress['records'][number]>,
): GameProgress['records'][number] {
  return {
    questionId: 'q',
    outcome: 'ANSWERED',
    answer: null,
    isCorrect: true,
    basePoints: 100,
    bonusPoints: 0,
    points: 100,
    submittedBy: 'p1',
    resolvedAtActiveMs: 1,
    ...overrides,
  };
}

const progress = [
  {
    teamId: 't1',
    gameId: 'quiz',
    records: [
      record({ submittedBy: 'p1' }),
      record({ submittedBy: 'p1', isCorrect: false, points: 0 }),
      record({ submittedBy: 'p2' }),
      record({ outcome: 'EXPIRED', isCorrect: false, points: 0, submittedBy: null }),
    ],
  },
  { teamId: 't2', gameId: 'quiz', records: [record({ submittedBy: 'p3' })] },
] as unknown as GameProgress[];

describe('teamStats', () => {
  it('counts the questions of every game in the decks', () => {
    expect(totalQuestions(session)).toBe(6);
    expect(totalQuestions({ decks: null } as unknown as Session)).toBe(0);
  });

  it('splits answers into correct, wrong and expired and rates the progress', () => {
    const stats = teamStats(session, 't1', progress);

    expect(stats).toMatchObject({
      answered: 3,
      correct: 2,
      wrong: 1,
      expired: 1,
      totalQuestions: 6,
      progressPct: 67,
    });
  });

  it('credits each member only with the answers they submitted', () => {
    const { members } = teamStats(session, 't1', progress);

    expect(members).toEqual([
      { id: 'p1', name: 'Marek', answered: 2, correct: 1, wrong: 1, points: 100 },
      { id: 'p2', name: 'Jana', answered: 1, correct: 1, wrong: 0, points: 100 },
    ]);
  });
});
