import { THEME_MODES, type ThemeMode } from '../../theme/themeMode';
import { useThemeStore } from '../../theme/themeStore';
import styles from './ThemeSwitcher.module.css';

const LABELS: Record<ThemeMode, string> = { auto: 'Auto', light: 'Svetlá', dark: 'Tmavá' };

export function ThemeSwitcher() {
  const mode = useThemeStore((state) => state.mode);
  const setMode = useThemeStore((state) => state.setMode);

  return (
    <div role="group" aria-label="Téma" className={styles.group}>
      {THEME_MODES.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={mode === option}
          className={mode === option ? styles.active : styles.option}
          onClick={() => setMode(option)}
        >
          {LABELS[option]}
        </button>
      ))}
    </div>
  );
}
