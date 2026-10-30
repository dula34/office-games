import { z } from 'zod';
import { GAME_TYPES, QUESTION_CATEGORIES } from '@office-games/shared';
import type { LineQuestion, OrderQuestion, PairsQuestion } from '../../domain/question.js';
import { scrambledPositions } from '../../domain/seededShuffle.js';

const questionBase = {
  id: z.string().min(1),
  prompt: z.string().min(1),
  category: z.enum(QUESTION_CATEGORIES).optional(),
  media: z.string().min(1).optional(),
  explanation: z.string(),
  timeLimitSec: z.number().int().positive(),
};

const choiceQuestion = z
  .object({
    ...questionBase,
    answerType: z.literal('choice'),
    options: z.array(z.string().min(1)).min(2),
    correctIndex: z.number().int().nonnegative(),
    hints: z.array(z.string().min(1)).min(2).max(6).optional(),
  })
  .refine((q) => q.correctIndex < q.options.length, {
    message: 'correctIndex must point to an existing option',
    path: ['correctIndex'],
  });

const booleanQuestion = z.object({
  ...questionBase,
  answerType: z.literal('boolean'),
  correct: z.boolean(),
});

const numberQuestion = z.object({
  ...questionBase,
  answerType: z.literal('number'),
  correct: z.number(),
});

const distinct = (values: readonly string[]) => new Set(values).size === values.length;

/**
 * Authors list the items in their correct order; the pack loader scrambles them
 * (deterministically, so every team sees the same puzzle) and remembers the solution.
 */
const orderQuestion = z
  .object({
    ...questionBase,
    answerType: z.literal('order'),
    items: z.array(z.string().min(1)).min(3).max(6),
  })
  .refine((q) => distinct(q.items), { message: 'items must be distinct', path: ['items'] })
  .transform(({ items, answerType, ...rest }): OrderQuestion => {
    const scrambled = scrambledPositions(items.length, rest.id);
    // scrambled[d] is the original position of the item shown at d; invert it for the solution.
    const correctOrder = items.map((_, position) => scrambled.indexOf(position));
    return {
      ...rest,
      answerType,
      options: scrambled.map((position) => items[position] as string),
      correctOrder,
    };
  });

/** Authors list the pairs side by side; the right-hand column is scrambled at load time. */
const pairsQuestion = z
  .object({
    ...questionBase,
    answerType: z.literal('pairs'),
    pairs: z
      .array(z.object({ left: z.string().min(1), right: z.string().min(1) }))
      .min(3)
      .max(6),
  })
  .refine((q) => distinct(q.pairs.map((pair) => pair.left)), {
    message: 'left items must be distinct',
    path: ['pairs'],
  })
  .refine((q) => distinct(q.pairs.map((pair) => pair.right)), {
    message: 'right items must be distinct',
    path: ['pairs'],
  })
  .transform(({ pairs, answerType, ...rest }): PairsQuestion => {
    const scrambled = scrambledPositions(pairs.length, rest.id);
    return {
      ...rest,
      answerType,
      left: pairs.map((pair) => pair.left),
      right: scrambled.map((position) => (pairs[position] as { right: string }).right),
      correctMatches: pairs.map((_, position) => scrambled.indexOf(position)),
    };
  });

const lineQuestion = z
  .object({
    ...questionBase,
    answerType: z.literal('line'),
    lines: z.array(z.string()).min(3).max(16),
    correctLine: z.number().int().nonnegative(),
    language: z.string().min(1).optional(),
  })
  .refine((q) => q.correctLine < q.lines.length, {
    message: 'correctLine must point to an existing line',
    path: ['correctLine'],
  })
  .transform((q): LineQuestion => q);

export const gameSchema = z
  .object({
    id: z.string().min(1),
    type: z.enum(GAME_TYPES),
    title: z.string().min(1),
    questions: z
      .array(
        z.union([
          choiceQuestion,
          booleanQuestion,
          numberQuestion,
          orderQuestion,
          pairsQuestion,
          lineQuestion,
        ]),
      )
      .min(1),
  })
  .refine((game) => new Set(game.questions.map((q) => q.id)).size === game.questions.length, {
    message: 'question ids must be unique within a game',
    path: ['questions'],
  });
