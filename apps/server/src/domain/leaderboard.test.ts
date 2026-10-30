import { describe, expect, it } from 'vitest';
import { rankTeams, type TeamStanding } from './leaderboard.js';

function standing(
  teamId: string,
  score: number,
  lastScoredAtActiveMs: number | null,
): TeamStanding {
  return { teamId, score, lastScoredAtActiveMs, completedGames: 0 };
}

describe('rankTeams', () => {
  it('orders by score descending', () => {
    const ranked = rankTeams([standing('a', 100, 1), standing('b', 300, 2), standing('c', 200, 3)]);

    expect(ranked.map((team) => [team.teamId, team.rank])).toEqual([
      ['b', 1],
      ['c', 2],
      ['a', 3],
    ]);
  });

  it('breaks ties by who reached the score earlier', () => {
    const ranked = rankTeams([standing('a', 200, 9_000), standing('b', 200, 4_000)]);

    expect(ranked.map((team) => team.teamId)).toEqual(['b', 'a']);
  });

  it('places teams without points last, in a stable order', () => {
    const ranked = rankTeams([
      standing('z', 0, null),
      standing('a', 0, null),
      standing('m', 10, 5),
    ]);

    expect(ranked.map((team) => team.teamId)).toEqual(['m', 'a', 'z']);
  });
});
