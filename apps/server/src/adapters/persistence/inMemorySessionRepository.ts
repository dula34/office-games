import type { BonusRun } from '../../domain/bonus.js';
import type { GameProgress } from '../../domain/gameProgress.js';
import type { ArchivedSession, SessionRepository } from '../../domain/ports.js';
import type { Session } from '../../domain/session.js';

export class InMemorySessionRepository implements SessionRepository {
  private readonly sessions = new Map<string, Session>();
  private readonly progress = new Map<string, GameProgress>();
  private readonly bonusRuns = new Map<string, BonusRun[]>();
  private readonly activity = new Map<string, number>();
  private readonly created = new Map<string, number>();
  private readonly keep = new Set<string>();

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
    if (!this.sessions.has(session.id))
      this.created.set(session.id, this.activity.get(session.id) ?? 0);
    this.sessions.set(session.id, clone(session));
  }

  async touch(sessionId: string, atMs: number): Promise<void> {
    if (this.sessions.has(sessionId)) this.activity.set(sessionId, atMs);
  }

  async listIdleSince(beforeMs: number): Promise<Session[]> {
    return [...this.sessions.values()]
      .filter(
        (session) =>
          session.status !== 'FINISHED' && (this.activity.get(session.id) ?? 0) < beforeMs,
      )
      .map((session) => clone(session));
  }

  async deleteFinishedBefore(beforeMs: number): Promise<number> {
    const old = [...this.sessions.values()].filter(
      (session) =>
        session.status === 'FINISHED' &&
        !this.keep.has(session.id) &&
        (this.activity.get(session.id) ?? 0) < beforeMs,
    );
    for (const { id } of old) this.remove(id);
    return old.length;
  }

  async listArchive(): Promise<ArchivedSession[]> {
    return [...this.sessions.values()]
      .map((session) => this.archived(session))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  }

  async findArchived(id: string): Promise<ArchivedSession | null> {
    const session = this.sessions.get(id);
    return session ? this.archived(session) : null;
  }

  async setProtected(id: string, value: boolean): Promise<boolean> {
    if (!this.sessions.has(id)) return false;
    if (value) this.keep.add(id);
    else this.keep.delete(id);
    return true;
  }

  async deleteById(id: string): Promise<boolean> {
    const existed = this.sessions.has(id);
    this.remove(id);
    return existed;
  }

  private archived(session: Session): ArchivedSession {
    return {
      session: clone(session),
      createdAtMs: this.created.get(session.id) ?? 0,
      lastActivityMs: this.activity.get(session.id) ?? 0,
      protected: this.keep.has(session.id),
    };
  }

  private remove(id: string): void {
    this.sessions.delete(id);
    this.activity.delete(id);
    this.created.delete(id);
    this.keep.delete(id);
    this.bonusRuns.delete(id);
    for (const progressKey of this.progress.keys()) {
      if (progressKey.startsWith(`${id}|`)) this.progress.delete(progressKey);
    }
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
