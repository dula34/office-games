import { TEAM_AVATARS, isTeamAvatar, type TeamAvatar as AvatarKey } from '@office-games/shared';
import styles from './TeamAvatar.module.css';

const ARTWORK: Record<AvatarKey, { symbol: string; label: string }> = {
  fox: { symbol: '🦊', label: 'Líška' },
  wolf: { symbol: '🐺', label: 'Vlk' },
  bear: { symbol: '🐻', label: 'Medveď' },
  lion: { symbol: '🦁', label: 'Lev' },
  tiger: { symbol: '🐯', label: 'Tiger' },
  panda: { symbol: '🐼', label: 'Panda' },
  owl: { symbol: '🦉', label: 'Sova' },
  eagle: { symbol: '🦅', label: 'Orol' },
  shark: { symbol: '🦈', label: 'Žralok' },
  dolphin: { symbol: '🐬', label: 'Delfín' },
  octopus: { symbol: '🐙', label: 'Chobotnica' },
  dragon: { symbol: '🐲', label: 'Drak' },
  unicorn: { symbol: '🦄', label: 'Jednorožec' },
  penguin: { symbol: '🐧', label: 'Tučniak' },
  frog: { symbol: '🐸', label: 'Žaba' },
  rhino: { symbol: '🦏', label: 'Nosorožec' },
};

export function avatarLabel(avatar: string): string {
  return isTeamAvatar(avatar) ? ARTWORK[avatar].label : avatar;
}

/** A team's picture on a coloured disc; the colour is derived from the avatar so it stays stable. */
export function TeamAvatar({ avatar, size = 'md' }: { avatar: string; size?: 'sm' | 'md' | 'lg' }) {
  const known = isTeamAvatar(avatar);
  const hue = known ? (TEAM_AVATARS.indexOf(avatar) * 360) / TEAM_AVATARS.length : 0;
  return (
    <span
      className={`${styles.avatar} ${styles[size]}`}
      style={{ ['--avatar-hue' as string]: String(hue) }}
      role="img"
      aria-label={avatarLabel(avatar)}
    >
      {known ? ARTWORK[avatar].symbol : '👥'}
    </span>
  );
}
