import { describe, expect, it } from 'vitest';
import { createHttpTestApp } from '../../testing/httpTestKit.js';
import { startedSession } from '../../testing/testKit.js';

describe('host routes', () => {
  it('requires a host token for the host view and visibility toggle', async () => {
    const { app } = createHttpTestApp();

    expect((await app.inject({ method: 'GET', url: '/api/sessions/x/host' })).statusCode).toBe(401);
    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/api/sessions/x/leaderboard-visibility',
          payload: { hidden: true },
        })
      ).statusCode,
    ).toBe(401);
  });

  it('returns the host view and lets the host hide the public leaderboard', async () => {
    const kit = createHttpTestApp();
    const ctx = await startedSession(kit);
    const headers = await kit.loginHost();

    const host = await kit.app.inject({
      method: 'GET',
      url: `/api/sessions/${ctx.sessionId}/host`,
      headers,
    });
    expect(host.json()).toMatchObject({
      pin: ctx.pin,
      players: [{ name: 'Marek' }, { name: 'Jana' }],
    });

    await kit.app.inject({
      method: 'POST',
      url: `/api/sessions/${ctx.sessionId}/leaderboard-visibility`,
      headers,
      payload: { hidden: true },
    });
    const display = await kit.app.inject({ method: 'GET', url: `/api/display/${ctx.pin}` });
    const hostHidden = await kit.app.inject({
      method: 'GET',
      url: `/api/sessions/${ctx.sessionId}/host`,
      headers,
    });

    expect(display.json()).toMatchObject({ leaderboardHidden: true });
    expect(hostHidden.json()).toMatchObject({ leaderboardHidden: true });
  });
});

describe('leaving', () => {
  it('lets a player leave and the host remove a player', async () => {
    const kit = createHttpTestApp();
    const ctx = await startedSession(kit);
    const headers = await kit.loginHost();

    const left = await kit.app.inject({
      method: 'POST',
      url: `/api/sessions/${ctx.sessionId}/leave`,
      headers: { 'x-player-token': ctx.marek.token as string },
      payload: { playerId: ctx.marek.id },
    });
    expect(left.json().players.map((p: { name: string }) => p.name)).toEqual(['Jana']);

    const denied = await kit.app.inject({
      method: 'POST',
      url: `/api/sessions/${ctx.sessionId}/players/${ctx.jana.id}/remove`,
    });
    expect(denied.statusCode).toBe(401);

    const removed = await kit.app.inject({
      method: 'POST',
      url: `/api/sessions/${ctx.sessionId}/players/${ctx.jana.id}/remove`,
      headers,
    });
    expect(removed.json().players).toEqual([]);
  });
});

describe('join QR toggle', () => {
  it('needs the host token and is visible on the public display view', async () => {
    const kit = createHttpTestApp();
    const ctx = await startedSession(kit);
    const url = `/api/sessions/${ctx.sessionId}/join-qr`;

    expect(
      (await kit.app.inject({ method: 'POST', url, payload: { visible: true } })).statusCode,
    ).toBe(401);
    await kit.app.inject({
      method: 'POST',
      url,
      headers: await kit.loginHost(),
      payload: { visible: true },
    });

    const display = await kit.app.inject({ method: 'GET', url: `/api/display/${ctx.pin}` });
    expect(display.json()).toMatchObject({ joinQrVisible: true });
  });
});
