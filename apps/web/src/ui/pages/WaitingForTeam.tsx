import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { ApiError } from '../../api/client';
import { playerApi } from '../../api/playerApi';
import { useResource } from '../../hooks/useResource';
import { sk } from '../../i18n/sk';
import { usePlayerStore, type PlayerIdentity } from '../../player/playerStore';
import { useRealtime } from '../../realtime/useRealtime';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { useConfirm } from '../components/ConfirmDialog';
import { leaveRequest } from '../components/confirmRequests';
import { ConnectionBadge } from '../components/ConnectionBadge';
import { Screen } from '../components/Screen';
import styles from './WaitingForTeam.module.css';

/** Shown to a player who joined without a team: pick or create one, or wait for the automatic placement. */
export function WaitingForTeam({ identity }: { identity: PlayerIdentity }) {
  const confirm = useConfirm();
  const { setIdentity, leave } = usePlayerStore();
  const me = useResource(
    () => playerApi.me(identity.sessionId, identity.playerId),
    [identity.sessionId, identity.playerId],
  );
  const connection = useRealtime(identity.sessionId, null, me.reload);
  const [newName, setNewName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const teamId = me.data?.player.teamId ?? null;
  useEffect(() => {
    if (teamId) setIdentity({ ...identity, teamId });
  }, [teamId, identity, setIdentity]);

  const gone =
    me.error instanceof ApiError && (me.error.status === 404 || me.error.status === 401);
  useEffect(() => {
    if (gone) leave();
  }, [gone, leave]);

  if (gone) return <Navigate to="/" replace />;

  const act = async (work: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : sk.game.error);
    } finally {
      me.reload();
      setBusy(false);
    }
  };

  const state = me.data;
  const canChoose = state?.teamSelection === 'PLAYERS' && state.status === 'LOBBY';
  const message = !state
    ? sk.loading
    : state.teamSelection === 'AUTO'
      ? sk.waiting.autoText
      : state.status === 'LOBBY'
        ? sk.waiting.lobbyText
        : sk.waiting.runningText;

  return (
    <Screen fit>
      <ConnectionBadge state={connection} />
      <header className={styles.header}>
        <span className={styles.brand}>{sk.brand}</span>
        <h1 className={styles.title}>{sk.waiting.hello(identity.name)}</h1>
        <p className={styles.text} role="status">
          {message}
        </p>
      </header>

      {state && canChoose && (
        <>
          <section className={styles.teams} aria-label={sk.join.pickTeam}>
            {state.teams.map((team) => {
              const full = state.maxTeamSize !== null && team.memberCount >= state.maxTeamSize;
              return (
                <Button
                  key={team.id}
                  variant="secondary"
                  className={styles.team}
                  disabled={busy || full}
                  onClick={() =>
                    act(() => playerApi.chooseTeam(identity.sessionId, identity.playerId, team.id))
                  }
                >
                  <span>{team.name}</span>
                  <span className={styles.count}>
                    {full
                      ? sk.waiting.full
                      : sk.join.teamCount(team.memberCount, state.maxTeamSize)}
                  </span>
                </Button>
              );
            })}
          </section>

          <Card className={styles.create}>
            <label className={styles.field}>
              <span>{sk.join.newTeamName}</span>
              <input
                maxLength={30}
                placeholder={sk.join.newTeamHint}
                value={newName}
                onChange={(event) => setNewName(event.target.value)}
              />
            </label>
            <Button
              disabled={busy}
              onClick={() =>
                act(() =>
                  playerApi.createTeam(identity.sessionId, identity.playerId, newName.trim()),
                )
              }
            >
              {sk.waiting.createTeam}
            </Button>
          </Card>
        </>
      )}

      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}

      <footer className={styles.footer}>
        <Button
          variant="ghost"
          onClick={() =>
            confirm.ask(leaveRequest, () => {
              playerApi
                .leave(identity.sessionId, identity.playerId)
                .catch(() => undefined)
                .finally(leave);
            })
          }
        >
          {sk.dashboard.leave}
        </Button>
      </footer>
      {confirm.dialog}
    </Screen>
  );
}
