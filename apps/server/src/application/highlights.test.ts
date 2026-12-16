import { describe, expect, it } from 'vitest';
import type { GameProgress } from '../domain/gameProgress.js';
import type { Game } from '../domain/question.js';
import type { Session } from '../domain/session.js';
import { computeAwards, computeHighlights } from './highlights.js';

const session = {
  teams: [
    { id: 't1', name: 'Sovy', avatar: 'owl' },
    { id: 't2', name: 'Lišky', avatar: 'fox' },
  ],
  players: [
    { id: 'p1', name: 'Marek', teamId: 't1' },
    { id: 'p2', name: 'Jana', teamId: 't1' },
    { id: 'p3', name: 'Ivo', teamId: 't2' },
  ],
} as unknown as Session;

const games = [{ id: 'quiz', title: 'Kvíz' }] as unknown as Game[];

function record(
  at: number,
  by: string,
  overrides: Partial<GameProgress['records'][number]> = {},
): GameProgress['records'][number] {
  return {
    questionId: `q${at}`,
    outcome: 'ANSWERED',
    answer: null,
    isCorrect: true,
    basePoints: 100,
    bonusPoints: 0,
    points: 100,
    submittedBy: by,
    resolvedAtActiveMs: at,
    ...overrides,
  };
}

function progress(
  teamId: string,
  records: GameProgress['records'],
  total = records.length + 1,
): GameProgress {
  return {
    teamId,
    gameId: 'quiz',
    questionIds: Array.from({ length: total }, (_, i) => `q${i}`),
    openedAtActiveMs: null,
    extraHints: 0,
    records,
  };
}

describe('computeHighlights', () => {
  it('reports a streak milestone with the team and its length', () => {
    const entries = [progress('t1', [record(1, 'p1'), record(2, 'p2'), record(3, 'p1')])];
    const streaks = computeHighlights(session, entries, games, []).filter(
      (h) => h.kind === 'STREAK',
    );
    expect(streaks).toEqual([
      expect.objectContaining({ teamName: 'Sovy', teamAvatar: 'owl', value: 3, atActiveMs: 3 }),
    ]);
  });

  it('breaks a streak on a wrong answer', () => {
    const entries = [
      progress('t1', [
        record(1, 'p1'),
        record(2, 'p1', { isCorrect: false, points: 0 }),
        record(3, 'p1'),
      ]),
    ];
    expect(computeHighlights(session, entries, games, []).some((h) => h.kind === 'STREAK')).toBe(
      false,
    );
  });

  it('reports a lead change when another team passes the leader', () => {
    const entries = [
      progress('t1', [record(1, 'p1', { points: 100 })]),
      progress('t2', [record(2, 'p3', { points: 60 }), record(3, 'p3', { points: 60 })]),
    ];
    const change = computeHighlights(session, entries, games, []).find(
      (h) => h.kind === 'LEAD_CHANGE',
    );
    expect(change).toMatchObject({ teamName: 'Lišky', otherTeamName: 'Sovy', atActiveMs: 3 });
  });

  it('does not report the first leader as a change', () => {
    const entries = [progress('t1', [record(1, 'p1')])];
    expect(
      computeHighlights(session, entries, games, []).some((h) => h.kind === 'LEAD_CHANGE'),
    ).toBe(false);
  });

  it('tells a perfect game from a completed one and lists newest first', () => {
    const perfect = progress('t1', [record(5, 'p1'), record(6, 'p1')], 2);
    const mixed = progress(
      't2',
      [record(7, 'p3'), record(8, 'p3', { isCorrect: false, points: 0 })],
      2,
    );
    const kinds = computeHighlights(session, [perfect, mixed], games, [])
      .filter((h) => h.kind === 'PERFECT_GAME' || h.kind === 'GAME_COMPLETED')
      .map((h) => h.kind);
    expect(kinds).toEqual(['GAME_COMPLETED', 'PERFECT_GAME']);
  });
});

describe('computeAwards', () => {
  const entries = [
    progress('t1', [
      record(1, 'p1', { bonusPoints: 40 }),
      record(2, 'p1', { bonusPoints: 10 }),
      record(3, 'p2', { isCorrect: false, points: 0 }),
      record(4, 'p1'),
    ]),
    progress('t2', [record(5, 'p3'), record(6, 'p3', { isCorrect: false, points: 0 })]),
  ];

  it('picks the player with most correct answers as MVP', () => {
    const mvp = computeAwards(session, entries).find((a) => a.kind === 'MVP');
    expect(mvp).toMatchObject({ playerName: 'Marek', teamName: 'Sovy', value: 3 });
  });

  it('awards the biggest speed bonus', () => {
    const lightning = computeAwards(session, entries).find((a) => a.kind === 'LIGHTNING');
    expect(lightning).toMatchObject({ playerName: 'Marek', value: 40 });
  });

  it('awards the best team streak without naming a player', () => {
    const streak = computeAwards(session, entries).find((a) => a.kind === 'STREAK');
    expect(streak).toMatchObject({ playerName: null, teamName: 'Sovy', value: 2 });
  });

  it('needs enough answers for the accuracy award', () => {
    expect(computeAwards(session, entries).find((a) => a.kind === 'ACCURACY')).toMatchObject({
      playerName: 'Marek',
      value: 100,
    });
    expect(computeAwards(session, [progress('t2', [record(1, 'p3')])])).not.toContainEqual(
      expect.objectContaining({ kind: 'ACCURACY' }),
    );
  });

  it('is empty before anyone has answered', () => {
    expect(computeAwards(session, [])).toEqual([]);
  });
});
