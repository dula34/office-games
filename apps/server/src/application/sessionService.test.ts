import { describe, expect, it } from 'vitest';
import { DomainError } from '../domain/errors.js';
import { MINUTE, createTestApp, startedSession } from '../testing/testKit.js';

describe('SessionService', () => {
  it('creates a lobby session with a PIN and teams', async () => {
    const app = createTestApp();
    const session = await app.sessionService.createSession({
      durationMinutes: 60,
      teamNames: ['Foxes', ' Wolves '],
    });

    expect(session.status).toBe('LOBBY');
    expect(session.pin).toHaveLength(6);
    expect(session.teams.map((team) => team.name)).toEqual(['Foxes', 'Wolves']);
  });

  it('allows a duration shorter than the recommended play time', async () => {
    const app = createTestApp();

    await expect(
      app.sessionService.createSession({ durationMinutes: 1, teamNames: [] }),
    ).resolves.toBeDefined();
  });

  it('gives every team its own avatar and honours a free choice', async () => {
    const app = createTestApp();
    const session = await app.sessionService.createSession({
      durationMinutes: 60,
      teamNames: ['A', 'B'],
    });
    expect(session.teams.map((team) => team.avatar)).toEqual(['fox', 'wolf']);

    const { session: joined } = await app.sessionService.joinSession({
      pin: session.pin,
      name: 'Marek',
      createTeam: { name: 'C', avatar: 'owl' },
    });
    const taken = await app.sessionService.joinSession({
      pin: session.pin,
      name: 'Eva',
      createTeam: { name: 'D', avatar: 'owl' },
    });

    expect(joined.teams.find((team) => team.name === 'C')?.avatar).toBe('owl');
    expect(taken.session.teams.find((team) => team.name === 'D')?.avatar).toBe('bear');
  });

  it('lets players join by PIN and rejoin with their device token', async () => {
    const app = createTestApp();
    const session = await app.sessionService.createSession({
      durationMinutes: 60,
      teamNames: ['A'],
    });

    const first = await app.sessionService.joinSession({ pin: session.pin, name: 'Marek' });
    const again = await app.sessionService.joinSession({
      pin: session.pin,
      name: 'Marek',
      playerId: first.player.id,
    });

    expect(again.player.id).toBe(first.player.id);
    expect(again.session.players).toHaveLength(1);
  });

  it('rejects an unknown PIN and invalid names', async () => {
    const app = createTestApp();
    const session = await app.sessionService.createSession({
      durationMinutes: 60,
      teamNames: ['A'],
    });

    await expect(
      app.sessionService.joinSession({ pin: '000000', name: 'X' }),
    ).rejects.toMatchObject({
      code: 'SESSION_NOT_FOUND',
    });
    await expect(
      app.sessionService.joinSession({ pin: session.pin, name: '  ' }),
    ).rejects.toBeInstanceOf(DomainError);
  });

  it('lets a player pick a team', async () => {
    const app = createTestApp();
    const ctx = await startedSession(app);

    const session = await app.sessionService.chooseTeam(ctx.sessionId, ctx.marek.id, ctx.wolves.id);

    expect(session.players.find((p) => p.id === ctx.marek.id)?.teamId).toBe(ctx.wolves.id);
  });

  it('pauses, resumes and extends the session timer', async () => {
    const app = createTestApp();
    const ctx = await startedSession(app);

    app.clock.advance(10 * MINUTE);
    await app.sessionService.pause(ctx.sessionId);
    app.clock.advance(30 * MINUTE);
    expect((await app.sessionService.getOverview(ctx.sessionId)).remainingMs).toBe(50 * MINUTE);

    await app.sessionService.resume(ctx.sessionId);
    await app.sessionService.extend(ctx.sessionId, 5);
    app.clock.advance(5 * MINUTE);
    expect((await app.sessionService.getOverview(ctx.sessionId)).remainingMs).toBe(50 * MINUTE);
  });

  it('finishes automatically when time runs out', async () => {
    const app = createTestApp();
    const ctx = await startedSession(app);

    app.clock.advance(61 * MINUTE);
    const overview = await app.sessionService.getOverview(ctx.sessionId);

    expect(overview.status).toBe('FINISHED');
    expect(overview.remainingMs).toBe(0);
    expect(app.events.events.some((e) => e.type === 'session.changed')).toBe(true);
  });

  it('ends the session manually', async () => {
    const app = createTestApp();
    const ctx = await startedSession(app);

    const ended = await app.sessionService.end(ctx.sessionId);

    expect(ended.status).toBe('FINISHED');
    await expect(app.sessionService.pause(ctx.sessionId)).rejects.toMatchObject({
      code: 'INVALID_SESSION_STATE',
    });
  });
});
