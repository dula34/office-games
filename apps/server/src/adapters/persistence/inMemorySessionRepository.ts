import type { GameProgress } from '../../domain/gameProgress.js';
import type { SessionRepository } from '../../domain/ports.js';
import type { Session } from '../../domain/session.js';

export class InMemorySessionRepository implements SessionRepository {
  private readonly sessions = new Map<string, Session>();
  private readonly progress = new Map<string, GameProgress>();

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
}

function key(sessionId: string, teamId: string, gameId: string): string {
  return `${sessionId}|${teamId}|${gameId}`;
}

function clone<T>(value: T | undefined): T {
  return value === undefined ? (undefined as T) : structuredClone(value);
}
