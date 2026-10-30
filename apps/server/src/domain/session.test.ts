import { describe, expect, it } from 'vitest';
import { DomainError } from './errors.js';
import {
  assignPlayerToTeam,
  createSession,
  elapsedActiveMs,
  endSession,
  extendSession,
  isAcceptingAnswers,
  joinPlayer,
  pauseSession,
  remainingMs,
  resumeSession,
  startSession,
  syncSession,
  teamMembers,
  type Session,
} from './session.js';

const MINUTE = 60_000;

function lobby(): Session {
  return createSession({
    id: 's1',
    pin: '123456',
    durationMs: 60 * MINUTE,
    teams: [
      { id: 't1', name: 'Foxes' },
      { id: 't2', name: 'Wolves' },
    ],
  });
}

describe('createSession', () => {
  it('starts in LOBBY with full time remaining', () => {
    const session = lobby();

    expect(session.status).toBe('LOBBY');
    expect(remainingMs(session, 0)).toBe(60 * MINUTE);
  });

  it('rejects invalid input', () => {
    expect(() =>
      createSession({ id: 's', pin: '1', durationMs: 0, teams: [{ id: 't', name: 'T' }] }),
    ).toThrow(DomainError);
    expect(() => createSession({ id: 's', pin: '1', durationMs: MINUTE, maxTeamSize: 0 })).toThrow(
      DomainError,
    );
    expect(() => createSession({ id: 's', pin: '1', durationMs: MINUTE, maxTeamSize: 21 })).toThrow(
      DomainError,
    );
  });

  it('starts with an empty lobby: teams are created by the players later', () => {
    const session = createSession({ id: 's', pin: '1', durationMs: MINUTE });

    expect(session.teams).toEqual([]);
    expect(session.maxTeamSize).toBe(4);
    expect(session.teamSelection).toBe('PLAYERS');
  });
});

describe('timing', () => {
  it('counts time only while running', () => {
    let session = startSession(lobby(), 1_000);
    expect(remainingMs(session, 1_000 + 10 * MINUTE)).toBe(50 * MINUTE);

    session = pauseSession(session, 1_000 + 10 * MINUTE);
    expect(remainingMs(session, 1_000 + 30 * MINUTE)).toBe(50 * MINUTE);

    session = resumeSession(session, 1_000 + 30 * MINUTE);
    expect(remainingMs(session, 1_000 + 35 * MINUTE)).toBe(45 * MINUTE);
  });

  it('keeps active time frozen while paused', () => {
    let session = startSession(lobby(), 0);
    session = pauseSession(session, 5 * MINUTE);

    expect(elapsedActiveMs(session, 20 * MINUTE)).toBe(5 * MINUTE);
  });

  it('extends the deadline', () => {
    let session = startSession(lobby(), 0);
    session = extendSession(session, 10 * MINUTE, 20 * MINUTE);

    expect(remainingMs(session, 20 * MINUTE)).toBe(50 * MINUTE);
  });

  it('can extend a paused session', () => {
    let session = pauseSession(startSession(lobby(), 0), 5 * MINUTE);
    session = extendSession(session, 5 * MINUTE, 6 * MINUTE);

    expect(remainingMs(session, 6 * MINUTE)).toBe(60 * MINUTE);
  });
});

describe('expiry', () => {
  it('finishes when time is up', () => {
    const session = startSession(lobby(), 0);

    expect(syncSession(session, 59 * MINUTE).status).toBe('RUNNING');
    const finished = syncSession(session, 60 * MINUTE);
    expect(finished.status).toBe('FINISHED');
    expect(remainingMs(finished, 90 * MINUTE)).toBe(0);
  });

  it('stops accepting answers after the deadline', () => {
    const session = startSession(lobby(), 0);

    expect(isAcceptingAnswers(session, MINUTE)).toBe(true);
    expect(isAcceptingAnswers(session, 61 * MINUTE)).toBe(false);
  });

  it('does not accept answers while paused', () => {
    const session = pauseSession(startSession(lobby(), 0), MINUTE);

    expect(isAcceptingAnswers(session, 2 * MINUTE)).toBe(false);
  });

  it('cannot extend after the session finished', () => {
    const finished = endSession(startSession(lobby(), 0), 10 * MINUTE);

    expect(() => extendSession(finished, MINUTE, 11 * MINUTE)).toThrow(DomainError);
  });
});

describe('state transitions', () => {
  it('rejects invalid transitions', () => {
    const running = startSession(lobby(), 0);

    expect(() => startSession(running, 1)).toThrow(DomainError);
    expect(() => resumeSession(running, 1)).toThrow(DomainError);
    expect(() => pauseSession(lobby(), 1)).toThrow(DomainError);
  });

  it('ends a session early and freezes the elapsed time', () => {
    const finished = endSession(startSession(lobby(), 0), 10 * MINUTE);

    expect(finished.status).toBe('FINISHED');
    expect(remainingMs(finished, 50 * MINUTE)).toBe(50 * MINUTE);
  });
});

describe('players and teams', () => {
  it('lets players join and switch teams', () => {
    let session = joinPlayer(lobby(), { id: 'p1', name: 'Marek', teamId: 't1' });
    session = joinPlayer(session, { id: 'p2', name: 'Jana', teamId: null });
    session = assignPlayerToTeam(session, 'p2', 't1');
    session = assignPlayerToTeam(session, 'p1', 't2');

    expect(teamMembers(session, 't1').map((p) => p.name)).toEqual(['Jana']);
    expect(teamMembers(session, 't2').map((p) => p.name)).toEqual(['Marek']);
  });

  it('rejects unknown teams and players', () => {
    const session = joinPlayer(lobby(), { id: 'p1', name: 'Marek', teamId: null });

    expect(() => assignPlayerToTeam(session, 'p1', 'nope')).toThrow(DomainError);
    expect(() => assignPlayerToTeam(session, 'nope', 't1')).toThrow(DomainError);
  });

  it('does not allow joining a finished session', () => {
    const finished = endSession(lobby(), 0);

    expect(() => joinPlayer(finished, { id: 'p1', name: 'Marek', teamId: null })).toThrow(
      DomainError,
    );
  });
});
