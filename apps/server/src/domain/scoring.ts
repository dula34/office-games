import { DomainError } from './errors.js';
import type { Answer, Question } from './question.js';

export const BASE_POINTS = 100;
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
  }
}

export function speedBonus(remainingMs: number, timeLimitSec: number): number {
  const ratio = Math.min(1, Math.max(0, remainingMs / (timeLimitSec * 1000)));
  return Math.round(MAX_SPEED_BONUS * ratio);
}

export function scoreAnswer(question: Question, answer: Answer, remainingMs: number): ScoreResult {
  const basePoints = basePointsFor(question, answer);
  const bonusPoints = basePoints > 0 ? speedBonus(remainingMs, question.timeLimitSec) : 0;
  return {
    isCorrect: basePoints === BASE_POINTS,
    basePoints,
    bonusPoints,
    points: basePoints + bonusPoints,
  };
}

function mismatch(question: Question, answer: Answer): DomainError {
  return new DomainError(
    'ANSWER_TYPE_MISMATCH',
    `Question ${question.id} expects a ${question.answerType} answer, got ${answer.type}`,
  );
}
