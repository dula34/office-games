import { useState, type FormEvent } from 'react';
import { ApiError } from '../../api/client';
import { hostApi } from '../../api/hostApi';
import { useHostStore } from '../../host/hostStore';
import { sk } from '../../i18n/sk';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import styles from './Host.module.css';

const MAX_TEAMS = 20;
const defaultTeams = (count: number) =>
  Array.from({ length: count }, (_, i) => sk.host.teamName(i + 1));

export function HostCreateSession({ token }: { token: string }) {
  const setSessionId = useHostStore((state) => state.setSessionId);
  const setToken = useHostStore((state) => state.setToken);
  const [minutes, setMinutes] = useState(60);
  const [teams, setTeams] = useState(defaultTeams(4));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      const session = await hostApi.create(token, {
        durationMinutes: minutes,
        teamNames: teams.map((name) => name.trim()),
      });
      setSessionId(session.id);
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) return setToken(null);
      setError(failure instanceof ApiError ? failure.message : sk.game.error);
      setBusy(false);
    }
  };

  const valid = minutes >= 1 && teams.length > 0 && teams.every((name) => name.trim() !== '');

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

        <fieldset className={styles.teams}>
          <legend>{sk.host.teams}</legend>
          {teams.map((name, index) => (
            <div key={index} className={styles.teamRow}>
              <input
                aria-label={sk.host.teamName(index + 1)}
                value={name}
                maxLength={30}
                onChange={(event) =>
                  setTeams(teams.map((current, i) => (i === index ? event.target.value : current)))
                }
              />
              <Button
                variant="secondary"
                className={styles.small}
                aria-label={`${sk.host.removeTeam} ${index + 1}`}
                disabled={teams.length === 1}
                onClick={() => setTeams(teams.filter((_, i) => i !== index))}
              >
                ×
              </Button>
            </div>
          ))}
          <Button
            variant="secondary"
            disabled={teams.length >= MAX_TEAMS}
            onClick={() => setTeams([...teams, sk.host.teamName(teams.length + 1)])}
          >
            {sk.host.addTeam}
          </Button>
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
