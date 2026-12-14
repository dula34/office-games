import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { loadConfig } from './config.js';
import { createServer, type Server } from './server.js';

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const PLAYERS = 30;
const TEAMS = 6;

describe('server resilience', () => {
  let directory: string;
  let server: Server | null = null;
  let base = '';

  const config = () => ({
    ...loadConfig({}),
    port: 0,
    hostPassword: 'secret',
    databaseFile: join(directory, 'game.sqlite'),
    sweepIntervalMs: 50,
    inactiveSessionMs: 0,
    finishedRetentionMs: 0,
    cleanupIntervalMs: 60_000,
    logLevel: 'silent',
  });

  async function boot() {
    server = await createServer(config());
    base = `http://127.0.0.1:${await server.start()}`;
  }

  async function api(
    method: string,
    path: string,
    body?: object,
    token?: string,
    playerToken?: string,
  ): Promise<Json> {
    const response = await fetch(base + path, {
      method,
      headers: {
        ...(body ? { 'content-type': 'application/json' } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(playerToken ? { 'x-player-token': playerToken } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    return { status: response.status, ...((await response.json()) as Json) };
  }

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'office-games-resilience-'));
  });

  afterEach(async () => {
    await server?.stop();
    server = null;
    await rm(directory, { recursive: true, force: true });
  });

  it('survives a restart: session, scores and the open question timer are kept', async () => {
    await boot();
    const { token } = await api('POST', '/api/host/login', { password: 'secret' });
    const session = await api('POST', '/api/sessions', {
      durationMinutes: 60,
      questionLimit: 5,
      teamNames: ['Foxes'],
    });
    expect(session.status).toBe(401);
    const created = await api(
      'POST',
      '/api/sessions',
      { durationMinutes: 60, questionLimit: 5, teamNames: ['Foxes'] },
      token,
    );
    const teamId = created.teams[0].id as string;
    const joined = await api('POST', '/api/join', { pin: created.pin, name: 'Marek', teamId });
    const playerToken = joined.playerToken as string;
    await api('POST', `/api/sessions/${created.id}/start`, undefined, token);

    const gameBase = `/api/sessions/${created.id}/teams/${teamId}/games/emoji-quiz`;
    const opened = await api('POST', `${gameBase}/open`, undefined, undefined, playerToken);
    const firstId = opened.question.id as string;
    await api('POST', `${gameBase}/questions/${firstId}/open`, undefined, undefined, playerToken);
    const answered = await api(
      'POST',
      `${gameBase}/questions/${firstId}/answer`,
      { playerId: joined.player.id, answer: { type: 'choice', index: 0 } },
      undefined,
      playerToken,
    );
    const secondId = (await api('GET', gameBase, undefined, undefined, playerToken)).question
      .id as string;
    await api('POST', `${gameBase}/questions/${secondId}/open`, undefined, undefined, playerToken);

    await server!.stop();
    await boot();

    const dashboard = await api(
      'GET',
      `/api/sessions/${created.id}/teams/${teamId}/dashboard`,
      undefined,
      undefined,
      playerToken,
    );
    const game = await api('GET', gameBase, undefined, undefined, playerToken);
    expect(dashboard.score).toBe(answered.points);
    expect(dashboard.members).toEqual([{ id: joined.player.id, name: 'Marek' }]);
    expect(dashboard.sessionStatus).toBe('RUNNING');
    expect(game).toMatchObject({ answered: 1, question: { id: secondId, opened: true } });
    expect(game.lastResult.questionId).toBe(firstId);
  });

  it('lets a reconnecting device resubscribe and receive changes again', async () => {
    await boot();
    const { token } = await api('POST', '/api/host/login', { password: 'secret' });
    const created = await api(
      'POST',
      '/api/sessions',
      { durationMinutes: 60, questionLimit: 5, teamNames: ['A'] },
      token,
    );
    await api('POST', '/api/join', { pin: created.pin, name: 'Marek', createTeam: {} });
    const wsUrl = base.replace('http', 'ws') + '/ws';

    for (let attempt = 0; attempt < 2; attempt++) {
      const socket = new WebSocket(wsUrl);
      const messages: Json[] = [];
      socket.on('message', (raw) => messages.push(JSON.parse(raw.toString())));
      await new Promise((resolve) => socket.once('open', resolve));
      socket.send(JSON.stringify({ type: 'subscribe', sessionId: created.id }));
      await waitFor(() => messages.some((m) => m.type === 'subscribed'));

      await api(
        'POST',
        `/api/sessions/${created.id}/${attempt === 0 ? 'start' : 'pause'}`,
        undefined,
        token,
      );
      await waitFor(() => messages.some((m) => m.type === 'session.changed'));
      socket.terminate();
    }
  });

  it('handles 30 players on 6 teams answering concurrently without losing or doubling answers', async () => {
    await boot();
    const { token } = await api('POST', '/api/host/login', { password: 'secret' });
    const created = await api(
      'POST',
      '/api/sessions',
      {
        durationMinutes: 60,
        questionLimit: 5,
        maxTeamSize: 5,
        teamNames: Array.from({ length: TEAMS }, (_, i) => `Team ${i + 1}`),
      },
      token,
    );
    const teams = created.teams as { id: string }[];

    const players = await Promise.all(
      Array.from({ length: PLAYERS }, async (_, i) => {
        const teamId = teams[i % TEAMS]!.id;
        const joined = await api('POST', '/api/join', { pin: created.pin, name: `P${i}`, teamId });
        return {
          id: joined.player.id as string,
          token: joined.playerToken as string,
          teamId,
        };
      }),
    );
    await api('POST', `/api/sessions/${created.id}/start`, undefined, token);

    const started = Date.now();
    const results = await Promise.all(
      teams.map(async (team) => {
        const members = players.filter((player) => player.teamId === team.id);
        const leadToken = members[0]!.token;
        const gameBase = `/api/sessions/${created.id}/teams/${team.id}/games/general-knowledge`;
        const state = await api('POST', `${gameBase}/open`, undefined, undefined, leadToken);
        const questionId = state.question.id as string;
        await api(
          'POST',
          `${gameBase}/questions/${questionId}/open`,
          undefined,
          undefined,
          leadToken,
        );
        // Every member submits at the same moment; only the first may count.
        return Promise.all(
          members.map((member) =>
            api(
              'POST',
              `${gameBase}/questions/${questionId}/answer`,
              { playerId: member.id, answer: { type: 'choice', index: 1 } },
              undefined,
              member.token,
            ),
          ),
        );
      }),
    );

    for (const perTeam of results) {
      expect(perTeam.filter((response) => response.status === 200)).toHaveLength(1);
      expect(perTeam.filter((response) => response.status === 409)).toHaveLength(
        perTeam.length - 1,
      );
    }
    const overview = await api('GET', `/api/sessions/${created.id}/overview`, undefined, token);
    expect(overview.answeredTotal).toBe(TEAMS);
    expect(Date.now() - started).toBeLessThan(5000);
  });
});

async function waitFor(condition: () => boolean, timeoutMs = 3000): Promise<void> {
  const started = Date.now();
  while (!condition()) {
    if (Date.now() - started > timeoutMs) throw new Error('Timed out waiting for condition');
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}
