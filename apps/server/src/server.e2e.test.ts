import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import type { ServerMessage } from '@office-games/shared';
import { createServer, type Server } from './server.js';

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const quickGame = {
  id: 'quick',
  type: 'general-knowledge',
  title: 'Quick',
  questions: [
    {
      id: 'k1',
      answerType: 'choice',
      prompt: 'Pick B',
      options: ['A', 'B'],
      correctIndex: 1,
      explanation: 'B',
      timeLimitSec: 1,
    },
    {
      id: 'k2',
      answerType: 'boolean',
      prompt: 'True?',
      correct: true,
      explanation: '',
      timeLimitSec: 1,
    },
  ],
};

describe('server end to end', () => {
  let directory: string;
  let server: Server;
  let base: string;
  let wsUrl: string;
  const sockets: WebSocket[] = [];

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'office-games-e2e-'));
    await writeFile(join(directory, 'quick.json'), JSON.stringify(quickGame));
    server = await createServer({
      port: 0,
      hostPassword: 'secret',
      publicUrl: 'http://localhost',
      databaseFile: ':memory:',
      contentDirectory: directory,
      mediaDirectory: directory,
      sweepIntervalMs: 50,
      inactiveSessionMs: 0,
      finishedRetentionMs: 0,
      cleanupIntervalMs: 60_000,
      webDirectory: join(directory, 'no-web'),
      logLevel: 'silent',
      production: false,
      trustProxy: false,
    });
    const port = await server.start();
    base = `http://127.0.0.1:${port}`;
    wsUrl = `ws://127.0.0.1:${port}/ws`;
  });

  afterEach(async () => {
    sockets.forEach((socket) => socket.terminate());
    sockets.length = 0;
    await server.stop();
    await rm(directory, { recursive: true, force: true });
  });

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
        'content-type': 'application/json',
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(playerToken ? { 'x-player-token': playerToken } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    return (await response.json()) as Json;
  }

  async function subscribe(sessionId: string, teamId?: string) {
    const socket = new WebSocket(wsUrl);
    sockets.push(socket);
    const received: ServerMessage[] = [];
    socket.on('message', (raw) => received.push(JSON.parse(raw.toString()) as ServerMessage));
    await new Promise((resolve) => socket.once('open', resolve));
    socket.send(JSON.stringify({ type: 'subscribe', sessionId, teamId }));
    await waitFor(() => received.some((m) => m.type === 'subscribed'));
    received.length = 0;
    return received;
  }

  async function waitFor(condition: () => boolean, timeoutMs = 3000): Promise<void> {
    const started = Date.now();
    while (!condition()) {
      if (Date.now() - started > timeoutMs) throw new Error('Timed out waiting for condition');
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
  }

  async function startSession() {
    const { token } = await api('POST', '/api/host/login', { password: 'secret' });
    const session = await api(
      'POST',
      '/api/sessions',
      { durationMinutes: 60, teamNames: ['Foxes', 'Wolves'] },
      token,
    );
    const [foxes, wolves] = session.teams as { id: string }[];
    const joined = await api('POST', '/api/join', {
      pin: session.pin,
      name: 'Marek',
      teamId: foxes!.id,
    });
    await api('POST', `/api/sessions/${session.id}/start`, undefined, token);
    return {
      sessionId: session.id as string,
      pin: session.pin as string,
      foxesId: foxes!.id,
      wolvesId: wolves!.id,
      playerId: joined.player.id as string,
      playerToken: joined.playerToken as string,
      token: token as string,
    };
  }

  it('pushes progress changes only to the right devices', async () => {
    const ctx = await startSession();
    const foxesDevice = await subscribe(ctx.sessionId, ctx.foxesId);
    const wolvesDevice = await subscribe(ctx.sessionId, ctx.wolvesId);
    const bigScreen = await subscribe(ctx.sessionId);

    const teamBase = `/api/sessions/${ctx.sessionId}/teams/${ctx.foxesId}/games/quick`;
    const opened = await api('POST', `${teamBase}/open`, undefined, undefined, ctx.playerToken);
    // Every team gets the questions in its own order, so take whichever comes first.
    const first = opened.question as { id: string; answerType: string };
    const started = await api(
      'POST',
      `${teamBase}/questions/${first.id}/open`,
      undefined,
      undefined,
      ctx.playerToken,
    );
    const bIndex = ((started.question.options as string[] | undefined) ?? []).indexOf('B');
    const reveal = await api(
      'POST',
      `${teamBase}/questions/${first.id}/answer`,
      {
        playerId: ctx.playerId,
        answer:
          first.answerType === 'choice'
            ? { type: 'choice', index: bIndex }
            : { type: 'boolean', value: true },
      },
      undefined,
      ctx.playerToken,
    );

    expect(reveal.isCorrect).toBe(true);
    await waitFor(() => foxesDevice.some((m) => m.type === 'progress.changed'));
    await waitFor(() => bigScreen.some((m) => m.type === 'progress.changed'));
    expect(wolvesDevice.filter((m) => m.type === 'progress.changed')).toEqual([]);
  });

  it('expires a question by itself and notifies the team', async () => {
    const ctx = await startSession();
    const device = await subscribe(ctx.sessionId, ctx.foxesId);
    const teamBase = `/api/sessions/${ctx.sessionId}/teams/${ctx.foxesId}/games/quick`;
    const opened = await api('POST', `${teamBase}/open`, undefined, undefined, ctx.playerToken);
    const first = opened.question.id as string;
    await api(
      'POST',
      `${teamBase}/questions/${first}/open`,
      undefined,
      undefined,
      ctx.playerToken,
    );
    device.length = 0;

    await waitFor(() => device.some((m) => m.type === 'progress.changed'), 4000);
    const state = await api('GET', teamBase, undefined, undefined, ctx.playerToken);

    const other = first === 'k1' ? 'k2' : 'k1';
    expect(state.lastResult).toMatchObject({ questionId: first, outcome: 'EXPIRED', points: 0 });
    expect(state.question).toMatchObject({ id: other, opened: false });
  });

  it('notifies session changes and rejects malformed subscriptions', async () => {
    const ctx = await startSession();
    const bigScreen = await subscribe(ctx.sessionId);

    await api('POST', `/api/sessions/${ctx.sessionId}/pause`, undefined, ctx.token);
    await waitFor(() => bigScreen.some((m) => m.type === 'session.changed'));
    expect(bigScreen.find((m) => m.type === 'session.changed')).toMatchObject({ status: 'PAUSED' });

    const bad = new WebSocket(wsUrl);
    sockets.push(bad);
    await new Promise((resolve) => bad.once('open', resolve));
    const closed = new Promise<number>((resolve) => bad.once('close', (code) => resolve(code)));
    bad.send('not json');
    expect(await closed).toBe(1003);
  });
});
