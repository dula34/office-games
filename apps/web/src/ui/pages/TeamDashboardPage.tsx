import { useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import type { BonusView, GameSummaryView } from '@office-games/shared';
import { ApiError } from '../../api/client';
import { playerApi } from '../../api/playerApi';
import { formatClock, useSessionClock } from '../../hooks/useCountdown';
import { useResource } from '../../hooks/useResource';
import { sk } from '../../i18n/sk';
import { hasTeam, usePlayerStore, type TeamMember } from '../../player/playerStore';
import { WaitingForTeam } from './WaitingForTeam';
import { useRealtime } from '../../realtime/useRealtime';
import { Button, ButtonLink } from '../components/Button';
import { useConfirm } from '../components/ConfirmDialog';
import { leaveRequest } from '../components/confirmRequests';
import { Card } from '../components/Card';
import { ConnectionBadge } from '../components/ConnectionBadge';
import { GameIcon } from '../components/GameIcon';
import { ProgressBar } from '../components/ProgressBar';
import { Screen } from '../components/Screen';
import { ThemeSwitcher } from '../components/ThemeSwitcher';
import styles from './TeamDashboardPage.module.css';

/** Visual state of a game tile: finished, started or untouched. */
const TONE_CLASS: Record<GameSummaryView['status'], 'done' | 'started' | 'fresh'> = {
  COMPLETED: 'done',
  IN_PROGRESS: 'started',
  NOT_STARTED: 'fresh',
};

function BonusTile({ bonus, playable }: { bonus: BonusView; playable: boolean }) {
  const meta = {
    LOCKED: sk.bonus.cardLocked,
    AVAILABLE: sk.bonus.cardAvailable(bonus.attemptsMax - bonus.attemptsUsed, bonus.attemptsMax),
    EXHAUSTED: sk.bonus.cardExhausted(bonus.bestScore),
    DISABLED: '',
  }[bonus.status];
  const content = (
    <>
      <span className={styles.icon}>★</span>
      <span className={styles.gameText}>
        <span className={styles.gameTitle}>{sk.bonus.cardTitle}</span>
        <span className={styles.gameMeta}>
          {meta}
          {bonus.points > 0 && ` · ${sk.dashboard.points(bonus.points)}`}
        </span>
      </span>
    </>
  );
  const className = `${styles.game} ${styles.bonus}`;
  return bonus.status === 'LOCKED' || !playable ? (
    <div className={`${className} ${styles.disabled}`}>{content}</div>
  ) : (
    <ButtonLink variant="secondary" to="/play/bonus" className={className}>
      {content}
    </ButtonLink>
  );
}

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
  const { setIdentity, leave } = usePlayerStore();
  const confirm = useConfirm();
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

  const errStatus = dashboard.error instanceof ApiError ? dashboard.error.status : null;
  const sessionGone = errStatus === 404 || errStatus === 401;
  const teamMismatch =
    errStatus === 403 ||
    (view !== null && !view.members.some((member) => member.id === identity.playerId));

  useEffect(() => {
    if (sessionGone) {
      leave();
      return;
    }
    if (!teamMismatch) return;
    let cancelled = false;
    playerApi
      .me(identity.sessionId, identity.playerId)
      .then((state) => {
        if (cancelled) return;
        if (state.player.teamId !== identity.teamId) {
          setIdentity({ ...identity, teamId: state.player.teamId });
        }
      })
      .catch((failure: unknown) => {
        if (
          !cancelled &&
          failure instanceof ApiError &&
          (failure.status === 404 || failure.status === 401)
        ) {
          leave();
        }
      });
    return () => {
      cancelled = true;
    };
  }, [sessionGone, teamMismatch, identity, setIdentity, leave]);

  if (sessionGone) return <Navigate to="/" replace />;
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
    <Screen fit>
      <ConnectionBadge state={connection} />
      <header className={styles.header}>
        <h1 className={styles.teamName}>{view.teamName}</h1>
        <span className={styles.rank}>
          <span className={styles.label}>{sk.dashboard.rank}</span> {view.rank}.
        </span>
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

      <div className={styles.members} aria-label={sk.dashboard.teammates}>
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
      </div>

      {banner && (
        <p role="status" className={styles.banner}>
          {banner}
        </p>
      )}

      {inProgress && view.sessionStatus === 'RUNNING' && (
        <ButtonLink to={`/play/${inProgress.gameId}`} className={styles.continue}>
          <span className={styles.continueText}>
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
        {view.games.map((game) => {
          const status = sk.dashboard.status[game.status];
          const content = (
            <>
              <span className={styles.icon}>
                <GameIcon type={game.type} size={18} />
              </span>
              <span className={styles.gameText}>
                <span className={styles.gameTitle}>{game.title}</span>
                <span className={styles.gameMeta}>
                  {game.status === 'NOT_STARTED'
                    ? sk.dashboard.notStarted
                    : `${game.answered}/${game.total}`}
                  {game.points > 0 && ` · ${sk.dashboard.points(game.points)}`}
                </span>
              </span>
            </>
          );
          const className = `${styles.game} ${styles[TONE_CLASS[game.status]]}`;
          return playable ? (
            <ButtonLink
              key={game.gameId}
              variant="secondary"
              to={`/play/${game.gameId}`}
              className={className}
              aria-label={`${game.title}: ${status}`}
            >
              {content}
            </ButtonLink>
          ) : view.sessionStatus === 'FINISHED' && game.answered > 0 ? (
            <ButtonLink
              key={game.gameId}
              variant="secondary"
              to={`/play/${game.gameId}/review`}
              className={className}
              aria-label={`${sk.review.open}: ${game.title}`}
            >
              {content}
            </ButtonLink>
          ) : (
            <div key={game.gameId} className={`${className} ${styles.disabled}`}>
              {content}
            </div>
          );
        })}
        {view.bonus.status !== 'DISABLED' && <BonusTile bonus={view.bonus} playable={playable} />}
      </section>

      <footer className={styles.footer}>
        <ThemeSwitcher />
        <Button
          variant="ghost"
          className={styles.leave}
          onClick={() => confirm.ask(leaveRequest, leaveGame)}
        >
          {sk.dashboard.leave}
        </Button>
      </footer>
      {confirm.dialog}
    </Screen>
  );
}
