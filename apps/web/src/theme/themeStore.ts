import { create } from 'zustand';
import {
  DEFAULT_THEME_MODE,
  THEME_STORAGE_KEY,
  isThemeMode,
  resolveTheme,
  type ThemeMode,
} from './themeMode';

const DARK_QUERY = '(prefers-color-scheme: dark)';

function readStoredMode(): ThemeMode {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    return isThemeMode(stored) ? stored : DEFAULT_THEME_MODE;
  } catch {
    return DEFAULT_THEME_MODE;
  }
}

function writeStoredMode(mode: ThemeMode): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, mode);
  } catch {
    // Storage can be unavailable (private window); the theme still applies for this visit.
  }
}

export function applyTheme(mode: ThemeMode): void {
  const prefersDark = window.matchMedia(DARK_QUERY).matches;
  document.documentElement.dataset.theme = resolveTheme(mode, prefersDark);
}

interface ThemeState {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
}

export const useThemeStore = create<ThemeState>((set) => ({
  mode: readStoredMode(),
  setMode: (mode) => {
    writeStoredMode(mode);
    applyTheme(mode);
    set({ mode });
  },
}));

export function initTheme(): void {
  applyTheme(useThemeStore.getState().mode);
  window.matchMedia(DARK_QUERY).addEventListener('change', () => {
    applyTheme(useThemeStore.getState().mode);
  });
}
