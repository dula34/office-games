import { describe, expect, it } from 'vitest';
import { createHttpTestApp } from '../../testing/httpTestKit.js';

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

describe('team routes', () => {
  it('lets players create a team on joining, see the lobby state and start with unassigned players', async () => {
    const { app, loginHost } = createHttpTestApp();
    const headers = await loginHost();
    const post = async (url: string, payload?: object, h: Record<string, string> = {}) => {
      const response = await app.inject({ method: 'POST', url, payload, headers: h });
      return { status: response.statusCode, body: response.json() as Json };
    };

    const created = await post('/api/sessions', { durationMinutes: 60, maxTeamSize: 2 }, headers);
    expect(created.body).toMatchObject({ maxTeamSize: 2, teamSelection: 'PLAYERS', teams: [] });
    const { id, pin } = created.body;

    const first = await post('/api/join', { pin, name: 'Marek', createTeam: { name: 'Foxes' } });
    expect(first.body.session.teams.map((t: Json) => t.name)).toEqual(['Foxes']);
    const waiting = await post('/api/join', { pin, name: 'Jana' });
    expect(waiting.body.player.teamId).toBeNull();
    const waitingHeaders = { 'x-player-token': waiting.body.playerToken as string };

    const state = await app.inject({
      method: 'GET',
      url: `/api/sessions/${id}/players/${waiting.body.player.id}`,
      headers: waitingHeaders,
    });
    expect(state.json()).toMatchObject({ status: 'LOBBY', maxTeamSize: 2 });

    const own = await post(
      `/api/sessions/${id}/teams`,
      { playerId: waiting.body.player.id, name: 'Wolves' },
      waitingHeaders,
    );
    expect(own.body.teams.map((t: Json) => t.name)).toEqual(['Foxes', 'Wolves']);

    const full = await post('/api/join', {
      pin,
      name: 'Peter',
      teamId: first.body.session.teams[0].id,
    });
    const overfull = await post('/api/join', {
      pin,
      name: 'Zuzka',
      teamId: first.body.session.teams[0].id,
    });
    expect(full.status).toBe(200);
    expect(overfull.status).toBe(409);
    expect(overfull.body.error).toBe('TEAM_FULL');
  });

  it('starts an empty game and lets players join it afterwards', async () => {
    const { app, loginHost } = createHttpTestApp();
    const headers = await loginHost();
    const created = await app.inject({
      method: 'POST',
      url: '/api/sessions',
      headers,
      payload: { durationMinutes: 60, teamSelection: 'AUTO' },
    });

    const start = await app.inject({
      method: 'POST',
      url: `/api/sessions/${created.json().id}/start`,
      headers,
    });

    expect(start.statusCode).toBe(200);
    expect(start.json()).toMatchObject({ status: 'RUNNING', teams: [] });

    const join = await app.inject({
      method: 'POST',
      url: '/api/join',
      payload: { pin: created.json().pin, name: 'Late' },
    });
    expect(join.statusCode).toBe(200);
    expect(join.json().player.teamId).not.toBeNull();
  });
});
