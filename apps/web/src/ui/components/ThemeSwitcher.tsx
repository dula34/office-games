import { THEME_MODES, type ThemeMode } from '../../theme/themeMode';
import { useThemeStore } from '../../theme/themeStore';
import styles from './ThemeSwitcher.module.css';

const LABELS: Record<ThemeMode, string> = { auto: 'Auto', light: 'Svetlá', dark: 'Tmavá' };

function Icon({ mode }: { mode: ThemeMode }) {
  const common = {
    width: 20,
    height: 20,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };
  if (mode === 'light') {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </svg>
    );
  }
  if (mode === 'dark') {
    return (
      <svg {...common}>
        <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 3v18a9 9 0 0 0 0-18z" fill="currentColor" />
    </svg>
  );
}

/** One small button that steps through auto, light and dark; the icon shows the current choice. */
export function ThemeSwitcher() {
  const mode = useThemeStore((state) => state.mode);
  const setMode = useThemeStore((state) => state.setMode);
  const next = THEME_MODES[(THEME_MODES.indexOf(mode) + 1) % THEME_MODES.length] as ThemeMode;

  return (
    <button
      type="button"
      className={styles.button}
      aria-label={`Téma: ${LABELS[mode]}. Prepnúť na: ${LABELS[next]}`}
      title={`Téma: ${LABELS[mode]}`}
      onClick={() => setMode(next)}
    >
      <Icon mode={mode} />
    </button>
  );
}
