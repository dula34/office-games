import { describe, expect, it } from 'vitest';
import { gameSchema } from './contentSchema.js';

function pack(question: Record<string, unknown>) {
  return {
    id: 'g',
    type: 'sort-it',
    title: 'G',
    questions: [{ id: 'q1', prompt: 'P', explanation: '', timeLimitSec: 30, ...question }],
  };
}

describe('puzzle questions', () => {
  it('scrambles the items of an ordering and remembers how to restore them', () => {
    const items = ['first', 'second', 'third', 'fourth'];
    const parsed = gameSchema.parse(pack({ answerType: 'order', items }));
    const question = parsed.questions[0];

    if (question?.answerType !== 'order') throw new Error('expected an ordering');
    expect(question.options).not.toEqual(items);
    expect([...question.options].sort()).toEqual([...items].sort());
    expect(question.correctOrder.map((index) => question.options[index])).toEqual(items);
  });

  it('shows every team the same scrambled puzzle', () => {
    const items = ['a', 'b', 'c', 'd'];

    expect(gameSchema.parse(pack({ answerType: 'order', items }))).toEqual(
      gameSchema.parse(pack({ answerType: 'order', items })),
    );
  });

  it('scrambles the right column of a matching question', () => {
    const pairs = [
      { left: 'Slovakia', right: 'Bratislava' },
      { left: 'Austria', right: 'Vienna' },
      { left: 'Poland', right: 'Warsaw' },
    ];
    const parsed = gameSchema.parse(pack({ answerType: 'pairs', pairs }));
    const question = parsed.questions[0];

    if (question?.answerType !== 'pairs') throw new Error('expected a matching question');
    expect(question.left).toEqual(['Slovakia', 'Austria', 'Poland']);
    expect(question.right).not.toEqual(['Bratislava', 'Vienna', 'Warsaw']);
    expect(question.correctMatches.map((index) => question.right[index])).toEqual([
      'Bratislava',
      'Vienna',
      'Warsaw',
    ]);
  });

  it.each([
    ['too few items', { answerType: 'order', items: ['a', 'b'] }],
    ['duplicate items', { answerType: 'order', items: ['a', 'b', 'a'] }],
    [
      'a shared right-hand item',
      {
        answerType: 'pairs',
        pairs: [
          { left: 'a', right: 'x' },
          { left: 'b', right: 'x' },
          { left: 'c', right: 'y' },
        ],
      },
    ],
    ['a missing buggy line', { answerType: 'line', lines: ['a', 'b', 'c'], correctLine: 3 }],
  ])('rejects %s', (_label, question) => {
    expect(gameSchema.safeParse(pack(question)).success).toBe(false);
  });

  it('accepts a choice question with hints and rejects a single hint', () => {
    const choice = { answerType: 'choice', options: ['A', 'B'], correctIndex: 0 };

    expect(gameSchema.safeParse(pack({ ...choice, hints: ['one', 'two'] })).success).toBe(true);
    expect(gameSchema.safeParse(pack({ ...choice, hints: ['one'] })).success).toBe(false);
  });
});
