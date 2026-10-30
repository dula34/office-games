import { BASE_POINTS } from '@office-games/shared';
import { DomainError } from './errors.js';
import type { Answer, Question } from './question.js';

export { BASE_POINTS };
export const MAX_SPEED_BONUS = 50;

const ESTIMATION_BANDS: ReadonlyArray<{ maxRelativeError: number; points: number }> = [
  { maxRelativeError: 0.05, points: 100 },
  { maxRelativeError: 0.15, points: 70 },
  { maxRelativeError: 0.3, points: 40 },
  { maxRelativeError: 0.5, points: 20 },
];

export interface ScoreResult {
  isCorrect: boolean;
  basePoints: number;
  bonusPoints: number;
  points: number;
}

export function estimationPoints(correct: number, guess: number): number {
  const error = Math.abs(guess - correct);
  const relativeError = correct === 0 ? (error === 0 ? 0 : Infinity) : error / Math.abs(correct);
  return ESTIMATION_BANDS.find((band) => relativeError <= band.maxRelativeError)?.points ?? 0;
}

export function basePointsFor(question: Question, answer: Answer): number {
  switch (question.answerType) {
    case 'choice':
      if (answer.type !== 'choice') throw mismatch(question, answer);
      return answer.index === question.correctIndex ? BASE_POINTS : 0;
    case 'boolean':
      if (answer.type !== 'boolean') throw mismatch(question, answer);
      return answer.value === question.correct ? BASE_POINTS : 0;
    case 'number':
      if (answer.type !== 'number') throw mismatch(question, answer);
      return estimationPoints(question.correct, answer.value);
    case 'order':
      if (answer.type !== 'order') throw mismatch(question, answer);
      requirePermutation(answer.order, question.options.length);
      return sameSequence(answer.order, question.correctOrder) ? BASE_POINTS : 0;
    case 'pairs':
      if (answer.type !== 'pairs') throw mismatch(question, answer);
      requirePermutation(answer.matches, question.left.length);
      return sameSequence(answer.matches, question.correctMatches) ? BASE_POINTS : 0;
    case 'line':
      if (answer.type !== 'line') throw mismatch(question, answer);
      if (answer.index >= question.lines.length) {
        throw new DomainError('INVALID_ARGUMENT', `Line ${answer.index} does not exist`);
      }
      return answer.index === question.correctLine ? BASE_POINTS : 0;
  }
}

/** Every further hint that was revealed takes an equal share of the base points. */
export function hintAdjustedPoints(
  question: Question,
  basePoints: number,
  extraHints: number,
): number {
  if (question.answerType !== 'choice' || !question.hints || question.hints.length < 2) {
    return basePoints;
  }
  const total = question.hints.length;
  const used = Math.min(extraHints, total - 1);
  return Math.round((basePoints * (total - used)) / total);
}

export function speedBonus(remainingMs: number, timeLimitSec: number): number {
  const ratio = Math.min(1, Math.max(0, remainingMs / (timeLimitSec * 1000)));
  return Math.round(MAX_SPEED_BONUS * ratio);
}

export function scoreAnswer(
  question: Question,
  answer: Answer,
  remainingMs: number,
  extraHints = 0,
): ScoreResult {
  const fullPoints = basePointsFor(question, answer);
  const basePoints = hintAdjustedPoints(question, fullPoints, extraHints);
  const bonusPoints = basePoints > 0 ? speedBonus(remainingMs, question.timeLimitSec) : 0;
  return {
    isCorrect: fullPoints === BASE_POINTS,
    basePoints,
    bonusPoints,
    points: basePoints + bonusPoints,
  };
}

function sameSequence(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

/** An arrangement must use every index 0..size-1 exactly once. */
function requirePermutation(values: readonly number[], size: number): void {
  const valid =
    values.length === size &&
    new Set(values).size === size &&
    values.every((value) => value >= 0 && value < size);
  if (!valid) {
    throw new DomainError('INVALID_ARGUMENT', `The answer must arrange all ${size} items once`);
  }
}

function mismatch(question: Question, answer: Answer): DomainError {
  return new DomainError(
    'ANSWER_TYPE_MISMATCH',
    `Question ${question.id} expects a ${question.answerType} answer, got ${answer.type}`,
  );
}
