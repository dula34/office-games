import { describe, expect, it } from 'vitest';
import { createTestApp } from '../testing/testKit.js';

async function lobbyWith(
  options: { maxTeamSize?: number; teamSelection?: 'PLAYERS' | 'AUTO' } = {},
) {
  const app = createTestApp();
  const session = await app.sessionService.createSession({ durationMinutes: 60, ...options });
  const join = (name: string, extra: { teamId?: string; createTeam?: { name?: string } } = {}) =>
    app.sessionService.joinSession({ pin: session.pin, name, ...extra });
  return { app, session, join };
}

describe('players creating and choosing teams', () => {
  it('lets a player create a team while joining, with a given or generated name', async () => {
    const { join } = await lobbyWith();

    await join('Marek', { createTeam: { name: ' Kódoví Vlci ' } });
    const generated = await join('Jana', { createTeam: {} });

    expect(generated.session.teams.map((team) => team.name)).toEqual(['Kódoví Vlci', 'Auto 2']);
    expect(generated.player.teamId).toBe(generated.session.teams[1]!.id);
  });

  it('lets later players join an existing team until it is full', async () => {
    const { join } = await lobbyWith({ maxTeamSize: 2 });
    const first = await join('A', { createTeam: { name: 'Foxes' } });
    const teamId = first.player.teamId as string;

    const second = await join('B', { teamId });

    expect(second.player.teamId).toBe(teamId);
    await expect(join('C', { teamId })).rejects.toMatchObject({ code: 'TEAM_FULL' });
  });

  it('rejects a duplicate team name', async () => {
    const { join } = await lobbyWith();
    await join('A', { createTeam: { name: 'Foxes' } });

    await expect(join('B', { createTeam: { name: 'foxes' } })).rejects.toMatchObject({
      code: 'TEAM_NAME_TAKEN',
    });
  });

  it('lets an unassigned player create a team later', async () => {
    const { app, session, join } = await lobbyWith();
    const { player } = await join('Marek');

    const updated = await app.sessionService.createTeam(session.id, player.id, 'Orly');

    expect(updated.players[0]?.teamId).toBe(updated.teams[0]?.id);
  });

  it('removes a team from the lobby once its last member leaves', async () => {
    const { app, session, join } = await lobbyWith();
    const { player } = await join('Marek', { createTeam: { name: 'Foxes' } });

    const after = await app.sessionService.leave(session.id, player.id);

    expect(after.teams).toEqual([]);
  });
});

describe('starting the game', () => {
  it('places players without a team and drops empty teams', async () => {
    const { app, session, join } = await lobbyWith({ maxTeamSize: 3 });
    await join('A', { createTeam: { name: 'Foxes' } });
    await join('B');
    await join('C');
    await join('D');

    const started = await app.sessionService.start(session.id);

    expect(started.status).toBe('RUNNING');
    expect(started.players.every((player) => player.teamId !== null)).toBe(true);
    expect(started.teams).toHaveLength(2);
  });

  it('can start without any player, and everyone joining afterwards is placed into a team', async () => {
    const { app, session, join } = await lobbyWith({ maxTeamSize: 2, teamSelection: 'AUTO' });

    const started = await app.sessionService.start(session.id);
    expect(started).toMatchObject({ status: 'RUNNING', teams: [], players: [] });

    for (const name of ['A', 'B', 'C']) {
      const joined = await join(name);
      expect(joined.player.teamId).not.toBeNull();
    }
    const host = await app.sessionService.getHostView(session.id);
    expect(host.teams.map((team) => team.memberCount).sort()).toEqual([1, 2]);
  });

  it('places a player who joins after the start into a team immediately', async () => {
    const { app, session, join } = await lobbyWith({ maxTeamSize: 2 });
    await join('A', { createTeam: { name: 'Foxes' } });
    await app.sessionService.start(session.id);

    const late = await join('B');

    expect(late.player.teamId).toBe(late.session.teams[0]!.id);
  });
});

describe('automatic mode', () => {
  it('forms balanced teams at the start and does not let players choose', async () => {
    const { app, session, join } = await lobbyWith({ maxTeamSize: 4, teamSelection: 'AUTO' });
    for (let i = 1; i <= 7; i++) await join(`P${i}`);

    await expect(join('Eve', { createTeam: {} })).rejects.toMatchObject({
      code: 'TEAM_SELECTION_DISABLED',
    });
    await expect(
      app.sessionService.chooseTeam(session.id, 'whoever', 'team'),
    ).rejects.toMatchObject({ code: 'TEAM_SELECTION_DISABLED' });

    const started = await app.sessionService.start(session.id);
    const sizes = started.teams.map(
      (team) => started.players.filter((p) => p.teamId === team.id).length,
    );
    expect(sizes.sort()).toEqual([3, 4]);
  });

  it('still lets the host move players', async () => {
    const { app, session, join } = await lobbyWith({ maxTeamSize: 2, teamSelection: 'AUTO' });
    for (const name of ['A', 'B', 'C']) await join(name);
    const started = await app.sessionService.start(session.id);
    const sizeOf = (teamId: string) => started.players.filter((p) => p.teamId === teamId).length;
    const [big, small] = [...started.teams].sort((a, b) => sizeOf(b.id) - sizeOf(a.id)) as [
      (typeof started.teams)[0],
      (typeof started.teams)[0],
    ];
    const mover = started.players.find((player) => player.teamId === big.id)!;

    const after = await app.sessionService.chooseTeam(session.id, mover.id, small.id, true);

    expect(after.players.find((player) => player.id === mover.id)?.teamId).toBe(small.id);
  });
});

describe('player state and overview', () => {
  it('reports the lobby situation to a waiting player', async () => {
    const { app, session, join } = await lobbyWith({ maxTeamSize: 3 });
    await join('A', { createTeam: { name: 'Foxes' } });
    const { player } = await join('Waiting');

    const state = await app.sessionService.getPlayerState(session.id, player.id);
    const overview = await app.sessionService.getOverview(session.id);

    expect(state).toMatchObject({ status: 'LOBBY', maxTeamSize: 3, teamSelection: 'PLAYERS' });
    expect(state.player.teamId).toBeNull();
    expect(state.teams).toEqual([expect.objectContaining({ name: 'Foxes', memberCount: 1 })]);
    expect(overview.unassignedCount).toBe(1);
    await expect(app.sessionService.getPlayerState(session.id, 'nope')).rejects.toMatchObject({
      code: 'PLAYER_NOT_FOUND',
    });
  });
});
