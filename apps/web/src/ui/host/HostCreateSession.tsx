import { useEffect, useState, type FormEvent } from 'react';
import type { GameInfoView, TeamSelection } from '@office-games/shared';
import { ApiError } from '../../api/client';
import { hostApi } from '../../api/hostApi';
import { useHostStore } from '../../host/hostStore';
import { sk } from '../../i18n/sk';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import styles from './Host.module.css';

const DEFAULT_QUESTIONS_PER_GAME = 20;

const MODES: { value: TeamSelection; title: string; hint: string }[] = [
  { value: 'PLAYERS', title: sk.host.modePlayers, hint: sk.host.modePlayersHint },
  { value: 'AUTO', title: sk.host.modeAuto, hint: sk.host.modeAutoHint },
];

/** "" means empty; otherwise a whole number in 1..max. */
function validCount(text: string, max: number): boolean {
  const value = Number(text);
  return Number.isInteger(value) && value >= 1 && value <= max;
}

export function HostCreateSession({ token }: { token: string }) {
  const setSessionId = useHostStore((state) => state.setSessionId);
  const setToken = useHostStore((state) => state.setToken);
  const [games, setGames] = useState<GameInfoView[]>([]);
  const [minutes, setMinutes] = useState('60');
  const [noTimer, setNoTimer] = useState(false);
  const [teamSize, setTeamSize] = useState('4');
  const [noTeamLimit, setNoTeamLimit] = useState(false);
  const [mode, setMode] = useState<TeamSelection>('PLAYERS');
  const [allQuestions, setAllQuestions] = useState(false);
  const [questions, setQuestions] = useState(String(DEFAULT_QUESTIONS_PER_GAME));
  const [perGame, setPerGame] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    hostApi.games(token).then(setGames, (failure: unknown) => {
      if (failure instanceof ApiError && failure.status === 401) setToken(null);
    });
  }, [token, setToken]);

  const largest = Math.max(1, ...games.map((game) => game.questionCount));
  const teamsLimited = mode === 'AUTO' || !noTeamLimit;

  const minutesOk = noTimer || validCount(minutes, 480);
  const teamSizeOk = !teamsLimited || validCount(teamSize, 20);
  const globalOk = allQuestions || validCount(questions, largest);
  const perGameOk = games.every((game) => {
    const text = perGame[game.id] ?? '';
    return text === '' || validCount(text, game.questionCount);
  });
  const valid = minutesOk && teamSizeOk && globalOk && perGameOk;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      const gameLimits = Object.fromEntries(
        Object.entries(perGame)
          .filter(([, text]) => text !== '')
          .map(([id, text]) => [id, Number(text)]),
      );
      const session = await hostApi.create(token, {
        durationMinutes: noTimer ? null : Number(minutes),
        maxTeamSize: teamsLimited ? Number(teamSize) : null,
        teamSelection: mode,
        questionLimit: allQuestions ? null : Number(questions),
        gameLimits,
      });
      setSessionId(session.id);
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) return setToken(null);
      setError(failure instanceof ApiError ? failure.message : sk.game.error);
      setBusy(false);
    }
  };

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
            disabled={noTimer}
            value={minutes}
            onChange={(event) => setMinutes(event.target.value)}
          />
        </label>
        <label className={styles.check}>
          <input type="checkbox" checked={noTimer} onChange={(e) => setNoTimer(e.target.checked)} />
          <span>{sk.host.noTimer}</span>
        </label>

        <label className={styles.field}>
          <span>{sk.host.teamSize}</span>
          <input
            type="number"
            min={1}
            max={20}
            disabled={!teamsLimited}
            value={teamSize}
            onChange={(event) => setTeamSize(event.target.value)}
          />
        </label>
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={!teamsLimited}
            disabled={mode === 'AUTO'}
            onChange={(event) => setNoTeamLimit(event.target.checked)}
          />
          <span>
            {sk.host.noTeamLimit}
            {mode === 'AUTO' && <span className={styles.muted}> · {sk.host.noTeamLimitAuto}</span>}
          </span>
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

        <fieldset className={styles.teams}>
          <legend>{sk.host.questions}</legend>
          <label className={styles.field}>
            <span>{sk.host.questionsPerGame}</span>
            <input
              type="number"
              min={1}
              max={largest}
              disabled={allQuestions}
              value={questions}
              onChange={(event) => setQuestions(event.target.value)}
            />
          </label>
          {!globalOk && (
            <p role="alert" className={styles.error}>
              {sk.host.tooMany(largest)}
            </p>
          )}
          <label className={styles.check}>
            <input
              type="checkbox"
              checked={allQuestions}
              onChange={(event) => setAllQuestions(event.target.checked)}
            />
            <span>{sk.host.allQuestions}</span>
          </label>
          <p className={styles.muted}>
            {sk.host.questionsAvailable(largest)}. {sk.host.questionsNote}
          </p>

          <details className={styles.details}>
            <summary>{sk.host.perGame}</summary>
            <p className={styles.muted}>{sk.host.perGameHint}</p>
            {games.map((game) => {
              const text = perGame[game.id] ?? '';
              const ok = text === '' || validCount(text, game.questionCount);
              return (
                <label key={game.id} className={styles.gameRow}>
                  <span className={styles.gameName}>
                    {game.title}{' '}
                    <span className={styles.muted}>{sk.host.available(game.questionCount)}</span>
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={game.questionCount}
                    aria-label={game.title}
                    aria-invalid={!ok}
                    value={text}
                    placeholder={allQuestions ? String(game.questionCount) : questions}
                    onChange={(event) => setPerGame({ ...perGame, [game.id]: event.target.value })}
                  />
                </label>
              );
            })}
          </details>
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
