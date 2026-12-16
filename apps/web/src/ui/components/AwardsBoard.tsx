import type { AwardKind, AwardView } from '@office-games/shared';
import { sk } from '../../i18n/sk';
import { TeamAvatar } from './TeamAvatar';
import styles from './AwardsBoard.module.css';

const ICONS: Record<AwardKind, string> = {
  MVP: '⭐',
  LIGHTNING: '⚡',
  STREAK: '🔥',
  ACCURACY: '🎯',
};

/** Live prizes for the best players; a prize shows up once someone has earned it. */
export function AwardsBoard({ awards }: { awards: AwardView[] }) {
  return (
    <section className={styles.board}>
      <h2 className={styles.title}>{sk.display.awards}</h2>
      {awards.length === 0 ? (
        <p className={styles.empty}>{sk.display.noAwards}</p>
      ) : (
        <ul className={styles.grid}>
          {awards.map((award) => {
            const text = sk.display.award[award.kind];
            return (
              <li key={award.kind} className={styles.tile}>
                <span className={styles.icon} aria-hidden="true">
                  {ICONS[award.kind]}
                </span>
                <span className={styles.body}>
                  <span className={styles.name}>{text.title}</span>
                  <span className={styles.who}>
                    <TeamAvatar avatar={award.teamAvatar} size="sm" />
                    {award.playerName ?? award.teamName}
                  </span>
                  <span className={styles.detail}>{text.detail(award.value)}</span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
