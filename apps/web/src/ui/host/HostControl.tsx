import { useEffect, useState } from 'react';
import { ApiError } from '../../api/client';
import { hostApi } from '../../api/hostApi';
import { formatClock, useSessionClock } from '../../hooks/useCountdown';
import { useResource } from '../../hooks/useResource';
import { useHostStore } from '../../host/hostStore';
import { sk } from '../../i18n/sk';
import { useRealtime } from '../../realtime/useRealtime';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Chip } from '../components/Chip';
import { useConfirm } from '../components/ConfirmDialog';
import { ConnectionBadge } from '../components/ConnectionBadge';
import { QrCode } from '../components/QrCode';
import styles from './Host.module.css';

interface HostControlProps {
  token: string;
  sessionId: string;
}

export function HostControl({ token, sessionId }: HostControlProps) {
  const { setToken, setSessionId } = useHostStore();
  const resource = useResource(() => hostApi.view(token, sessionId), [token, sessionId]);
  const connection = useRealtime(sessionId, null, resource.reload);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const confirm = useConfirm();

  const view = resource.data;
  const running = view?.status === 'RUNNING';
  const clock = useSessionClock(
    view?.remainingMs ?? null,
    view?.elapsedMs ?? 0,
    resource.receivedAt,
    running,
  );

  useEffect(() => {
    if (!(resource.error instanceof ApiError)) return;
    if (resource.error.status === 401) setToken(null);
    if (resource.error.status === 404) setSessionId(null);
  }, [resource.error, setToken, setSessionId]);

  if (!view) return <p role="status">{resource.error ? sk.game.error : sk.loading}</p>;

  const act = async (work: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : sk.game.error);
    } finally {
      resource.reload();
      setBusy(false);
    }
  };

  const ranking = [...view.teamProgress].sort((a, b) => b.score - a.score);
  const finished = view.status === 'FINISHED';

  return (
    <div className={styles.control}>
      <ConnectionBadge state={connection} />
      <header className={styles.controlHeader}>
        <div>
          <span className={styles.kicker}>{sk.host.title}</span>
          <h1 className={styles.title}>Office Games</h1>
        </div>
        <div className={styles.timer}>
          <Chip tone={running ? 'ok' : finished ? 'muted' : 'warn'}>
            {sk.host.status[view.status]}
          </Chip>
          <div className={styles.clockBlock}>
            <span className={styles.muted}>
              {clock.limited ? sk.host.remaining : sk.host.elapsed}
            </span>
            <span className={styles.clock}>{formatClock(clock.ms)}</span>
          </div>
        </div>
      </header>

      <div className={styles.actions}>
        {view.status === 'LOBBY' && (
          <Button
            className={styles.action}
            disabled={busy}
            onClick={() => act(() => hostApi.action(token, sessionId, 'start'))}
          >
            {sk.host.start}
          </Button>
        )}
        {running && (
          <Button
            variant="secondary"
            className={styles.action}
            disabled={busy}
            onClick={() => act(() => hostApi.action(token, sessionId, 'pause'))}
          >
            {sk.host.pause}
          </Button>
        )}
        {view.status === 'PAUSED' && (
          <Button
            className={styles.action}
            disabled={busy}
            onClick={() => act(() => hostApi.action(token, sessionId, 'resume'))}
          >
            {sk.host.resume}
          </Button>
        )}
        {!finished &&
          view.durationMs !== null &&
          [5, 10].map((minutes) => (
            <Button
              key={minutes}
              variant="secondary"
              className={styles.action}
              disabled={busy}
              onClick={() => act(() => hostApi.extend(token, sessionId, minutes))}
            >
              {sk.host.extend(minutes)}
            </Button>
          ))}
        {!finished && (
          <Button
            variant="secondary"
            className={styles.action}
            disabled={busy}
            aria-pressed={view.joinQrVisible}
            onClick={() =>
              act(() => hostApi.setJoinQrVisible(token, sessionId, !view.joinQrVisible))
            }
          >
            {view.joinQrVisible ? sk.host.hideJoinQr : sk.host.showJoinQr}
          </Button>
        )}
        <Button
          variant="secondary"
          className={styles.action}
          disabled={busy}
          onClick={() =>
            act(() => hostApi.setLeaderboardHidden(token, sessionId, !view.leaderboardHidden))
          }
        >
          {view.leaderboardHidden ? sk.host.showLeaderboard : sk.host.hideLeaderboard}
        </Button>
        {!finished && (
          <Button
            className={`${styles.action} ${styles.danger}`}
            disabled={busy}
            onClick={() =>
              confirm.ask(
                {
                  title: sk.confirm.end.title,
                  message: sk.confirm.end.message,
                  confirmLabel: sk.confirm.end.confirm,
                  danger: true,
                },
                () => void act(() => hostApi.action(token, sessionId, 'end')),
              )
            }
          >
            {sk.host.end}
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}

      <div className={styles.columns}>
        <Card className={styles.main}>
          <h2 className={styles.sectionTitle}>{sk.host.progress}</h2>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>{sk.host.team}</th>
                  <th>{sk.host.members}</th>
                  <th>{sk.host.doneGames}</th>
                  <th>{sk.host.playingNow}</th>
                  <th className={styles.right}>{sk.host.score}</th>
                </tr>
              </thead>
              <tbody>
                {ranking.map((team) => (
                  <tr key={team.id}>
                    <td className={styles.strong}>{team.name}</td>
                    <td>{team.memberCount}</td>
                    <td>
                      {team.completedGames} z {view.gameCount}
                    </td>
                    <td className={styles.muted}>{team.currentGameTitle ?? sk.host.idle}</td>
                    <td className={`${styles.right} ${styles.score}`}>{team.score}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <aside className={styles.side}>
          <Card className={styles.join}>
            <QrCode value={view.joinUrl} size={112} />
            <div className={styles.joinText}>
              <span className={styles.muted}>{sk.host.pin}</span>
              <span className={styles.pin}>{view.pin}</span>
              <a
                className={styles.link}
                href={`/display/${view.pin}`}
                target="_blank"
                rel="noreferrer"
              >
                {sk.host.openDisplay}
              </a>
            </div>
          </Card>

          <Card>
            <h2 className={styles.sectionTitle}>{sk.host.players(view.players.length)}</h2>
            {view.players.length === 0 && <p className={styles.muted}>{sk.host.noPlayers}</p>}
            {view.unassignedCount > 0 && (
              <p className={styles.muted}>{sk.host.unassigned(view.unassignedCount)}</p>
            )}
            <ul className={styles.players}>
              {view.players.map((player) => (
                <li key={player.id} className={styles.player}>
                  <span className={styles.strong}>{player.name}</span>
                  <select
                    className={styles.moveSelect}
                    aria-label={`${sk.host.movePlayer}: ${player.name}`}
                    value={player.teamId ?? ''}
                    disabled={busy}
                    onChange={(event) =>
                      act(() => hostApi.movePlayer(token, sessionId, player.id, event.target.value))
                    }
                  >
                    {player.teamId === null && <option value="">{sk.host.noTeam}</option>}
                    {view.teams.map((team) => (
                      <option
                        key={team.id}
                        value={team.id}
                        disabled={
                          view.maxTeamSize !== null &&
                          team.id !== player.teamId &&
                          team.memberCount >= view.maxTeamSize
                        }
                      >
                        {team.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className={styles.remove}
                    aria-label={`${sk.host.removePlayer} ${player.name}`}
                    disabled={busy}
                    onClick={() =>
                      confirm.ask(
                        {
                          title: sk.confirm.removePlayer.title(player.name),
                          message: sk.confirm.removePlayer.message,
                          confirmLabel: sk.confirm.removePlayer.confirm,
                          danger: true,
                        },
                        () => void act(() => hostApi.removePlayer(token, sessionId, player.id)),
                      )
                    }
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        </aside>
      </div>

      <Card>
        <h2 className={styles.sectionTitle}>{sk.host.plan}</h2>
        <ul className={styles.plan}>
          {view.questionPlan.map((game) => (
            <li key={game.gameId} className={styles.planItem}>
              <span>{game.title}</span>
              <span className={styles.muted}>
                {game.selected} {sk.host.available(game.available)}
              </span>
            </li>
          ))}
        </ul>
      </Card>

      <div className={styles.footer}>
        <Button
          variant="ghost"
          className={styles.footerButton}
          onClick={() =>
            confirm.ask(
              {
                title: sk.confirm.newSession.title,
                message: sk.confirm.newSession.message,
                confirmLabel: sk.confirm.newSession.confirm,
              },
              () => setSessionId(null),
            )
          }
        >
          {sk.host.newSession}
        </Button>
        <Button
          variant="ghost"
          className={styles.footerButton}
          onClick={() =>
            confirm.ask(
              {
                title: sk.confirm.logout.title,
                message: sk.confirm.logout.message,
                confirmLabel: sk.confirm.logout.confirm,
              },
              () => setToken(null),
            )
          }
        >
          {sk.host.logout}
        </Button>
      </div>
      {confirm.dialog}
    </div>
  );
}
