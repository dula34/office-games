import { useState, type FormEvent } from 'react';
import { ApiError } from '../../api/client';
import { hostApi } from '../../api/hostApi';
import { useHostStore } from '../../host/hostStore';
import { sk } from '../../i18n/sk';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import styles from './Host.module.css';

export function HostLogin() {
  const setToken = useHostStore((state) => state.setToken);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      setToken((await hostApi.login(password)).token);
    } catch (failure) {
      setError(
        failure instanceof ApiError && failure.status === 401
          ? sk.host.wrongPassword
          : sk.game.error,
      );
      setBusy(false);
    }
  };

  return (
    <Card className={styles.narrow}>
      <form className={styles.form} onSubmit={submit}>
        <h1 className={styles.title}>{sk.host.login}</h1>
        <label className={styles.field}>
          <span>{sk.host.password}</span>
          <input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
        <Button type="submit" disabled={busy || password === ''}>
          {sk.host.signIn}
        </Button>
      </form>
    </Card>
  );
}
