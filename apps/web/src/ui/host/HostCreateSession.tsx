import { useState, type FormEvent } from 'react';
import type { TeamSelection } from '@office-games/shared';
import { ApiError } from '../../api/client';
import { hostApi } from '../../api/hostApi';
import { useHostStore } from '../../host/hostStore';
import { sk } from '../../i18n/sk';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import styles from './Host.module.css';

const MODES: { value: TeamSelection; title: string; hint: string }[] = [
  { value: 'PLAYERS', title: sk.host.modePlayers, hint: sk.host.modePlayersHint },
  { value: 'AUTO', title: sk.host.modeAuto, hint: sk.host.modeAutoHint },
];

export function HostCreateSession({ token }: { token: string }) {
  const setSessionId = useHostStore((state) => state.setSessionId);
  const setToken = useHostStore((state) => state.setToken);
  const [minutes, setMinutes] = useState(60);
  const [teamSize, setTeamSize] = useState(4);
  const [mode, setMode] = useState<TeamSelection>('PLAYERS');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      const session = await hostApi.create(token, {
        durationMinutes: minutes,
        maxTeamSize: teamSize,
        teamSelection: mode,
      });
      setSessionId(session.id);
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) return setToken(null);
      setError(failure instanceof ApiError ? failure.message : sk.game.error);
      setBusy(false);
    }
  };

  const valid = minutes >= 1 && teamSize >= 1 && teamSize <= 20;

  return (
    <Card className={styles.narrow}>
      <form className={styles.form} onSubmit={submit}>
        <h1 className={styles.title}>{sk.host.newSession}</h1>
        <label className={styles.field}>
          <span>{sk.host.duration}</span>
          <input
            type="number"
            min={1}
            max={480}
            value={minutes}
            onChange={(event) => setMinutes(Number(event.target.value))}
          />
        </label>
        <label className={styles.field}>
          <span>{sk.host.teamSize}</span>
          <input
            type="number"
            min={1}
            max={20}
            value={teamSize}
            onChange={(event) => setTeamSize(Number(event.target.value))}
          />
        </label>

        <fieldset className={styles.teams}>
          <legend>{sk.host.teamMode}</legend>
          {MODES.map((option) => (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={mode === option.value}
              className={mode === option.value ? styles.modePicked : styles.mode}
              onClick={() => setMode(option.value)}
            >
              <span className={styles.strong}>{option.title}</span>
              <span className={styles.muted}>{option.hint}</span>
            </button>
          ))}
        </fieldset>

        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
        <Button type="submit" disabled={busy || !valid}>
          {sk.host.create}
        </Button>
      </form>
    </Card>
  );
}
