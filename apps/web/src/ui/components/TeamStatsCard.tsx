import type { TeamStatsView } from '@office-games/shared';
import { sk } from '../../i18n/sk';
import { Card } from './Card';
import { ProgressBar } from './ProgressBar';
import styles from './TeamStatsCard.module.css';

/** How the team is doing and what each teammate contributed. */
export function TeamStatsCard({ stats, meId }: { stats: TeamStatsView; meId: string }) {
  return (
    <Card className={styles.card}>
      <div className={styles.head}>
        <h2 className={styles.title}>{sk.stats.title}</h2>
        <span className={styles.pct}>{stats.progressPct} %</span>
      </div>
      <ProgressBar label={sk.stats.progress} value={stats.progressPct / 100} />
      <p className={styles.hint}>
        {sk.stats.progressHint(stats.answered + stats.expired, stats.totalQuestions)}
      </p>

      <dl className={styles.totals}>
        <div>
          <dt>{sk.stats.correct}</dt>
          <dd className={styles.right}>{stats.correct}</dd>
        </div>
        <div>
          <dt>{sk.stats.wrong}</dt>
          <dd className={styles.wrong}>{stats.wrong}</dd>
        </div>
        <div>
          <dt>{sk.stats.expired}</dt>
          <dd>{stats.expired}</dd>
        </div>
      </dl>

      <details className={styles.members}>
        <summary>
          {sk.dashboard.teammates} ({stats.members.length})
        </summary>
        <table className={styles.table} aria-label={sk.dashboard.teammates}>
          <thead>
            <tr>
              <th>{sk.dashboard.teammates}</th>
              <th aria-label={sk.stats.correct}>✓</th>
              <th aria-label={sk.stats.wrong}>✗</th>
              <th>{sk.stats.points}</th>
            </tr>
          </thead>
          <tbody>
            {stats.members.map((member) => (
              <tr key={member.id} className={member.id === meId ? styles.me : undefined}>
                <td>
                  {member.name}
                  {member.id === meId ? ` (${sk.dashboard.you})` : ''}
                </td>
                <td className={styles.right}>{member.correct}</td>
                <td className={styles.wrong}>{member.wrong}</td>
                <td>{member.points}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </Card>
  );
}
