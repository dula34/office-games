import { useEffect, useRef, useState } from 'react';

export type ConnectionState = 'connecting' | 'open' | 'closed';

const MAX_BACKOFF_MS = 5000;

function socketUrl(): string {
  const scheme = window.location.protocol === 'https:' ? 'wss' : 'ws';
  return `${scheme}://${window.location.host}/ws`;
}

/**
 * Keeps a WebSocket subscription alive and calls `onChange` whenever the server reports a change.
 * `onChange` also fires after every (re)connect, so state is always refetched after a gap.
 */
export function useRealtime(
  sessionId: string | null,
  teamId: string | null,
  onChange: () => void,
): ConnectionState {
  const [state, setState] = useState<ConnectionState>('connecting');
  const callback = useRef(onChange);
  callback.current = onChange;

  useEffect(() => {
    if (!sessionId) return;
    let socket: WebSocket | null = null;
    let retryTimer: number | undefined;
    let attempt = 0;
    let disposed = false;

    const connect = () => {
      setState('connecting');
      socket = new WebSocket(socketUrl());

      socket.onopen = () => {
        attempt = 0;
        socket?.send(JSON.stringify({ type: 'subscribe', sessionId, teamId: teamId ?? undefined }));
      };
      socket.onmessage = (event: MessageEvent<string>) => {
        const message = JSON.parse(event.data) as { type: string };
        if (message.type === 'subscribed') setState('open');
        callback.current();
      };
      socket.onclose = () => {
        if (disposed) return;
        setState('closed');
        attempt += 1;
        retryTimer = window.setTimeout(connect, Math.min(MAX_BACKOFF_MS, 500 * 2 ** attempt));
      };
    };

    connect();
    return () => {
      disposed = true;
      window.clearTimeout(retryTimer);
      socket?.close();
    };
  }, [sessionId, teamId]);

  return state;
}
