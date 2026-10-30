import { z } from 'zod';
import { GAME_TYPES, QUESTION_CATEGORIES } from '@office-games/shared';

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

export const gameSchema = z
  .object({
    id: z.string().min(1),
    type: z.enum(GAME_TYPES),
    title: z.string().min(1),
    questions: z.array(z.union([choiceQuestion, booleanQuestion, numberQuestion])).min(1),
  })
  .refine((game) => new Set(game.questions.map((q) => q.id)).size === game.questions.length, {
    message: 'question ids must be unique within a game',
    path: ['questions'],
  });
