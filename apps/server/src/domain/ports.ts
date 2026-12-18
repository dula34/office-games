import type { Game } from './question.js';
import type { BonusRun } from './bonus.js';
import type { GameProgress } from './gameProgress.js';
import type { Session } from './session.js';

export interface Clock {
  now(): number;
}

export interface IdGenerator {
  newId(): string;
  newPin(): string;
  newToken(): string;
}

export interface Randomizer {
  shuffle<T>(items: readonly T[]): T[];
  /** A fun team name that is not in `taken`. */
  teamName(taken: readonly string[]): string;
}

/** A stored game together with the bookkeeping the history screen needs. */
export interface ArchivedSession {
  session: Session;
  createdAtMs: number;
  lastActivityMs: number;
  /** Protected games are skipped by the automatic cleanup. */
  protected: boolean;
}

export interface SessionRepository {
  findById(id: string): Promise<Session | null>;
  findByPin(pin: string): Promise<Session | null>;
  /** Sessions in RUNNING state, i.e. the ones whose time-based events must be watched. */
  listRunning(): Promise<Session[]>;
  save(session: Session): Promise<void>;
  /** Records that something happened in the session (a change, an answer, a bonus run). */
  touch(sessionId: string, atMs: number): Promise<void>;
  /** Sessions that are not finished and have seen no activity since `beforeMs`. */
  listIdleSince(beforeMs: number): Promise<Session[]>;
  /** Removes finished sessions with all their data when they were last active before `beforeMs`. */
  deleteFinishedBefore(beforeMs: number): Promise<number>;
  /** Every stored game, newest first. */
  listArchive(): Promise<ArchivedSession[]>;
  findArchived(id: string): Promise<ArchivedSession | null>;
  /** Returns false when there is no such game. */
  setProtected(id: string, value: boolean): Promise<boolean>;
  deleteById(id: string): Promise<boolean>;
  findProgress(sessionId: string, teamId: string, gameId: string): Promise<GameProgress | null>;
  listProgress(sessionId: string, teamId?: string): Promise<GameProgress[]>;
  saveProgress(sessionId: string, progress: GameProgress): Promise<void>;
  listBonusRuns(sessionId: string, teamId?: string): Promise<BonusRun[]>;
  saveBonusRun(sessionId: string, run: BonusRun): Promise<void>;
}

export interface ContentRepository {
  listGames(): Promise<Game[]>;
  findGame(gameId: string): Promise<Game | null>;
}

export interface DomainEvent {
  type: string;
  sessionId: string;
  payload: unknown;
}

export interface EventBus {
  publish(event: DomainEvent): void;
}
