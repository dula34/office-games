import fastifyWebsocket from '@fastify/websocket';
import type { FastifyInstance } from 'fastify';
import type { WebSocket } from 'ws';
import { subscribeMessageSchema, type ServerMessage } from '@office-games/shared';
import type { DomainEvent, EventBus } from '../../domain/ports.js';

interface Subscription {
  sessionId: string;
  teamId?: string;
}

/**
 * Pushes "something changed" notifications to subscribed devices. Team devices only hear about
 * their own team's progress; host and big screen (no teamId) hear everything in the session.
 */
export class WebSocketHub implements EventBus {
  private readonly subscriptions = new Map<WebSocket, Subscription>();

  async attach(app: FastifyInstance): Promise<void> {
    await app.register(fastifyWebsocket);
    app.get('/ws', { websocket: true }, (socket) => {
      socket.on('message', (raw) => this.handleMessage(socket, raw.toString()));
      socket.on('close', () => this.subscriptions.delete(socket));
      socket.on('error', () => this.subscriptions.delete(socket));
    });
  }

  publish(event: DomainEvent): void {
    const message = toMessage(event);
    if (!message) return;
    const teamId = 'teamId' in message ? message.teamId : undefined;

    for (const [socket, subscription] of this.subscriptions) {
      if (subscription.sessionId !== event.sessionId) continue;
      if (
        teamId !== undefined &&
        subscription.teamId !== undefined &&
        subscription.teamId !== teamId
      ) {
        continue;
      }
      send(socket, message);
    }
  }

  closeAll(): void {
    for (const socket of this.subscriptions.keys()) socket.close();
    this.subscriptions.clear();
  }

  private handleMessage(socket: WebSocket, raw: string): void {
    try {
      const parsed = subscribeMessageSchema.safeParse(JSON.parse(raw));
      if (!parsed.success) return socket.close(1003, 'Invalid message');

      const { sessionId, teamId } = parsed.data;
      this.subscriptions.set(socket, teamId === undefined ? { sessionId } : { sessionId, teamId });
      send(socket, { type: 'subscribed', sessionId });
    } catch {
      socket.close(1003, 'Invalid message');
    }
  }
}

function toMessage(event: DomainEvent): ServerMessage | null {
  const payload = event.payload as Record<string, string>;
  switch (event.type) {
    case 'session.changed':
      return { type: 'session.changed', sessionId: event.sessionId, status: payload.status ?? '' };
    case 'progress.changed':
      return {
        type: 'progress.changed',
        sessionId: event.sessionId,
        teamId: payload.teamId ?? '',
        gameId: payload.gameId ?? '',
      };
    default:
      return null;
  }
}

function send(socket: WebSocket, message: ServerMessage): void {
  if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(message));
}
