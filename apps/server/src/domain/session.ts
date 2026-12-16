import { BONUS_ATTEMPTS_DEFAULT, BONUS_ATTEMPTS_MAX, pickAvatar } from '@office-games/shared';
import type { QuestionCategory, SessionStatus, TeamSelection } from '@office-games/shared';
import { DomainError } from './errors.js';

export type { TeamSelection };

export const MAX_TEAM_SIZE_LIMIT = 20;
export const DEFAULT_TEAM_SIZE = 4;

export interface Team {
  id: string;
  name: string;
  avatar: string;
}

/** A team before it gets its avatar; the avatar is optional and falls back to a free one. */
export type NewTeam = Omit<Team, 'avatar'> & { avatar?: string };

export interface Player {
  id: string;
  name: string;
  teamId: string | null;
  /** Secret bearer token issued on join; never exposed in public or host views. */
  token?: string;
}

/**
 * Session time is tracked as "active time": it only advances while the session is RUNNING.
 * Question timers are expressed in active time too, so pausing freezes them automatically.
 */
export interface Session {
  id: string;
  pin: string;
  status: SessionStatus;
  /** Total session time; null means the session has no time limit and ends when the host ends it. */
  durationMs: number | null;
  elapsedBeforeRunMs: number;
  runningSince: number | null;
  teams: Team[];
  players: Player[];
  /** Most players allowed in one team; null means no limit. */
  maxTeamSize: number | null;
  /** PLAYERS: players create and pick teams. AUTO: the server forms teams at the start. */
  teamSelection: TeamSelection;
  /** When set, the public big screen hides scores and order until the session finishes. */
  leaderboardHidden: boolean;
  /** When set, the big screen keeps the join QR code visible while the game runs. */
  joinQrVisible: boolean;
  /** Questions per game for every game without its own limit; null means all of them. */
  questionLimit: number | null;
  /** Per-game overrides of questionLimit, keyed by game id. */
  gameLimits: Record<string, number>;
  /** Topics questions are drawn from; null means all of them. */
  categories: QuestionCategory[] | null;
  /** Ids of the games this session uses; null means every game. */
  enabledGames: string[] | null;
  /** Questions chosen for each game when the session started (null before the start). */
  decks: Record<string, string[]> | null;
  /** Bonus game attempts per team once all games are done; 0 means no bonus game. */
  bonusAttempts: number;
}

export interface CreateSessionInput {
  id: string;
  pin: string;
  durationMs: number | null;
  teams?: NewTeam[];
  /** Undefined: the default size; null: no limit. */
  maxTeamSize?: number | null;
  teamSelection?: TeamSelection;
  questionLimit?: number | null;
  gameLimits?: Record<string, number>;
  categories?: QuestionCategory[] | null;
  enabledGames?: string[] | null;
  joinQrVisible?: boolean;
  bonusAttempts?: number;
}

export function createSession(input: CreateSessionInput): Session {
  if (input.durationMs !== null && input.durationMs <= 0) {
    throw new DomainError('INVALID_ARGUMENT', 'Session duration must be positive');
  }
  const maxTeamSize = input.maxTeamSize === undefined ? DEFAULT_TEAM_SIZE : input.maxTeamSize;
  if (
    maxTeamSize !== null &&
    (!Number.isInteger(maxTeamSize) || maxTeamSize < 1 || maxTeamSize > MAX_TEAM_SIZE_LIMIT)
  ) {
    throw new DomainError(
      'INVALID_ARGUMENT',
      `Team size must be between 1 and ${MAX_TEAM_SIZE_LIMIT}`,
    );
  }
  if (input.teamSelection === 'AUTO' && maxTeamSize === null) {
    throw new DomainError('INVALID_ARGUMENT', 'Automatic teams need a maximum team size');
  }
  const bonusAttempts = input.bonusAttempts ?? BONUS_ATTEMPTS_DEFAULT;
  if (!Number.isInteger(bonusAttempts) || bonusAttempts < 0 || bonusAttempts > BONUS_ATTEMPTS_MAX) {
    throw new DomainError(
      'INVALID_ARGUMENT',
      `Bonus attempts must be between 0 and ${BONUS_ATTEMPTS_MAX}`,
    );
  }
  return {
    id: input.id,
    pin: input.pin,
    status: 'LOBBY',
    durationMs: input.durationMs,
    elapsedBeforeRunMs: 0,
    runningSince: null,
    teams: (input.teams ?? []).reduce<Team[]>(
      (teams, team) => [
        ...teams,
        {
          ...team,
          avatar: pickAvatar(
            teams.map((t) => t.avatar),
            team.avatar,
          ),
        },
      ],
      [],
    ),
    players: [],
    maxTeamSize,
    teamSelection: input.teamSelection ?? 'PLAYERS',
    leaderboardHidden: false,
    joinQrVisible: input.joinQrVisible ?? false,
    questionLimit: input.questionLimit ?? null,
    gameLimits: input.gameLimits ?? {},
    categories: input.categories ?? null,
    enabledGames: input.enabledGames ?? null,
    decks: null,
    bonusAttempts,
  };
}

export function elapsedActiveMs(session: Session, now: number): number {
  const running = session.runningSince === null ? 0 : Math.max(0, now - session.runningSince);
  const elapsed = session.elapsedBeforeRunMs + running;
  return session.durationMs === null ? elapsed : Math.min(session.durationMs, elapsed);
}

/** Time left, or null when the session has no time limit. */
export function remainingMs(session: Session, now: number): number | null {
  return session.durationMs === null ? null : session.durationMs - elapsedActiveMs(session, now);
}

/** Moves a RUNNING session to FINISHED once its time is up. */
export function syncSession(session: Session, now: number): Session {
  const left = remainingMs(session, now);
  if (session.status !== 'RUNNING' || left === null || left > 0) return session;
  return {
    ...session,
    status: 'FINISHED',
    elapsedBeforeRunMs: session.durationMs as number,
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
  if (current.durationMs === null) {
    throw new DomainError('INVALID_ARGUMENT', 'A session without a time limit cannot be extended');
  }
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

export function setJoinQrVisible(session: Session, visible: boolean): Session {
  return { ...session, joinQrVisible: visible };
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
  return session.maxTeamSize === null || teamMembers(session, teamId).length < session.maxTeamSize;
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
