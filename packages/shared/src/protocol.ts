import { z } from 'zod';
import { BONUS_ATTEMPTS_MAX, QUESTION_CATEGORIES, TEAM_SELECTIONS } from './session.js';

export const answerSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('choice'), index: z.number().int().nonnegative() }),
  z.object({ type: z.literal('boolean'), value: z.boolean() }),
  z.object({ type: z.literal('number'), value: z.number().finite() }),
  /** order[k] is the index of the option the team put at position k. */
  z.object({
    type: z.literal('order'),
    order: z.array(z.number().int().nonnegative()).min(2).max(10),
  }),
  /** matches[i] is the index of the right-hand item the team paired with left-hand item i. */
  z.object({
    type: z.literal('pairs'),
    matches: z.array(z.number().int().nonnegative()).min(2).max(10),
  }),
  z.object({ type: z.literal('line'), index: z.number().int().nonnegative() }),
]);
export type AnswerDto = z.infer<typeof answerSchema>;

export const hostLoginRequestSchema = z.object({ password: z.string().min(1) });

export const createSessionRequestSchema = z.object({
  /** Null: no time limit, the host ends the game. */
  durationMinutes: z.number().int().min(1).max(480).nullable(),
  /** Null: no limit on team size. */
  maxTeamSize: z.number().int().min(1).max(20).nullable().optional(),
  /** Questions per game; null or omitted: all. */
  questionLimit: z.number().int().min(1).max(1000).nullable().optional(),
  /** Keep the join QR code on the big screen while the game runs. */
  joinQrVisible: z.boolean().optional(),
  /** Ids of the games to use; omitted means all of them. */
  gameIds: z.array(z.string().min(1)).min(1).optional(),
  /** Topics to draw questions from; omitted means all of them. */
  categories: z.array(z.enum(QUESTION_CATEGORIES)).min(1).optional(),
  /** Per-game overrides of questionLimit, keyed by game id. */
  gameLimits: z.record(z.string(), z.number().int().min(1).max(1000)).optional(),
  teamSelection: z.enum(TEAM_SELECTIONS).optional(),
  /** Bonus attempts per team after all games; 0 turns the bonus off, omitted uses the default. */
  bonusAttempts: z.number().int().min(0).max(BONUS_ATTEMPTS_MAX).optional(),
  /** Optional pre-made teams; normally players create teams themselves. */
  teamNames: z.array(z.string().min(1).max(30)).max(30).optional(),
});

export const joinRequestSchema = z.object({
  pin: z.string().regex(/^\d{6}$/),
  name: z.string().min(1).max(30),
  playerId: z.string().min(1).optional(),
  teamId: z.string().min(1).optional(),
  /** Create a new team for this player; an empty name lets the server pick a fun one. */
  createTeam: z
    .object({ name: z.string().max(30).optional(), avatar: z.string().max(20).optional() })
    .optional(),
});

export const createTeamRequestSchema = z.object({
  playerId: z.string().min(1),
  name: z.string().max(30).optional(),
  avatar: z.string().max(20).optional(),
});

export const chooseTeamRequestSchema = z.object({
  playerId: z.string().min(1),
  teamId: z.string().min(1),
});

export const leaveRequestSchema = z.object({ playerId: z.string().min(1) });

export const moveTeamRequestSchema = z.object({ teamId: z.string().min(1) });

export const extendRequestSchema = z.object({ minutes: z.number().int().min(1).max(240) });

export const leaderboardVisibilityRequestSchema = z.object({ hidden: z.boolean() });

export const joinQrVisibilityRequestSchema = z.object({ visible: z.boolean() });

export const answeringRequestSchema = z.object({ playerId: z.string().min(1) });

export const answerRequestSchema = z.object({
  playerId: z.string().min(1),
  answer: answerSchema,
});

export const bonusRunRequestSchema = z.object({
  playerId: z.string().min(1),
  /** Server-issued token from POST .../bonus/start; proves real elapsed time. */
  runToken: z.string().min(1),
  /** Obstacles passed in the attempt. */
  score: z.number().int().min(0).max(500),
  /** How long the attempt lasted, used to reject impossible scores. */
  durationMs: z.number().int().min(0).max(3_600_000),
});

export const subscribeMessageSchema = z.object({
  type: z.literal('subscribe'),
  sessionId: z.string().min(1),
  /** Present for team devices; omitted for the host and the big screen, who see everything. */
  teamId: z.string().min(1).optional(),
});
export type SubscribeMessage = z.infer<typeof subscribeMessageSchema>;

/**
 * Realtime messages only say "something changed"; clients refetch the state over REST.
 * That keeps reconnects trivial: after any reconnect the client simply refetches.
 */
export type ServerMessage =
  | { type: 'subscribed'; sessionId: string }
  | { type: 'session.changed'; sessionId: string; status: string }
  | { type: 'progress.changed'; sessionId: string; teamId: string; gameId: string };
