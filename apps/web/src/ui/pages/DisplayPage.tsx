import { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import type { SessionOverviewView } from '@office-games/shared';
import { ApiError } from '../../api/client';
import { playerApi } from '../../api/playerApi';
import { formatClock, useSessionClock } from '../../hooks/useCountdown';
import { useResource } from '../../hooks/useResource';
import { sk } from '../../i18n/sk';
import { useRealtime } from '../../realtime/useRealtime';
import { THEME_STORAGE_KEY } from '../../theme/themeMode';
import { applyTheme } from '../../theme/themeStore';
import { AwardsBoard } from '../components/AwardsBoard';
import { ConnectionBadge } from '../components/ConnectionBadge';
import { FinalePanel } from '../components/FinalePanel';
import { HighlightFeed } from '../components/HighlightFeed';
import { QrCode } from '../components/QrCode';
import { Standings } from '../components/Standings';
import { TeamAvatar } from '../components/TeamAvatar';
import styles from './DisplayPage.module.css';

/** The projector defaults to the dark theme unless someone picked a theme on this device. */
function useDarkByDefault() {
  useEffect(() => {
    try {
      if (localStorage.getItem(THEME_STORAGE_KEY) === null) applyTheme('dark');
    } catch {
      applyTheme('dark');
    }
  }, []);
}

export function DisplayPage() {
  const { pin = '' } = useParams<{ pin: string }>();
  useDarkByDefault();

  const resource = useResource(() => playerApi.lobby(pin), [pin]);
  const view = resource.data;
  const connection = useRealtime(view?.sessionId ?? null, null, resource.reload);
  const running = view?.status === 'RUNNING';
  const sessionClock = useSessionClock(
    view?.remainingMs ?? null,
    view?.elapsedMs ?? 0,
    resource.receivedAt,
    running,
  );

  if (resource.error instanceof ApiError && resource.error.status === 404) {
    return <main className={styles.message}>{sk.display.notFound}</main>;
  }
  if (!view) return <main className={styles.message}>{sk.loading}</main>;

  const clock = formatClock(sessionClock.ms);

  return (
    <main className={styles.screen}>
      <ConnectionBadge state={connection} />
      {view.status === 'LOBBY' ? (
        <Lobby view={view} />
      ) : (
        <Scoreboard view={view} clock={clock} limited={sessionClock.limited} />
      )}
    </main>
  );
}

function Lobby({ view }: { view: SessionOverviewView }) {
  return (
    <div className={styles.lobby}>
      <div className={styles.lobbyText}>
        <span className={styles.kicker}>{sk.brand}</span>
        <h1 className={styles.hugeTitle}>{sk.display.joinTitle}</h1>
        <p className={styles.hint}>{sk.display.joinHint}</p>
        <span className={styles.bigPin}>{view.pin}</span>
        <p className={styles.hint}>{sk.display.waiting}</p>
        <p className={styles.hint}>
          {sk.display.teamSizeHint(view.maxTeamSize)}
          {view.unassignedCount > 0 && ` · ${sk.display.unassigned(view.unassignedCount)}`}
        </p>
        <ul className={styles.teamChips}>
          {view.teams.map((team) => (
            <li key={team.id} className={styles.teamChip}>
              <TeamAvatar avatar={team.avatar} size="sm" />
              <span className={styles.chipText}>
                <span>{team.name}</span>
                <span className={styles.chipMembers}>{team.members.join(', ')}</span>
              </span>
              <span className={styles.chipCount}>{team.memberCount}</span>
            </li>
          ))}
        </ul>
      </div>
      <QrCode value={view.joinUrl} size={320} />
    </div>
  );
}

function Scoreboard({
  view,
  clock,
  limited,
}: {
  view: SessionOverviewView;
  clock: string;
  limited: boolean;
}) {
  const finished = view.status === 'FINISHED';

  return (
    <>
      <header className={styles.header}>
        <div>
          <span className={styles.kicker}>
            {sk.brand} · PIN {view.pin}
          </span>
          <h1 className={styles.title}>{finished ? sk.display.results : sk.display.ranking}</h1>
        </div>
        <div className={styles.timer}>
          {view.status === 'PAUSED' && <span className={styles.paused}>{sk.display.paused}</span>}
          <span className={styles.timerLabel}>
            {finished ? sk.display.finished : limited ? sk.display.remaining : sk.display.elapsed}
          </span>
          <span className={styles.clock}>{finished && limited ? '0:00' : clock}</span>
        </div>
      </header>

      {view.leaderboardHidden && <p className={styles.hidden}>{sk.display.hidden}</p>}

      <div className={styles.body}>
        {view.leaderboard.length === 0 && (
          <div className={styles.empty}>
            <p className={styles.emptyTitle}>{sk.display.noTeams}</p>
            <p className={styles.hint}>
              {sk.display.noTeamsHint} <strong>{view.pin}</strong>
            </p>
            {!view.joinQrVisible && !finished && <QrCode value={view.joinUrl} size={200} />}
          </div>
        )}
        <div className={styles.leaderboard}>
          <Standings
            teams={view.teams}
            leaderboard={view.leaderboard}
            hidden={view.leaderboardHidden}
            finished={finished}
          />
        </div>

        {finished && view.finale && (
          <aside className={styles.side}>
            <FinalePanel finale={view.finale} />
          </aside>
        )}

        {!finished && (
          <aside className={styles.side}>
            {view.joinQrVisible && (
              <div className={styles.joinCard}>
                <QrCode value={view.joinUrl} size={124} />
                <div className={styles.joinText}>
                  <span className={styles.statLabel}>{sk.display.joinLate}</span>
                  <span className={styles.joinPin}>{view.pin}</span>
                </div>
              </div>
            )}
            <HighlightFeed items={view.highlights} />
            <AwardsBoard awards={view.awards} />
          </aside>
        )}
      </div>
    </>
  );
}
