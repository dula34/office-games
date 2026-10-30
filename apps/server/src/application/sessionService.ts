import { DomainError } from '../domain/errors.js';
import {
  assignPlayerToTeam,
  createSession,
  endSession,
  extendSession,
  joinPlayer,
  pauseSession,
  remainingMs,
  resumeSession,
  startSession,
  teamMembers,
  type Player,
  type Session,
} from '../domain/session.js';
import type { RankedTeam } from '../domain/leaderboard.js';
import { computeLeaderboard } from './standings.js';
import type { SessionLifecycle } from './sessionLifecycle.js';
import type { SessionOverviewView } from './views.js';

const MINUTE_MS = 60_000;
const MAX_NAME_LENGTH = 30;
const MAX_PIN_ATTEMPTS = 10;

export interface CreateSessionCommand {
  durationMinutes: number;
  teamNames: string[];
}

export interface JoinSessionCommand {
  pin: string;
  name: string;
  /** Device token from an earlier join; lets a player rejoin without creating a duplicate. */
  playerId?: string;
  teamId?: string;
}

export class SessionService {
  constructor(private readonly lifecycle: SessionLifecycle) {}

  private get deps() {
    return this.lifecycle.deps;
  }

  async createSession(command: CreateSessionCommand): Promise<Session> {
    const { ids, sessions } = this.deps;
    const session = createSession({
      id: ids.newId(),
      pin: await this.newUniquePin(),
      durationMs: command.durationMinutes * MINUTE_MS,
      teams: command.teamNames.map((name) => ({ id: ids.newId(), name: cleanName(name) })),
    });
    await sessions.save(session);
    return session;
  }

  async joinSession(command: JoinSessionCommand): Promise<{ session: Session; player: Player }> {
    const found = await this.deps.sessions.findByPin(command.pin);
    if (!found) throw new DomainError('SESSION_NOT_FOUND', `No session with PIN ${command.pin}`);

    return this.lifecycle.withSession(found.id, async (session) => {
      const existing = session.players.find((player) => player.id === command.playerId);
      if (existing) return { session, player: existing };

      const player: Player = {
        id: this.deps.ids.newId(),
        name: cleanName(command.name),
        teamId: command.teamId ?? null,
      };
      const updated = joinPlayer(session, player);
      await this.lifecycle.saveSession(updated);
      return { session: updated, player };
    });
  }

  chooseTeam(sessionId: string, playerId: string, teamId: string): Promise<Session> {
    return this.update(sessionId, (session) => assignPlayerToTeam(session, playerId, teamId));
  }

  start(sessionId: string): Promise<Session> {
    return this.update(sessionId, (session, now) => startSession(session, now));
  }

  pause(sessionId: string): Promise<Session> {
    return this.update(sessionId, (session, now) => pauseSession(session, now));
  }

  resume(sessionId: string): Promise<Session> {
    return this.update(sessionId, (session, now) => resumeSession(session, now));
  }

  extend(sessionId: string, extraMinutes: number): Promise<Session> {
    return this.update(sessionId, (session, now) =>
      extendSession(session, extraMinutes * MINUTE_MS, now),
    );
  }

  end(sessionId: string): Promise<Session> {
    return this.lifecycle.withSession(sessionId, async (session) => {
      const ended = endSession(session, this.deps.clock.now());
      if (ended === session) return session;
      await this.lifecycle.saveSession(ended);
      await this.lifecycle.closeAllOpenQuestions(ended);
      return ended;
    });
  }

  getLeaderboard(sessionId: string): Promise<RankedTeam[]> {
    return this.lifecycle.withSession(sessionId, async (session) => {
      await this.lifecycle.sweepExpiredQuestions(session);
      return computeLeaderboard(session, await this.deps.sessions.listProgress(session.id));
    });
  }

  getOverview(sessionId: string): Promise<SessionOverviewView> {
    return this.lifecycle.withSession(sessionId, async (session) => {
      await this.lifecycle.sweepExpiredQuestions(session);
      const progress = await this.deps.sessions.listProgress(session.id);
      return {
        sessionId: session.id,
        pin: session.pin,
        status: session.status,
        durationMs: session.durationMs,
        remainingMs: remainingMs(session, this.deps.clock.now()),
        teams: session.teams.map((team) => ({
          id: team.id,
          name: team.name,
          memberCount: teamMembers(session, team.id).length,
        })),
        leaderboard: computeLeaderboard(session, progress),
      };
    });
  }

  /** Time-based expiry for a scheduler: applies session end and question deadlines. */
  sweep(sessionId: string): Promise<void> {
    return this.lifecycle.withSession(sessionId, (session) =>
      this.lifecycle.sweepExpiredQuestions(session),
    );
  }

  private update(
    sessionId: string,
    change: (session: Session, now: number) => Session,
  ): Promise<Session> {
    return this.lifecycle.withSession(sessionId, async (session) => {
      const updated = change(session, this.deps.clock.now());
      await this.lifecycle.saveSession(updated);
      return updated;
    });
  }

  private async newUniquePin(): Promise<string> {
    for (let attempt = 0; attempt < MAX_PIN_ATTEMPTS; attempt++) {
      const pin = this.deps.ids.newPin();
      if (!(await this.deps.sessions.findByPin(pin))) return pin;
    }
    throw new DomainError('INVALID_ARGUMENT', 'Could not allocate a unique PIN');
  }
}

function cleanName(raw: string): string {
  const name = raw.trim();
  if (name.length === 0 || name.length > MAX_NAME_LENGTH) {
    throw new DomainError('INVALID_ARGUMENT', `Name must be 1-${MAX_NAME_LENGTH} characters`);
  }
  return name;
}
