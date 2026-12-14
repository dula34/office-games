import type { Question } from './question.js';
import { scrambledPositions, seededShuffle } from './seededShuffle.js';

/**
 * Produces the per-session display arrangement of a question.
 *
 * Shuffling with the session id keeps every team in the same session on identical puzzles,
 * balances A/B/C/D choice positions, and prevents deriving order/pairs solutions from question id.
 */
export function prepareQuestionForSession(question: Question, sessionId: string): Question {
  switch (question.answerType) {
    case 'choice': {
      const indices = Array.from({ length: question.options.length }, (_, index) => index);
      const shuffled = seededShuffle(indices, `${sessionId}:choice:${question.id}`);
      return {
        ...question,
        options: shuffled.map((index) => question.options[index] as string),
        correctIndex: shuffled.indexOf(question.correctIndex),
      };
    }
    case 'order': {
      const canonical = question.correctOrder.map((index) => question.options[index] as string);
      const scrambled = scrambledPositions(canonical.length, `${sessionId}:order:${question.id}`);
      return {
        ...question,
        options: scrambled.map((position) => canonical[position] as string),
        correctOrder: canonical.map((_, position) => scrambled.indexOf(position)),
      };
    }
    case 'pairs': {
      const canonicalRight = question.correctMatches.map(
        (index) => question.right[index] as string,
      );
      const scrambled = scrambledPositions(
        canonicalRight.length,
        `${sessionId}:pairs:${question.id}`,
      );
      return {
        ...question,
        right: scrambled.map((position) => canonicalRight[position] as string),
        correctMatches: canonicalRight.map((_, position) => scrambled.indexOf(position)),
      };
    }
    default:
      return question;
  }
}
