import type { BonusRun } from '../../domain/bonus.js';
import type { GameProgress } from '../../domain/gameProgress.js';
import type { SessionRepository } from '../../domain/ports.js';
import type { Session } from '../../domain/session.js';

export class InMemorySessionRepository implements SessionRepository {
  private readonly sessions = new Map<string, Session>();
  private readonly progress = new Map<string, GameProgress>();
  private readonly bonusRuns = new Map<string, BonusRun[]>();

  async findById(id: string): Promise<Session | null> {
    return clone(this.sessions.get(id)) ?? null;
  }

  async findByPin(pin: string): Promise<Session | null> {
    const found = [...this.sessions.values()].find((session) => session.pin === pin);
    return clone(found) ?? null;
  }

  async listRunning(): Promise<Session[]> {
    return [...this.sessions.values()]
      .filter((session) => session.status === 'RUNNING')
      .map((session) => clone(session));
  }

  async save(session: Session): Promise<void> {
    this.sessions.set(session.id, clone(session));
  }

  async findProgress(
    sessionId: string,
    teamId: string,
    gameId: string,
  ): Promise<GameProgress | null> {
    return clone(this.progress.get(key(sessionId, teamId, gameId))) ?? null;
  }

  async listProgress(sessionId: string, teamId?: string): Promise<GameProgress[]> {
    const prefix = `${sessionId}|`;
    return [...this.progress.entries()]
      .filter(
        ([k, value]) => k.startsWith(prefix) && (teamId === undefined || value.teamId === teamId),
      )
      .map(([, value]) => clone(value));
  }

  async saveProgress(sessionId: string, progress: GameProgress): Promise<void> {
    this.progress.set(key(sessionId, progress.teamId, progress.gameId), clone(progress));
  }

  async listBonusRuns(sessionId: string, teamId?: string): Promise<BonusRun[]> {
    return (this.bonusRuns.get(sessionId) ?? [])
      .filter((run) => teamId === undefined || run.teamId === teamId)
      .map((run) => clone(run));
  }

  async saveBonusRun(sessionId: string, run: BonusRun): Promise<void> {
    this.bonusRuns.set(sessionId, [...(this.bonusRuns.get(sessionId) ?? []), clone(run)]);
  }
}

function key(sessionId: string, teamId: string, gameId: string): string {
  return `${sessionId}|${teamId}|${gameId}`;
}

function clone<T>(value: T | undefined): T {
  return value === undefined ? (undefined as T) : structuredClone(value);
}
