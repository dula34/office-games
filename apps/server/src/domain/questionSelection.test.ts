import { describe, expect, it } from 'vitest';
import { FakeRandomizer } from '../testing/testKit.js';
import {
  effectiveQuestionCount,
  selectDecks,
  teamQuestionOrder,
  validateQuestionLimits,
} from './questionSelection.js';
import { createSession } from './session.js';

const refs = (prefix: string, count: number) => ids(prefix, count).map((id) => ({ id }));
const ids = (prefix: string, count: number) =>
  Array.from({ length: count }, (_, i) => `${prefix}${i + 1}`);

describe('effectiveQuestionCount', () => {
  const session = createSession({
    id: 's',
    pin: '1',
    durationMs: null,
    questionLimit: 20,
    gameLimits: { music: 5 },
  });

  it('prefers the per-game limit, then the global one, and never exceeds what exists', () => {
    expect(effectiveQuestionCount(session, 'music', 30)).toBe(5);
    expect(effectiveQuestionCount(session, 'logos', 30)).toBe(20);
    expect(effectiveQuestionCount(session, 'small', 12)).toBe(12);
    expect(
      effectiveQuestionCount(createSession({ id: 's', pin: '1', durationMs: null }), 'g', 30),
    ).toBe(30);
  });
});

describe('validateQuestionLimits', () => {
  const games = [
    { id: 'a', title: 'Alpha', count: 30 },
    { id: 'b', title: 'Beta', count: 12 },
  ];

  it('accepts limits up to the available questions', () => {
    expect(() =>
      validateQuestionLimits({ questionLimit: 30, gameLimits: { b: 12 } }, games),
    ).not.toThrow();
    expect(() =>
      validateQuestionLimits({ questionLimit: null, gameLimits: {} }, games),
    ).not.toThrow();
  });

  it.each([
    [{ questionLimit: 31, gameLimits: {} }],
    [{ questionLimit: 0, gameLimits: {} }],
    [{ questionLimit: null, gameLimits: { b: 13 } }],
    [{ questionLimit: null, gameLimits: { a: 2.5 } }],
  ])('rejects %j', (limits) => {
    expect(() => validateQuestionLimits(limits, games)).toThrow(/enter a number/);
  });

  it('rejects an unknown game', () => {
    expect(() =>
      validateQuestionLimits({ questionLimit: null, gameLimits: { nope: 1 } }, games),
    ).toThrow(expect.objectContaining({ code: 'GAME_NOT_FOUND' }));
  });
});

describe('selectDecks', () => {
  it('picks the configured number of questions per game', () => {
    const session = createSession({
      id: 's',
      pin: '1',
      durationMs: null,
      questionLimit: 3,
      gameLimits: { b: 2 },
    });
    const decked = selectDecks(
      session,
      [
        { id: 'a', questions: refs('a', 10) },
        { id: 'b', questions: refs('b', 10) },
        { id: 'c', questions: refs('c', 2) },
      ],
      new FakeRandomizer(),
    );

    expect(decked.decks).toEqual({ a: ['a1', 'a2', 'a3'], b: ['b1', 'b2'], c: ['c1', 'c2'] });
  });

  it('keeps the chosen questions in their original relative order', () => {
    const reversing = {
      shuffle: <T>(items: readonly T[]) => [...items].reverse(),
      teamName: () => 'x',
    };
    const session = createSession({ id: 's', pin: '1', durationMs: null, questionLimit: 3 });

    const decked = selectDecks(session, [{ id: 'a', questions: refs('a', 6) }], reversing);

    expect(decked.decks?.a).toEqual(['a4', 'a5', 'a6']);
  });
});

describe('teamQuestionOrder', () => {
  const deck = ids('q', 20);

  it('is a stable permutation of the deck', () => {
    const order = teamQuestionOrder(deck, 'session:team1:game');

    expect(order).toEqual(teamQuestionOrder(deck, 'session:team1:game'));
    expect([...order].sort()).toEqual([...deck].sort());
  });

  it('gives different teams different orders of the same questions', () => {
    const first = teamQuestionOrder(deck, 'session:team1:game');
    const second = teamQuestionOrder(deck, 'session:team2:game');

    expect(first).not.toEqual(second);
    expect([...first].sort()).toEqual([...second].sort());
    expect(first).not.toEqual(deck);
  });
});
