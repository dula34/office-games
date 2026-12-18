import type { HistoryItemView } from '@office-games/shared';
import { Link } from 'react-router-dom';
import { sk } from '../../i18n/sk';
import { Card } from '../components/Card';
import { Chip } from '../components/Chip';
import { TeamAvatar } from '../components/TeamAvatar';
import { formatDate, playedText } from './historyFormat';
import styles from './History.module.css';

/** Every stored game, newest first; each opens its report. */
export function HistoryList({ items }: { items: HistoryItemView[] }) {
  if (items.length === 0) return <p>{sk.history.empty}</p>;
  return (
    <ul className={styles.list}>
      {items.map((item) => (
        <li key={item.sessionId}>
          <Card className={styles.item}>
            <div className={styles.itemMain}>
              <span className={styles.itemTitle}>
                <Link to={`/host/history/${item.sessionId}`}>{formatDate(item.createdAtMs)}</Link>
                <Chip tone={item.status === 'FINISHED' ? 'muted' : 'ok'}>
                  {sk.history.status[item.status]}
                </Chip>
                {item.protected && <Chip tone="warn">{sk.history.protected}</Chip>}
              </span>
              <span className={styles.muted}>
                PIN {item.pin} · {playedText(item)} · {sk.history.teams(item.teamCount)} ·{' '}
                {sk.history.players(item.playerCount)}
              </span>
              <span className={styles.muted}>
                {sk.history.answers(item.answered, item.accuracyPct)}
              </span>
            </div>
            <div className={styles.winner}>
              {item.winner ? (
                <>
                  <TeamAvatar avatar={item.winner.teamAvatar} size="sm" />
                  <span>
                    {item.winner.teamName} · {item.winner.score} b
                  </span>
                </>
              ) : (
                <span className={styles.muted}>{sk.history.noWinner}</span>
              )}
            </div>
          </Card>
        </li>
      ))}
    </ul>
  );
}
