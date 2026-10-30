import { create } from 'zustand';

const TOKEN_KEY = 'office-games-host-token';
const SESSION_KEY = 'office-games-host-session';

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null): void {
  try {
    if (value) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
  } catch {
    // The host simply has to sign in again after a reload.
  }
}

interface HostState {
  token: string | null;
  sessionId: string | null;
  setToken: (token: string | null) => void;
  setSessionId: (sessionId: string | null) => void;
}

export const useHostStore = create<HostState>((set) => ({
  token: read(TOKEN_KEY),
  sessionId: read(SESSION_KEY),
  setToken: (token) => {
    write(TOKEN_KEY, token);
    set({ token });
  },
  setSessionId: (sessionId) => {
    write(SESSION_KEY, sessionId);
    set({ sessionId });
  },
}));
