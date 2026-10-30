import { describe, expect, it } from 'vitest';
import { scrambledPositions, seededShuffle } from './seededShuffle.js';

describe('seededShuffle', () => {
  it('gives the same order for the same seed and keeps every item', () => {
    const items = ['a', 'b', 'c', 'd', 'e'];

    expect(seededShuffle(items, 'seed')).toEqual(seededShuffle(items, 'seed'));
    expect([...seededShuffle(items, 'seed')].sort()).toEqual(items);
  });

  it('does not change the input', () => {
    const items = ['a', 'b', 'c'];
    seededShuffle(items, 'x');

    expect(items).toEqual(['a', 'b', 'c']);
  });
});

describe('scrambledPositions', () => {
  it('never returns the original order, whatever the seed', () => {
    for (let seed = 0; seed < 200; seed++) {
      for (const size of [2, 3, 4, 5, 6]) {
        const positions = scrambledPositions(size, `q${seed}`);

        expect([...positions].sort()).toEqual(Array.from({ length: size }, (_, i) => i));
        expect(positions).not.toEqual(Array.from({ length: size }, (_, i) => i));
      }
    }
  });
});
