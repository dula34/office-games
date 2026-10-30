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
  const [visible, setVisible] = useState(false);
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
        <div className={styles.field}>
          <label htmlFor="host-password">{sk.host.password}</label>
          <div className={styles.passwordRow}>
            <input
              id="host-password"
              type={visible ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
            <button
              type="button"
              className={styles.reveal}
              aria-label={visible ? sk.host.hidePassword : sk.host.showPassword}
              aria-pressed={visible}
              onClick={() => setVisible(!visible)}
            >
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
                <circle cx="12" cy="12" r="3" />
                {visible && <path d="M4 4l16 16" />}
              </svg>
            </button>
          </div>
        </div>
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
