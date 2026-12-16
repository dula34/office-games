import { THEME_MODES, type ThemeMode } from '../../theme/themeMode';
import { useThemeStore } from '../../theme/themeStore';
import { IconButton } from './IconButton';
import { ContrastIcon, MoonIcon, SunIcon } from './icons';

const LABELS: Record<ThemeMode, string> = { auto: 'Auto', light: 'Svetlá', dark: 'Tmavá' };
const ICONS: Record<ThemeMode, () => JSX.Element> = {
  auto: ContrastIcon,
  light: SunIcon,
  dark: MoonIcon,
};

/** One small button that steps through auto, light and dark; the icon shows the current choice. */
export function ThemeSwitcher() {
  const mode = useThemeStore((state) => state.mode);
  const setMode = useThemeStore((state) => state.setMode);
  const next = THEME_MODES[(THEME_MODES.indexOf(mode) + 1) % THEME_MODES.length] as ThemeMode;
  const Icon = ICONS[mode];

  return (
    <IconButton
      label={`Téma: ${LABELS[mode]}. Prepnúť na: ${LABELS[next]}`}
      onClick={() => setMode(next)}
    >
      <Icon />
    </IconButton>
  );
}
