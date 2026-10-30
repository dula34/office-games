import { describe, expect, it } from 'vitest';
import { DomainError } from './errors.js';
import type {
  Answer,
  BooleanQuestion,
  ChoiceQuestion,
  LineQuestion,
  NumberQuestion,
  OrderQuestion,
  PairsQuestion,
} from './question.js';
import { estimationPoints, scoreAnswer, speedBonus } from './scoring.js';

const choice: ChoiceQuestion = {
  id: 'q1',
  answerType: 'choice',
  prompt: 'Capital of Slovakia?',
  options: ['Košice', 'Bratislava'],
  correctIndex: 1,
  explanation: '',
  timeLimitSec: 30,
};

const bool: BooleanQuestion = {
  id: 'q2',
  answerType: 'boolean',
  prompt: 'The sun is a star.',
  correct: true,
  explanation: '',
  timeLimitSec: 20,
};

const estimate: NumberQuestion = {
  id: 'q3',
  answerType: 'number',
  prompt: 'Height of Gerlach in meters?',
  correct: 2655,
  explanation: '',
  timeLimitSec: 40,
};

describe('speedBonus', () => {
  it('is linear in remaining time', () => {
    expect(speedBonus(30_000, 30)).toBe(50);
    expect(speedBonus(15_000, 30)).toBe(25);
    expect(speedBonus(0, 30)).toBe(0);
  });

  it('is clamped to the valid range', () => {
    expect(speedBonus(60_000, 30)).toBe(50);
    expect(speedBonus(-5_000, 30)).toBe(0);
  });
});

describe('scoreAnswer', () => {
  it('awards base points and speed bonus for a correct choice', () => {
    const result = scoreAnswer(choice, { type: 'choice', index: 1 }, 18_000);

    expect(result).toEqual({ isCorrect: true, basePoints: 100, bonusPoints: 30, points: 130 });
  });

  it('awards nothing for a wrong choice, even when fast', () => {
    const result = scoreAnswer(choice, { type: 'choice', index: 0 }, 30_000);

    expect(result).toEqual({ isCorrect: false, basePoints: 0, bonusPoints: 0, points: 0 });
  });

  it('scores boolean questions', () => {
    expect(scoreAnswer(bool, { type: 'boolean', value: true }, 0).points).toBe(100);
    expect(scoreAnswer(bool, { type: 'boolean', value: false }, 20_000).points).toBe(0);
  });

  it('rejects an answer of the wrong type', () => {
    expect(() => scoreAnswer(choice, { type: 'number', value: 1 }, 1000)).toThrow(DomainError);
  });

  it('adds the speed bonus to partial estimation points', () => {
    const result = scoreAnswer(estimate, { type: 'number', value: 2500 }, 40_000);

    expect(result.basePoints).toBe(70);
    expect(result.bonusPoints).toBe(50);
    expect(result.isCorrect).toBe(false);
  });
});

describe('estimationPoints', () => {
  it.each([
    [2655, 2655, 100],
    [100, 105, 100],
    [100, 115, 70],
    [100, 70, 40],
    [100, 150, 20],
    [100, 151, 0],
    [0, 0, 100],
    [0, 1, 0],
  ])('correct %d, guess %d gives %d', (correct, guess, expected) => {
    expect(estimationPoints(correct, guess)).toBe(expected);
  });
});

const order: OrderQuestion = {
  id: 'q4',
  answerType: 'order',
  prompt: 'Order by size',
  options: ['Cat', 'Ant', 'Elephant'],
  correctOrder: [1, 0, 2],
  explanation: '',
  timeLimitSec: 40,
};

const pairs: PairsQuestion = {
  id: 'q5',
  answerType: 'pairs',
  prompt: 'Match capitals',
  left: ['Slovakia', 'Austria', 'Poland'],
  right: ['Vienna', 'Warsaw', 'Bratislava'],
  correctMatches: [2, 0, 1],
  explanation: '',
  timeLimitSec: 40,
};

const bug: LineQuestion = {
  id: 'q6',
  answerType: 'line',
  prompt: 'Find the bug',
  lines: ['a()', 'b()', 'c()'],
  correctLine: 1,
  explanation: '',
  timeLimitSec: 40,
};

describe('arrangement questions', () => {
  it('scores an ordering only when every item is in place', () => {
    expect(scoreAnswer(order, { type: 'order', order: [1, 0, 2] }, 40_000)).toMatchObject({
      isCorrect: true,
      basePoints: 100,
      points: 150,
    });
    expect(scoreAnswer(order, { type: 'order', order: [0, 1, 2] }, 40_000).points).toBe(0);
  });

  it('scores matching only when every pair is right', () => {
    expect(scoreAnswer(pairs, { type: 'pairs', matches: [2, 0, 1] }, 0).isCorrect).toBe(true);
    expect(scoreAnswer(pairs, { type: 'pairs', matches: [0, 2, 1] }, 0).isCorrect).toBe(false);
  });

  it('scores the tapped line of a code listing', () => {
    expect(scoreAnswer(bug, { type: 'line', index: 1 }, 0).isCorrect).toBe(true);
    expect(scoreAnswer(bug, { type: 'line', index: 2 }, 0).isCorrect).toBe(false);
  });

  it.each<[string, Answer]>([
    ['too few items', { type: 'order', order: [0, 1] }],
    ['a repeated item', { type: 'order', order: [0, 0, 2] }],
    ['an unknown item', { type: 'order', order: [0, 1, 3] }],
  ])('refuses an ordering with %s', (_label, answer) => {
    expect(() => scoreAnswer(order, answer, 0)).toThrow(DomainError);
  });

  it('refuses matches that reuse a partner and lines that do not exist', () => {
    expect(() => scoreAnswer(pairs, { type: 'pairs', matches: [1, 1, 2] }, 0)).toThrow(DomainError);
    expect(() => scoreAnswer(bug, { type: 'line', index: 3 }, 0)).toThrow(DomainError);
  });
});

describe('progressive hints', () => {
  const riddle: ChoiceQuestion = {
    ...choice,
    id: 'q7',
    hints: ['one', 'two', 'three', 'four'],
  };
  const right = { type: 'choice', index: 1 } as const;

  it('takes an equal share of the base points for every further hint', () => {
    expect(scoreAnswer(riddle, right, 0, 0).basePoints).toBe(100);
    expect(scoreAnswer(riddle, right, 0, 1).basePoints).toBe(75);
    expect(scoreAnswer(riddle, right, 0, 3).basePoints).toBe(25);
  });

  it('keeps the answer correct and the speed bonus when hints were used', () => {
    const result = scoreAnswer(riddle, right, 30_000, 2);

    expect(result).toMatchObject({ isCorrect: true, basePoints: 50, bonusPoints: 50 });
  });

  it('never charges for hints of a wrong answer or of a question without hints', () => {
    expect(scoreAnswer(riddle, { type: 'choice', index: 0 }, 0, 2).points).toBe(0);
    expect(scoreAnswer(choice, right, 0, 2).basePoints).toBe(100);
  });
});
