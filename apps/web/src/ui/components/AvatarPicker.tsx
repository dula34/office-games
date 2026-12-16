import { TEAM_AVATARS } from '@office-games/shared';
import { sk } from '../../i18n/sk';
import { TeamAvatar, avatarLabel } from './TeamAvatar';
import styles from './AvatarPicker.module.css';

/** Pick the picture for a new team; pictures other teams already wear are disabled. */
export function AvatarPicker({
  value,
  taken,
  onChange,
}: {
  value: string;
  taken: readonly string[];
  onChange: (avatar: string) => void;
}) {
  return (
    <div className={styles.picker} role="radiogroup" aria-label={sk.join.pickAvatar}>
      {TEAM_AVATARS.map((avatar) => {
        const used = taken.includes(avatar);
        return (
          <button
            key={avatar}
            type="button"
            role="radio"
            aria-checked={value === avatar}
            aria-label={avatarLabel(avatar)}
            disabled={used}
            className={value === avatar ? styles.picked : styles.option}
            onClick={() => onChange(avatar)}
          >
            <TeamAvatar avatar={avatar} />
          </button>
        );
      })}
    </div>
  );
}
