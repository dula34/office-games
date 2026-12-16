import { DomainError } from './errors.js';
import type { IdGenerator, Randomizer } from './ports.js';
import { pickAvatar } from '@office-games/shared';
import {
  assignPlayerToTeam,
  teamHasRoom,
  teamMembers,
  type NewTeam,
  type Session,
} from './session.js';

export const MAX_TEAMS = 30;

export interface TeamFormationDeps {
  random: Randomizer;
  ids: Pick<IdGenerator, 'newId'>;
}

function canChangeTeams(session: Session): boolean {
  return session.status !== 'FINISHED';
}

/** Adds a team; names must be unique (ignoring case) and the number of teams is capped. */
export function addTeam(session: Session, newTeam: NewTeam): Session {
  if (!canChangeTeams(session)) {
    throw new DomainError(
      'INVALID_SESSION_STATE',
      'Teams cannot change after the session finished',
    );
  }
  if (session.teams.length >= MAX_TEAMS) {
    throw new DomainError('TEAM_LIMIT_REACHED', `At most ${MAX_TEAMS} teams are allowed`);
  }
  const team = {
    ...newTeam,
    avatar: pickAvatar(
      session.teams.map((existing) => existing.avatar),
      newTeam.avatar,
    ),
  };
  const taken = session.teams.some((existing) => same(existing.name, team.name));
  if (taken) throw new DomainError('TEAM_NAME_TAKEN', `Team name "${team.name}" is already used`);
  return { ...session, teams: [...session.teams, team] };
}

/** Creates a team and moves the player into it. */
export function createTeamForPlayer(session: Session, playerId: string, team: NewTeam): Session {
  return assignPlayerToTeam(addTeam(session, team), playerId, team.id);
}

/** Drops teams nobody joined (used when the session starts). */
export function removeEmptyTeams(session: Session): Session {
  return {
    ...session,
    teams: session.teams.filter((team) => teamMembers(session, team.id).length > 0),
  };
}

/**
 * Places every player without a team: into the smallest team with room, or into a new team when all
 * are full. In AUTO mode an empty lobby gets balanced teams up front so sizes differ by at most one.
 */
export function formTeams(
  session: Session,
  deps: TeamFormationDeps,
  options: { pruneEmpty: boolean },
): Session {
  const waiting = deps.random.shuffle(session.players.filter((player) => player.teamId === null));
  let current = session;

  if (
    session.teamSelection === 'AUTO' &&
    session.maxTeamSize !== null &&
    session.teams.length === 0 &&
    waiting.length > 0
  ) {
    const count = Math.ceil(waiting.length / session.maxTeamSize);
    for (let i = 0; i < count; i++) current = addTeam(current, newTeam(current, deps));
  }

  for (const player of waiting) {
    const open = current.teams
      .filter((team) => teamHasRoom(current, team.id))
      .sort((a, b) => teamMembers(current, a.id).length - teamMembers(current, b.id).length);
    const target = open[0] ?? newTeam(current, deps);
    if (!open[0]) current = addTeam(current, target);
    current = assignPlayerToTeam(current, player.id, target.id);
  }

  return options.pruneEmpty ? removeEmptyTeams(current) : current;
}

function newTeam(session: Session, deps: TeamFormationDeps): NewTeam {
  const name = deps.random.teamName(session.teams.map((team) => team.name));
  return { id: deps.ids.newId(), name };
}

function same(a: string, b: string): boolean {
  return a.trim().toLocaleLowerCase('sk') === b.trim().toLocaleLowerCase('sk');
}
