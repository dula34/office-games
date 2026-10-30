import { describe, expect, it } from 'vitest';
import { DomainError } from './errors.js';
import type { BooleanQuestion, ChoiceQuestion, NumberQuestion } from './question.js';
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
