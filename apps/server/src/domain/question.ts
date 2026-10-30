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
  /**
   * Progressive hints, weakest first. The first one is shown from the start; every further one
   * costs an equal share of the base points.
   */
  hints?: string[];
}

export interface BooleanQuestion extends QuestionBase {
  answerType: 'boolean';
  correct: boolean;
}

export interface NumberQuestion extends QuestionBase {
  answerType: 'number';
  correct: number;
}

/** Put the options in the right order; `options` is the (scrambled) display order. */
export interface OrderQuestion extends QuestionBase {
  answerType: 'order';
  options: string[];
  /** correctOrder[k] is the index in `options` of the item that belongs at position k. */
  correctOrder: number[];
}

/** Pair every left item with its right item; `right` is already scrambled. */
export interface PairsQuestion extends QuestionBase {
  answerType: 'pairs';
  left: string[];
  right: string[];
  /** correctMatches[i] is the index in `right` that belongs to left[i]. */
  correctMatches: number[];
}

/** Tap the line of a code listing that contains the bug. */
export interface LineQuestion extends QuestionBase {
  answerType: 'line';
  lines: string[];
  correctLine: number;
  /** Language id of the listing (js, ts, python, java, csharp, ...), shown as a small caption. */
  language?: string;
}

export type Question =
  ChoiceQuestion | BooleanQuestion | NumberQuestion | OrderQuestion | PairsQuestion | LineQuestion;

export type Answer =
  | { type: 'choice'; index: number }
  | { type: 'boolean'; value: boolean }
  | { type: 'number'; value: number }
  | { type: 'order'; order: number[] }
  | { type: 'pairs'; matches: number[] }
  | { type: 'line'; index: number };

export interface Game {
  id: string;
  type: GameType;
  title: string;
  questions: Question[];
}
