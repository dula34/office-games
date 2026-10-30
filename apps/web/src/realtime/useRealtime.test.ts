import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useRealtime } from './useRealtime';

class FakeSocket {
  static instances: FakeSocket[] = [];
  sent: string[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;

  constructor(readonly url: string) {
    FakeSocket.instances.push(this);
  }

  send(data: string) {
    this.sent.push(data);
  }

  close() {
    this.onclose?.();
  }

  open() {
    this.onopen?.();
  }

  receive(message: object) {
    this.onmessage?.({ data: JSON.stringify(message) });
  }
}

describe('useRealtime', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    FakeSocket.instances = [];
    vi.stubGlobal('WebSocket', FakeSocket);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('subscribes, reports the connection and notifies on every message', () => {
    const onChange = vi.fn();
    const { result } = renderHook(() => useRealtime('s1', 't1', onChange));
    const socket = FakeSocket.instances[0]!;

    expect(result.current).toBe('connecting');
    act(() => socket.open());
    expect(JSON.parse(socket.sent[0]!)).toEqual({
      type: 'subscribe',
      sessionId: 's1',
      teamId: 't1',
    });

    act(() => socket.receive({ type: 'subscribed', sessionId: 's1' }));
    expect(result.current).toBe('open');
    act(() =>
      socket.receive({ type: 'progress.changed', sessionId: 's1', teamId: 't1', gameId: 'g' }),
    );

    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('reconnects with backoff after the connection drops and refetches once resubscribed', () => {
    const onChange = vi.fn();
    const { result } = renderHook(() => useRealtime('s1', null, onChange));
    act(() => FakeSocket.instances[0]!.open());
    act(() => FakeSocket.instances[0]!.receive({ type: 'subscribed', sessionId: 's1' }));
    onChange.mockClear();

    act(() => FakeSocket.instances[0]!.close());
    expect(result.current).toBe('closed');
    expect(FakeSocket.instances).toHaveLength(1);

    act(() => {
      vi.advanceTimersByTime(1500);
    });
    expect(FakeSocket.instances).toHaveLength(2);

    act(() => FakeSocket.instances[1]!.open());
    expect(JSON.parse(FakeSocket.instances[1]!.sent[0]!)).toEqual({
      type: 'subscribe',
      sessionId: 's1',
    });
    act(() => FakeSocket.instances[1]!.receive({ type: 'subscribed', sessionId: 's1' }));

    expect(result.current).toBe('open');
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('stops reconnecting after unmount', () => {
    const { unmount } = renderHook(() => useRealtime('s1', null, vi.fn()));

    unmount();
    act(() => {
      vi.advanceTimersByTime(10_000);
    });

    expect(FakeSocket.instances).toHaveLength(1);
  });
});
