import type { GameType, QuestionCategory } from '@office-games/shared';

interface QuestionBase {
  id: string;
  prompt: string;
  /** Topic of the question; questions without one count as "facts". */
  category?: QuestionCategory;
  media?: string;
  explanation: string;
  timeLimitSec: number;
}

export interface ChoiceQuestion extends QuestionBase {
  answerType: 'choice';
  options: string[];
  correctIndex: number;
}

export interface BooleanQuestion extends QuestionBase {
  answerType: 'boolean';
  correct: boolean;
}

export interface NumberQuestion extends QuestionBase {
  answerType: 'number';
  correct: number;
}

export type Question = ChoiceQuestion | BooleanQuestion | NumberQuestion;

export type Answer =
  | { type: 'choice'; index: number }
  | { type: 'boolean'; value: boolean }
  | { type: 'number'; value: number };

export interface Game {
  id: string;
  type: GameType;
  title: string;
  questions: Question[];
}
