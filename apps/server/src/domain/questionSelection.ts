import { DomainError } from './errors.js';
import type { Randomizer } from './ports.js';
import type { Session } from './session.js';

export interface GameSize {
  id: string;
  title?: string;
  /** Number of questions the game offers. */
  count: number;
}

/** How many questions a game uses in this session: its own limit, else the global one, else all. */
export function effectiveQuestionCount(
  session: Session,
  gameId: string,
  available: number,
): number {
  const wanted = session.gameLimits[gameId] ?? session.questionLimit ?? available;
  return Math.max(1, Math.min(wanted, available));
}

/** Limits must be positive whole numbers and must not exceed the questions that exist. */
export function validateQuestionLimits(
  limits: { questionLimit: number | null; gameLimits: Record<string, number> },
  games: readonly GameSize[],
): void {
  const largest = Math.max(0, ...games.map((game) => game.count));
  const check = (value: number, max: number, label: string) => {
    if (!Number.isInteger(value) || value < 1 || value > max) {
      throw new DomainError('INVALID_ARGUMENT', `${label}: enter a number from 1 to ${max}`);
    }
  };

  if (limits.questionLimit !== null) check(limits.questionLimit, largest, 'Questions per game');
  for (const [gameId, value] of Object.entries(limits.gameLimits)) {
    const game = games.find((candidate) => candidate.id === gameId);
    if (!game) throw new DomainError('GAME_NOT_FOUND', `Game ${gameId} not found`);
    check(value, game.count, game.title ?? game.id);
  }
}

/**
 * Fixes the questions of every game when the session starts: a random subset of the configured size.
 * All teams then play exactly these questions (each in its own order, see teamQuestionOrder).
 */
export function selectDecks(
  session: Session,
  games: readonly { id: string; questionIds: readonly string[] }[],
  random: Randomizer,
): Session {
  const decks: Record<string, string[]> = {};
  for (const game of games) {
    const count = effectiveQuestionCount(session, game.id, game.questionIds.length);
    const chosen = new Set(random.shuffle(game.questionIds).slice(0, count));
    decks[game.id] = game.questionIds.filter((id) => chosen.has(id));
  }
  return { ...session, decks };
}

/** The same deck in a stable, team-specific order: seeded, so it can be recomputed at any time. */
export function teamQuestionOrder(deck: readonly string[], seed: string): string[] {
  const next = mulberry32(fnv1a(seed));
  const order = [...deck];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [order[i], order[j]] = [order[j] as string, order[i] as string];
  }
  return order;
}

function fnv1a(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
}

function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
