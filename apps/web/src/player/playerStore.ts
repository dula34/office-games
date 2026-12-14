import { create } from 'zustand';

export interface PlayerIdentity {
  sessionId: string;
  pin: string;
  playerId: string;
  name: string;
  /** Secret player token sent in X-Player-Token to authenticate player and team API calls. */
  token?: string;
  /** Null until the player is placed in a team (at the latest when the game starts). */
  teamId: string | null;
}

export type TeamMember = PlayerIdentity & { teamId: string };

export const hasTeam = (identity: PlayerIdentity | null): identity is TeamMember =>
  identity !== null && identity.teamId !== null;

const STORAGE_KEY = 'office-games-player';

function read(): PlayerIdentity | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as PlayerIdentity) : null;
  } catch {
    return null;
  }
}

function write(identity: PlayerIdentity | null): void {
  try {
    if (identity) localStorage.setItem(STORAGE_KEY, JSON.stringify(identity));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Without storage the player simply has to join again after a reload.
  }
}

interface PlayerState {
  identity: PlayerIdentity | null;
  setIdentity: (identity: PlayerIdentity) => void;
  leave: () => void;
}

export const usePlayerStore = create<PlayerState>((set) => ({
  identity: read(),
  setIdentity: (identity) => {
    write(identity);
    set({ identity });
  },
  leave: () => {
    write(null);
    set({ identity: null });
  },
}));
