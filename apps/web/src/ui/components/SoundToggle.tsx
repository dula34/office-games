import { sk } from '../../i18n/sk';
import { useSoundStore } from '../../sound/soundStore';
import { IconButton } from './IconButton';
import { SoundOffIcon, SoundOnIcon } from './icons';

/** Sound is off by default: in an office, a room of phones beeping at once helps nobody. */
export function SoundToggle() {
  const enabled = useSoundStore((state) => state.enabled);
  const setEnabled = useSoundStore((state) => state.setEnabled);

  return (
    <IconButton
      label={`${sk.sound.label}: ${enabled ? sk.sound.on : sk.sound.off}`}
      pressed={enabled}
      onClick={() => setEnabled(!enabled)}
    >
      {enabled ? <SoundOnIcon /> : <SoundOffIcon />}
    </IconButton>
  );
}
