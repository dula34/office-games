import type { HighlightKind, HighlightView } from '@office-games/shared';
import { sk } from '../../i18n/sk';
import { TeamAvatar } from './TeamAvatar';
import styles from './HighlightFeed.module.css';

const ICONS: Record<HighlightKind, string> = {
  LEAD_CHANGE: '🏆',
  STREAK: '🔥',
  PERFECT_GAME: '💯',
  GAME_COMPLETED: '✅',
  BONUS_RUN: '🚀',
};

function describe(item: HighlightView): string {
  const text = sk.display.highlight;
  switch (item.kind) {
    case 'LEAD_CHANGE':
      return text.leadChange(item.otherTeamName);
    case 'STREAK':
      return text.streak(item.value);
    case 'PERFECT_GAME':
      return text.perfectGame(item.gameTitle, item.value);
    case 'GAME_COMPLETED':
      return text.gameCompleted(item.gameTitle, item.value);
    case 'BONUS_RUN':
      return text.bonus(item.value);
  }
}

/** The latest notable moments; a new one slides in at the top. */
export function HighlightFeed({ items }: { items: HighlightView[] }) {
  return (
    <section className={styles.feed}>
      <h2 className={styles.title}>{sk.display.highlights}</h2>
      {items.length === 0 ? (
        <p className={styles.empty}>{sk.display.noHighlights}</p>
      ) : (
        <ul className={styles.list}>
          {items.map((item) => (
            <li
              key={`${item.kind}-${item.teamId}-${item.atActiveMs}`}
              className={`${styles.item} ${styles[item.kind]}`}
            >
              <span className={styles.icon} aria-hidden="true">
                {ICONS[item.kind]}
              </span>
              <TeamAvatar avatar={item.teamAvatar} size="sm" />
              <span className={styles.text}>
                <strong>{item.teamName}</strong> {describe(item)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
