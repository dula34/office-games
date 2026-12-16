import { sk } from '../../i18n/sk';
import { useSoundStore } from '../../sound/soundStore';
import styles from './SoundToggle.module.css';

/** Sound is off by default: in an office, a room of phones beeping at once helps nobody. */
export function SoundToggle() {
  const enabled = useSoundStore((state) => state.enabled);
  const setEnabled = useSoundStore((state) => state.setEnabled);

  return (
    <button
      type="button"
      className={styles.toggle}
      aria-pressed={enabled}
      onClick={() => setEnabled(!enabled)}
    >
      <span>{sk.sound.label}</span>
      <span className={enabled ? styles.on : styles.off}>
        {enabled ? sk.sound.on : sk.sound.off}
      </span>
    </button>
  );
}
