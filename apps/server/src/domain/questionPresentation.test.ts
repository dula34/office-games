import { describe, expect, it } from 'vitest';
import type { ChoiceQuestion, OrderQuestion, PairsQuestion } from './question.js';
import { prepareQuestionForSession } from './questionPresentation.js';

describe('prepareQuestionForSession', () => {
  it('shuffles choice options deterministically per session and keeps correctIndex pointing to the right option', () => {
    const question: ChoiceQuestion = {
      id: 'q1',
      answerType: 'choice',
      prompt: 'Pick B',
      options: ['A', 'B', 'C', 'D'],
      correctIndex: 1,
      explanation: '',
      timeLimitSec: 30,
    };

    const a1 = prepareQuestionForSession(question, 'session-alpha') as ChoiceQuestion;
    const a2 = prepareQuestionForSession(question, 'session-alpha') as ChoiceQuestion;
    expect(a1).toEqual(a2);
    expect(a1.options[a1.correctIndex]).toBe('B');

    const positions = new Set<number>();
    for (let i = 0; i < 30; i++) {
      const prepared = prepareQuestionForSession(question, `session-${i}`) as ChoiceQuestion;
      expect(prepared.options[prepared.correctIndex]).toBe('B');
      positions.add(prepared.correctIndex);
    }
    expect(positions.size).toBeGreaterThan(2);
  });

  it('re-scrambles order and pairs questions per session without returning the solved order', () => {
    const orderQ: OrderQuestion = {
      id: 'so1',
      answerType: 'order',
      prompt: 'Sort',
      options: ['B', 'A', 'C', 'D'],
      correctOrder: [1, 0, 2, 3],
      explanation: '',
      timeLimitSec: 40,
    };
    const pairsQ: PairsQuestion = {
      id: 'mp1',
      answerType: 'pairs',
      prompt: 'Match',
      left: ['1', '2', '3', '4'],
      right: ['two', 'one', 'four', 'three'],
      correctMatches: [1, 0, 3, 2],
      explanation: '',
      timeLimitSec: 40,
    };

    const preparedOrder = prepareQuestionForSession(orderQ, 'session-x') as OrderQuestion;
    expect(preparedOrder.correctOrder.map((i) => preparedOrder.options[i])).toEqual([
      'A',
      'B',
      'C',
      'D',
    ]);
    expect(preparedOrder.options).not.toEqual(['A', 'B', 'C', 'D']);

    const preparedPairs = prepareQuestionForSession(pairsQ, 'session-x') as PairsQuestion;
    expect(preparedPairs.correctMatches.map((i) => preparedPairs.right[i])).toEqual([
      'one',
      'two',
      'three',
      'four',
    ]);
    expect(preparedPairs.right).not.toEqual(['one', 'two', 'three', 'four']);
  });
});
