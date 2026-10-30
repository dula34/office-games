import { useCallback, useEffect, useRef, useState } from 'react';

export interface Resource<T> {
  data: T | null;
  error: Error | null;
  /** performance.now() at the moment `data` arrived; countdowns are derived from it. */
  receivedAt: number;
  reload: () => void;
  setData: (data: T) => void;
}

/** Loads data on mount and whenever `deps` change; `reload` refetches without a loading flash. */
export function useResource<T>(load: () => Promise<T>, deps: unknown[]): Resource<T> {
  const [data, setDataState] = useState<T | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [receivedAt, setReceivedAt] = useState(0);
  const loader = useRef(load);
  loader.current = load;
  const requestId = useRef(0);

  const setData = useCallback((next: T) => {
    setDataState(next);
    setReceivedAt(performance.now());
    setError(null);
  }, []);

  const reload = useCallback(() => {
    const id = ++requestId.current;
    loader.current().then(
      (result) => {
        if (id === requestId.current) setData(result);
      },
      (failure: unknown) => {
        if (id === requestId.current) setError(failure as Error);
      },
    );
  }, [setData]);

  useEffect(reload, [reload, ...deps]);

  return { data, error, receivedAt, reload, setData };
}
