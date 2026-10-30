import { useEffect, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import type { SessionOverviewView } from '@office-games/shared';
import { ApiError } from '../../api/client';
import { playerApi } from '../../api/playerApi';
import { sk } from '../../i18n/sk';
import { usePlayerStore } from '../../player/playerStore';
import { Button } from '../components/Button';
import { Screen } from '../components/Screen';
import styles from './JoinPage.module.css';

const PIN_LENGTH = 6;

export function JoinPage() {
  const identity = usePlayerStore((state) => state.identity);
  return identity ? <Navigate to="/play" replace /> : <JoinForm />;
}

function JoinForm() {
  const navigate = useNavigate();
  const setIdentity = usePlayerStore((state) => state.setIdentity);
  const [params] = useSearchParams();
  const [pin, setPin] = useState((params.get('pin') ?? '').replace(/\D/g, '').slice(0, PIN_LENGTH));
  const [name, setName] = useState('');
  const [teamId, setTeamId] = useState<string | null>(null);
  const [lobby, setLobby] = useState<SessionOverviewView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setLobby(null);
    setTeamId(null);
    if (pin.length !== PIN_LENGTH) return setError(null);

    let cancelled = false;
    playerApi.lobby(pin).then(
      (result) => {
        if (cancelled) return;
        setError(result.status === 'FINISHED' ? sk.join.sessionFinished : null);
        setLobby(result);
      },
      (failure: unknown) => {
        if (!cancelled)
          setError(
            failure instanceof ApiError && failure.status === 404
              ? sk.join.sessionNotFound
              : sk.game.error,
          );
      },
    );
    return () => {
      cancelled = true;
    };
  }, [pin]);

  const submit = async () => {
    if (!lobby || lobby.status === 'FINISHED') return;
    if (name.trim() === '') return setError(sk.join.needName);
    if (!teamId) return setError(sk.join.needTeam);

    setBusy(true);
    try {
      const { player, session } = await playerApi.join({ pin, name: name.trim(), teamId });
      setIdentity({
        sessionId: session.id,
        pin: session.pin,
        playerId: player.id,
        name: player.name,
        teamId,
      });
      navigate('/play');
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : sk.game.error);
      setBusy(false);
    }
  };

  return (
    <Screen>
      <header className={styles.header}>
        <span className={styles.brand}>{sk.brand}</span>
        <h1 className={styles.title}>{sk.join.title}</h1>
        <p className={styles.subtitle}>{sk.join.subtitle}</p>
      </header>

      <label className={styles.field}>
        <span>{sk.join.pin}</span>
        <input
          className={styles.pin}
          inputMode="numeric"
          autoComplete="off"
          maxLength={PIN_LENGTH}
          value={pin}
          onChange={(event) => setPin(event.target.value.replace(/\D/g, ''))}
        />
      </label>

      <label className={styles.field}>
        <span>{sk.join.name}</span>
        <input
          className={styles.name}
          maxLength={30}
          autoComplete="nickname"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>

      {lobby && lobby.status !== 'FINISHED' && (
        <fieldset className={styles.teams}>
          <legend>{sk.join.pickTeam}</legend>
          {lobby.teams.map((team) => (
            <button
              key={team.id}
              type="button"
              role="radio"
              aria-checked={teamId === team.id}
              className={teamId === team.id ? styles.teamPicked : styles.team}
              onClick={() => setTeamId(team.id)}
            >
              <span>{team.name}</span>
              <span className={styles.count}>{sk.join.members(team.memberCount)}</span>
            </button>
          ))}
        </fieldset>
      )}

      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}

      <Button
        className={styles.submit}
        disabled={busy || !lobby || lobby.status === 'FINISHED'}
        onClick={submit}
      >
        {sk.join.submit}
      </Button>
    </Screen>
  );
}
