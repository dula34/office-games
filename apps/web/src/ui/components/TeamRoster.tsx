import type { TeamSummaryView } from '@office-games/shared';
import { TeamAvatar } from './TeamAvatar';
import styles from './TeamRoster.module.css';

/** Avatar, name and the members of a team, for lists where the player picks or compares teams. */
export function TeamLabel({ team, detail }: { team: TeamSummaryView; detail?: string }) {
  return (
    <span className={styles.label}>
      <TeamAvatar avatar={team.avatar} />
      <span className={styles.text}>
        <span className={styles.name}>{team.name}</span>
        <span className={styles.members}>
          {team.members.length > 0 ? team.members.join(', ') : '—'}
        </span>
      </span>
      {detail && <span className={styles.detail}>{detail}</span>}
    </span>
  );
}
