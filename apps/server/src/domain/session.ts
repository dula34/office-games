import type { SessionStatus, TeamSelection } from '@office-games/shared';
import { DomainError } from './errors.js';

export type { TeamSelection };

export const MAX_TEAM_SIZE_LIMIT = 20;
export const DEFAULT_TEAM_SIZE = 4;

export interface Team {
  id: string;
  name: string;
}

export interface Player {
  id: string;
  name: string;
  teamId: string | null;
}

/**
 * Session time is tracked as "active time": it only advances while the session is RUNNING.
 * Question timers are expressed in active time too, so pausing freezes them automatically.
 */
export interface Session {
  id: string;
  pin: string;
  status: SessionStatus;
  durationMs: number;
  elapsedBeforeRunMs: number;
  runningSince: number | null;
  teams: Team[];
  players: Player[];
  /** Most players allowed in one team. */
  maxTeamSize: number;
  /** PLAYERS: players create and pick teams. AUTO: the server forms teams at the start. */
  teamSelection: TeamSelection;
  /** When set, the public big screen hides scores and order until the session finishes. */
  leaderboardHidden: boolean;
}

export interface CreateSessionInput {
  id: string;
  pin: string;
  durationMs: number;
  teams?: Team[];
  maxTeamSize?: number;
  teamSelection?: TeamSelection;
}

export function createSession(input: CreateSessionInput): Session {
  if (input.durationMs <= 0) {
    throw new DomainError('INVALID_ARGUMENT', 'Session duration must be positive');
  }
  const maxTeamSize = input.maxTeamSize ?? DEFAULT_TEAM_SIZE;
  if (!Number.isInteger(maxTeamSize) || maxTeamSize < 1 || maxTeamSize > MAX_TEAM_SIZE_LIMIT) {
    throw new DomainError(
      'INVALID_ARGUMENT',
      `Team size must be between 1 and ${MAX_TEAM_SIZE_LIMIT}`,
    );
  }
  return {
    id: input.id,
    pin: input.pin,
    status: 'LOBBY',
    durationMs: input.durationMs,
    elapsedBeforeRunMs: 0,
    runningSince: null,
    teams: input.teams ?? [],
    players: [],
    maxTeamSize,
    teamSelection: input.teamSelection ?? 'PLAYERS',
    leaderboardHidden: false,
  };
}

export function elapsedActiveMs(session: Session, now: number): number {
  const running = session.runningSince === null ? 0 : Math.max(0, now - session.runningSince);
  return Math.min(session.durationMs, session.elapsedBeforeRunMs + running);
}

export function remainingMs(session: Session, now: number): number {
  return session.durationMs - elapsedActiveMs(session, now);
}

/** Moves a RUNNING session to FINISHED once its time is up. */
export function syncSession(session: Session, now: number): Session {
  if (session.status !== 'RUNNING' || remainingMs(session, now) > 0) return session;
  return {
    ...session,
    status: 'FINISHED',
    elapsedBeforeRunMs: session.durationMs,
    runningSince: null,
  };
}

export function isAcceptingAnswers(session: Session, now: number): boolean {
  return syncSession(session, now).status === 'RUNNING';
}

export function startSession(session: Session, now: number): Session {
  requireStatus(session, ['LOBBY'], 'start');
  return { ...session, status: 'RUNNING', runningSince: now };
}

export function pauseSession(session: Session, now: number): Session {
  const current = syncSession(session, now);
  requireStatus(current, ['RUNNING'], 'pause');
  return {
    ...current,
    status: 'PAUSED',
    elapsedBeforeRunMs: elapsedActiveMs(current, now),
    runningSince: null,
  };
}

export function resumeSession(session: Session, now: number): Session {
  requireStatus(session, ['PAUSED'], 'resume');
  return { ...session, status: 'RUNNING', runningSince: now };
}

export function extendSession(session: Session, extraMs: number, now: number): Session {
  if (extraMs <= 0) {
    throw new DomainError('INVALID_ARGUMENT', 'Extension must be positive');
  }
  const current = syncSession(session, now);
  requireStatus(current, ['LOBBY', 'RUNNING', 'PAUSED'], 'extend');
  return { ...current, durationMs: current.durationMs + extraMs };
}

export function endSession(session: Session, now: number): Session {
  const current = syncSession(session, now);
  if (current.status === 'FINISHED') return current;
  return {
    ...current,
    status: 'FINISHED',
    elapsedBeforeRunMs: elapsedActiveMs(current, now),
    runningSince: null,
  };
}

export function setLeaderboardHidden(session: Session, hidden: boolean): Session {
  return { ...session, leaderboardHidden: hidden };
}

export function joinPlayer(session: Session, player: Player): Session {
  requireStatus(session, ['LOBBY', 'RUNNING', 'PAUSED'], 'join');
  if (player.teamId !== null) {
    requireTeam(session, player.teamId);
    requireCapacity(session, player.teamId);
  }
  return { ...session, players: [...session.players, player] };
}

/** Removes a player from the session; unknown players are ignored so leaving is idempotent. */
export function removePlayer(session: Session, playerId: string): Session {
  return { ...session, players: session.players.filter((player) => player.id !== playerId) };
}

export function assignPlayerToTeam(session: Session, playerId: string, teamId: string): Session {
  requireStatus(session, ['LOBBY', 'RUNNING', 'PAUSED'], 'change team');
  requireTeam(session, teamId);
  const mover = session.players.find((player) => player.id === playerId);
  if (!mover) throw new DomainError('PLAYER_NOT_FOUND', `Player ${playerId} not found`);
  if (mover.teamId !== teamId) requireCapacity(session, teamId);
  return {
    ...session,
    players: session.players.map((player) =>
      player.id === playerId ? { ...player, teamId } : player,
    ),
  };
}

export function teamMembers(session: Session, teamId: string): Player[] {
  return session.players.filter((player) => player.teamId === teamId);
}

function requireStatus(session: Session, allowed: SessionStatus[], action: string): void {
  if (!allowed.includes(session.status)) {
    throw new DomainError(
      'INVALID_SESSION_STATE',
      `Cannot ${action} a session in state ${session.status}`,
    );
  }
}

export function teamHasRoom(session: Session, teamId: string): boolean {
  return teamMembers(session, teamId).length < session.maxTeamSize;
}

function requireCapacity(session: Session, teamId: string): void {
  if (!teamHasRoom(session, teamId)) {
    throw new DomainError('TEAM_FULL', `Team ${teamId} already has ${session.maxTeamSize} players`);
  }
}

function requireTeam(session: Session, teamId: string): void {
  if (!session.teams.some((team) => team.id === teamId)) {
    throw new DomainError('TEAM_NOT_FOUND', `Team ${teamId} not found`);
  }
}
