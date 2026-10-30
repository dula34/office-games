import { describe, expect, it } from 'vitest';
import { DomainError } from './errors.js';
import { FakeRandomizer, SequentialIds } from '../testing/testKit.js';
import {
  assignPlayerToTeam,
  createSession,
  joinPlayer,
  startSession,
  teamMembers,
  type Session,
} from './session.js';
import { addTeam, createTeamForPlayer, formTeams, removeEmptyTeams } from './teamFormation.js';

const deps = () => ({ random: new FakeRandomizer(), ids: new SequentialIds() });

function lobby(
  options: { maxTeamSize?: number; teamSelection?: 'PLAYERS' | 'AUTO' } = {},
): Session {
  return createSession({ id: 's', pin: '1', durationMs: 60_000, ...options });
}

function withPlayers(session: Session, count: number): Session {
  let current = session;
  for (let i = 1; i <= count; i++) {
    current = joinPlayer(current, { id: `p${i}`, name: `Player ${i}`, teamId: null });
  }
  return current;
}

describe('addTeam', () => {
  it('rejects duplicate names regardless of case', () => {
    const session = addTeam(lobby(), { id: 't1', name: 'Foxes' });

    expect(() => addTeam(session, { id: 't2', name: ' foxes ' })).toThrow(
      expect.objectContaining({ code: 'TEAM_NAME_TAKEN' }),
    );
  });

  it('caps the number of teams', () => {
    let session = lobby();
    for (let i = 0; i < 30; i++) session = addTeam(session, { id: `t${i}`, name: `Team ${i}` });

    expect(() => addTeam(session, { id: 'x', name: 'One more' })).toThrow(
      expect.objectContaining({ code: 'TEAM_LIMIT_REACHED' }),
    );
  });
});

describe('team capacity', () => {
  it('refuses to put a fifth player into a team of four', () => {
    let session = withPlayers(lobby({ maxTeamSize: 4 }), 5);
    session = createTeamForPlayer(session, 'p1', { id: 't1', name: 'Foxes' });
    for (const id of ['p2', 'p3', 'p4']) session = assignPlayerToTeam(session, id, 't1');

    expect(teamMembers(session, 't1')).toHaveLength(4);
    expect(() => assignPlayerToTeam(session, 'p5', 't1')).toThrow(
      expect.objectContaining({ code: 'TEAM_FULL' }),
    );
    expect(() => joinPlayer(session, { id: 'p6', name: 'X', teamId: 't1' })).toThrow(DomainError);
  });

  it('lets a member "move" to their own full team without error', () => {
    let session = withPlayers(lobby({ maxTeamSize: 1 }), 1);
    session = createTeamForPlayer(session, 'p1', { id: 't1', name: 'Solo' });

    expect(() => assignPlayerToTeam(session, 'p1', 't1')).not.toThrow();
  });
});

describe('formTeams', () => {
  it('fills the smallest team with room and opens a new team when all are full', () => {
    let session = withPlayers(lobby({ maxTeamSize: 2 }), 5);
    session = createTeamForPlayer(session, 'p1', { id: 't1', name: 'Foxes' });
    session = assignPlayerToTeam(session, 'p2', 't1');

    const formed = formTeams(session, deps(), { pruneEmpty: true });

    expect(formed.players.every((player) => player.teamId !== null)).toBe(true);
    expect(formed.teams).toHaveLength(3);
    expect(formed.teams.map((team) => teamMembers(formed, team.id).length).sort()).toEqual([
      1, 2, 2,
    ]);
  });

  it('builds balanced teams up front in AUTO mode', () => {
    const session = withPlayers(lobby({ maxTeamSize: 4, teamSelection: 'AUTO' }), 9);

    const formed = formTeams(session, deps(), { pruneEmpty: true });

    expect(formed.teams).toHaveLength(3);
    expect(formed.teams.map((team) => teamMembers(formed, team.id).length)).toEqual([3, 3, 3]);
  });

  it('removes teams nobody joined when asked to', () => {
    let session = withPlayers(lobby(), 1);
    session = addTeam(session, { id: 'empty', name: 'Nobody' });
    session = addTeam(session, { id: 'busy', name: 'Busy' });
    session = assignPlayerToTeam(session, 'p1', 'busy');

    expect(removeEmptyTeams(session).teams.map((team) => team.id)).toEqual(['busy']);
    expect(formTeams(session, deps(), { pruneEmpty: false }).teams).toHaveLength(2);
  });

  it('places a late joiner after the start without dropping existing teams', () => {
    let session = withPlayers(lobby({ maxTeamSize: 2 }), 1);
    session = startSession(formTeams(session, deps(), { pruneEmpty: true }), 0);
    session = joinPlayer(session, { id: 'late', name: 'Late', teamId: null });

    const placed = formTeams(session, deps(), { pruneEmpty: false });

    expect(placed.teams).toHaveLength(1);
    expect(placed.players.find((player) => player.id === 'late')?.teamId).toBe(placed.teams[0]!.id);
  });
});
