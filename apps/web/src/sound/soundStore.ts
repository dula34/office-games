import { create } from 'zustand';
import { playEffect, unlockAudio } from './effects';

const STORAGE_KEY = 'office-games-sound';

function readStored(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'on';
  } catch {
    return false;
  }
}

function writeStored(enabled: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEY, enabled ? 'on' : 'off');
  } catch {
    // Storage can be unavailable (private window); the choice then lasts for this visit only.
  }
}

interface SoundState {
  enabled: boolean;
  setEnabled: (enabled: boolean) => void;
}

/** Sound and vibration for results; off until the player switches it on. */
export const useSoundStore = create<SoundState>((set) => ({
  enabled: readStored(),
  setEnabled: (enabled) => {
    writeStored(enabled);
    if (enabled) {
      unlockAudio();
      playEffect('correct');
    }
    set({ enabled });
  },
}));
