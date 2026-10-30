import { Navigate } from 'react-router-dom';
import type { GameSummaryView } from '@office-games/shared';
import { ApiError } from '../../api/client';
import { playerApi } from '../../api/playerApi';
import { formatClock, useSessionClock } from '../../hooks/useCountdown';
import { useResource } from '../../hooks/useResource';
import { sk } from '../../i18n/sk';
import { hasTeam, usePlayerStore, type TeamMember } from '../../player/playerStore';
import { WaitingForTeam } from './WaitingForTeam';
import { useRealtime } from '../../realtime/useRealtime';
import { Button, ButtonLink } from '../components/Button';
import { Card } from '../components/Card';
import { Chip, type ChipTone } from '../components/Chip';
import { ConnectionBadge } from '../components/ConnectionBadge';
import { GameIcon } from '../components/GameIcon';
import { ProgressBar } from '../components/ProgressBar';
import { Screen } from '../components/Screen';
import { ThemeSwitcher } from '../components/ThemeSwitcher';
import styles from './TeamDashboardPage.module.css';

const TONES: Record<GameSummaryView['status'], ChipTone> = {
  COMPLETED: 'ok',
  IN_PROGRESS: 'warn',
  NOT_STARTED: 'muted',
};

export function TeamDashboardPage() {
  const identity = usePlayerStore((state) => state.identity);
  if (!identity) return <Navigate to="/" replace />;
  return hasTeam(identity) ? (
    <Dashboard identity={identity} />
  ) : (
    <WaitingForTeam identity={identity} />
  );
}

function Dashboard({ identity }: { identity: TeamMember }) {
  const leave = usePlayerStore((state) => state.leave);
  const leaveGame = () => {
    // Tell the server first so teammates see the correct member count; leave locally either way.
    playerApi
      .leave(identity.sessionId, identity.playerId)
      .catch(() => undefined)
      .finally(leave);
  };
  const dashboard = useResource(
    () => playerApi.dashboard(identity.sessionId, identity.teamId),
    [identity.sessionId, identity.teamId],
  );
  const connection = useRealtime(identity.sessionId, identity.teamId, dashboard.reload);
  const view = dashboard.data;
  const clock = useSessionClock(
    view?.remainingMs ?? null,
    view?.elapsedMs ?? 0,
    dashboard.receivedAt,
    view?.sessionStatus === 'RUNNING',
  );

  if (dashboard.error instanceof ApiError && dashboard.error.status === 404) {
    leave();
    return <Navigate to="/" replace />;
  }
  if (!view) {
    return (
      <Screen>
        <p role="status">{dashboard.error ? sk.game.error : sk.loading}</p>
        {dashboard.error && <Button onClick={dashboard.reload}>{sk.retry}</Button>}
      </Screen>
    );
  }

  const inProgress = view.games
    .filter((game) => game.status === 'IN_PROGRESS')
    .sort((a, b) => b.answered - a.answered)[0];
  const banner = {
    LOBBY: sk.dashboard.lobby,
    PAUSED: sk.dashboard.paused,
    FINISHED: sk.dashboard.finished,
    RUNNING: null,
  }[view.sessionStatus];
  const playable = view.sessionStatus === 'RUNNING' || view.sessionStatus === 'PAUSED';

  return (
    <Screen>
      <ConnectionBadge state={connection} />
      <header className={styles.header}>
        <div className={styles.team}>
          <span className={styles.label}>{sk.dashboard.yourTeam}</span>
          <h1 className={styles.teamName}>{view.teamName}</h1>
        </div>
        <div className={styles.rank}>
          <span className={styles.label}>{sk.dashboard.rank}</span>
          <span className={styles.rankValue}>{view.rank}.</span>
        </div>
      </header>

      <Card className={styles.scoreCard}>
        <div className={styles.scoreRow}>
          <div className={styles.metric}>
            <span className={styles.label}>{sk.dashboard.score}</span>
            <span className={styles.score}>{view.score}</span>
          </div>
          <div className={`${styles.metric} ${styles.right}`}>
            <span className={styles.label}>
              {clock.limited ? sk.dashboard.remaining : sk.dashboard.elapsed}
            </span>
            <span className={styles.clock}>{formatClock(clock.ms)}</span>
          </div>
        </div>
        {view.durationMs !== null && (
          <ProgressBar label="Zostávajúci čas session" value={clock.ms / view.durationMs} />
        )}
      </Card>

      <Card className={styles.members} aria-label={sk.dashboard.teammates}>
        <span className={styles.label}>{sk.dashboard.teammates}</span>
        <ul className={styles.memberList}>
          {view.members.map((member) => (
            <li
              key={member.id}
              className={member.id === identity.playerId ? styles.me : styles.member}
            >
              {member.name}
              {member.id === identity.playerId ? ` (${sk.dashboard.you})` : ''}
            </li>
          ))}
        </ul>
      </Card>

      {banner && (
        <p role="status" className={styles.banner}>
          {banner}
        </p>
      )}

      {inProgress && view.sessionStatus === 'RUNNING' && (
        <ButtonLink to={`/play/${inProgress.gameId}`} className={styles.continue}>
          <span className={styles.continueText}>
            <span className={styles.continueHint}>{sk.dashboard.inProgress}</span>
            <span>
              {sk.dashboard.continue}: {inProgress.title}
            </span>
            <span className={styles.continueHint}>
              {sk.dashboard.questionOf(
                Math.min(inProgress.answered + 1, inProgress.total),
                inProgress.total,
              )}
            </span>
          </span>
        </ButtonLink>
      )}

      <section className={styles.games} aria-label={sk.dashboard.games}>
        <h2 className={styles.gamesTitle}>{sk.dashboard.games}</h2>
        {view.games.map((game) => {
          const content = (
            <>
              <span className={styles.icon}>
                <GameIcon type={game.type} />
              </span>
              <span className={styles.gameText}>
                <span className={styles.gameTitle}>{game.title}</span>
                <span className={styles.gameMeta}>
                  {game.status === 'NOT_STARTED'
                    ? sk.dashboard.notStarted
                    : sk.dashboard.answered(game.answered, game.total)}
                </span>
              </span>
              <span className={styles.gameSide}>
                <span className={styles.gamePoints}>{sk.dashboard.points(game.points)}</span>
                <Chip tone={TONES[game.status]}>{sk.dashboard.status[game.status]}</Chip>
              </span>
            </>
          );
          return playable ? (
            <ButtonLink
              key={game.gameId}
              variant="secondary"
              to={`/play/${game.gameId}`}
              className={styles.game}
            >
              {content}
            </ButtonLink>
          ) : (
            <div key={game.gameId} className={`${styles.game} ${styles.disabled}`}>
              {content}
            </div>
          );
        })}
      </section>

      <footer className={styles.footer}>
        <div className={styles.footerRow}>
          <span className={styles.label}>{sk.theme.appearance}</span>
          <ThemeSwitcher />
        </div>
        <Button variant="ghost" onClick={leaveGame}>
          {sk.dashboard.leave}
        </Button>
      </footer>
    </Screen>
  );
}
