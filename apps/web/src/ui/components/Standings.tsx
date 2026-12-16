import type { RankedTeamView, TeamSummaryView } from '@office-games/shared';
import { useAnimatedNumber } from '../../hooks/useAnimatedNumber';
import { sk } from '../../i18n/sk';
import { TeamAvatar } from './TeamAvatar';
import styles from './Standings.module.css';

export type StandingsSize = 'screen' | 'compact';

interface StandingsProps {
  teams: readonly TeamSummaryView[];
  leaderboard: readonly RankedTeamView[];
  /** Scores and order are secret until the game ends. */
  hidden: boolean;
  finished: boolean;
  size?: StandingsSize;
  /** Optional extra line per team id, e.g. the game it is playing right now. */
  status?: Record<string, string>;
}

/** Live ranking: every team with its members, progress through its questions and answer quality. */
export function Standings({
  teams,
  leaderboard,
  hidden,
  finished,
  size = 'screen',
  status,
}: StandingsProps) {
  const top = Math.max(1, ...leaderboard.map((entry) => entry.score));
  return (
    <ol
      className={`${styles.list} ${styles[size]}`}
      style={{ ['--rows' as string]: String(leaderboard.length) }}
    >
      {leaderboard.map((entry, index) => {
        const team = teams.find((candidate) => candidate.id === entry.teamId);
        return (
          <StandingRow
            key={entry.teamId}
            index={index}
            entry={entry}
            team={team}
            share={entry.score / top}
            status={status?.[entry.teamId]}
            hidden={hidden}
            winner={finished && entry.rank === 1}
          />
        );
      })}
    </ol>
  );
}

function StandingRow({
  index,
  entry,
  team,
  share,
  status,
  hidden,
  winner,
}: {
  index: number;
  entry: RankedTeamView;
  team: TeamSummaryView | undefined;
  share: number;
  status: string | undefined;
  hidden: boolean;
  winner: boolean;
}) {
  const score = useAnimatedNumber(entry.score);
  const { stats } = entry;
  return (
    <li
      className={`${styles.row} ${winner ? styles.winner : ''}`}
      style={{ ['--slot' as string]: String(index) }}
    >
      <span className={styles.rank}>{hidden ? '·' : entry.rank}</span>
      <TeamAvatar avatar={team?.avatar ?? ''} />
      <span className={styles.who}>
        <span className={styles.name}>{team?.name ?? ''}</span>
        <span className={styles.members}>{team?.members.join(', ')}</span>
        {status && <span className={styles.status}>{status}</span>}
      </span>
      <span className={styles.progress}>
        <span
          className={styles.track}
          role="progressbar"
          aria-label={sk.standings.progress}
          aria-valuenow={stats.progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <span className={styles.fill} style={{ width: `${stats.progressPct}%` }} />
          {!hidden && <span className={styles.scoreShare} style={{ width: `${share * 100}%` }} />}
        </span>
        <span className={styles.progressText}>
          <strong>{stats.progressPct} %</strong>
          {!hidden && (
            <span>
              <span className={styles.right}>✓ {stats.correct}</span>{' '}
              <span className={styles.wrong}>✗ {stats.wrong}</span>
            </span>
          )}
        </span>
      </span>
      <span className={styles.score}>{hidden ? '?' : score}</span>
    </li>
  );
}
