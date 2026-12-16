import { useEffect, useState, type FormEvent } from 'react';
import {
  BONUS_ATTEMPTS_DEFAULT,
  BONUS_ATTEMPTS_MAX,
  estimateGameSeconds,
  requiredMinutes,
  QUESTION_CATEGORIES,
  type GameInfoView,
  type QuestionCategory,
  type TeamSelection,
} from '@office-games/shared';
import { ApiError } from '../../api/client';
import { hostApi } from '../../api/hostApi';
import { useHostStore } from '../../host/hostStore';
import { CATEGORY_LABELS, sk } from '../../i18n/sk';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import styles from './Host.module.css';

const DEFAULT_QUESTIONS_PER_GAME = 6;
const DEFAULT_MINUTES = 35;
const MAX_MINUTES = 480;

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
  const [minutes, setMinutes] = useState(String(DEFAULT_MINUTES));
  const [noTimer, setNoTimer] = useState(false);
  const [teamSize, setTeamSize] = useState('4');
  const [noTeamLimit, setNoTeamLimit] = useState(false);
  const [mode, setMode] = useState<TeamSelection>('PLAYERS');
  const [enabled, setEnabled] = useState<string[] | null>(null);
  const [topics, setTopics] = useState<QuestionCategory[]>([...QUESTION_CATEGORIES]);
  const [keepQr, setKeepQr] = useState(true);
  const [bonusAttempts, setBonusAttempts] = useState(String(BONUS_ATTEMPTS_DEFAULT));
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

  const isEnabled = (game: GameInfoView) => enabled === null || enabled.includes(game.id);
  // What each game offers once the chosen games and topics are applied.
  const available = (game: GameInfoView) =>
    isEnabled(game) ? topics.reduce((sum, topic) => sum + (game.categoryCounts[topic] ?? 0), 0) : 0;
  const largest = Math.max(1, ...games.map(available));
  const teamsLimited = mode === 'AUTO' || !noTeamLimit;

  const questionsWanted = (game: GameInfoView): number | null => {
    const own = perGame[game.id] ?? '';
    if (validCount(own, available(game))) return Number(own);
    return allQuestions || !validCount(questions, largest) ? null : Number(questions);
  };
  // Every team plays the same questions, so this is what one team gets in total.
  const playedGames = games.filter((game) => isEnabled(game) && available(game) > 0);
  const totalQuestions = playedGames.reduce(
    (sum, game) => sum + Math.min(questionsWanted(game) ?? available(game), available(game)),
    0,
  );
  const neededMinutes = requiredMinutes(
    games
      .filter(isEnabled)
      .reduce((sum, game) => sum + estimateGameSeconds(game, topics, questionsWanted(game)), 0),
  );

  const minutesOk = noTimer || validCount(minutes, MAX_MINUTES);
  const shorterThanRecommended = !noTimer && minutesOk && Number(minutes) < neededMinutes;
  const teamSizeOk = !teamsLimited || validCount(teamSize, 20);
  const globalOk = allQuestions || validCount(questions, largest);
  const perGameOk = games.every((game) => {
    const text = perGame[game.id] ?? '';
    return text === '' || validCount(text, available(game));
  });
  const bonusOk = /^\d+$/.test(bonusAttempts) && Number(bonusAttempts) <= BONUS_ATTEMPTS_MAX;
  const topicsOk = topics.length > 0;
  const gamesOk = games.some(isEnabled);
  const valid = minutesOk && teamSizeOk && globalOk && perGameOk && topicsOk && gamesOk && bonusOk;

  const submit = async (event: FormEvent, startNow = false) => {
    event.preventDefault();
    setBusy(true);
    try {
      const gameLimits = Object.fromEntries(
        Object.entries(perGame)
          .filter(
            ([id, text]) =>
              text !== '' && games.some((game) => game.id === id && available(game) > 0),
          )
          .map(([id, text]) => [id, Number(text)]),
      );
      const session = await hostApi.create(token, {
        durationMinutes: noTimer ? null : Number(minutes),
        maxTeamSize: teamsLimited ? Number(teamSize) : null,
        teamSelection: mode,
        questionLimit: allQuestions ? null : Number(questions),
        gameLimits,
        bonusAttempts: Number(bonusAttempts),
        ...(topics.length < QUESTION_CATEGORIES.length && { categories: topics }),
        ...(enabled !== null && enabled.length < games.length && { gameIds: enabled }),
        joinQrVisible: keepQr,
      });
      if (startNow) {
        // If starting fails the host still lands on the lobby, where "start" can be pressed again.
        await hostApi.action(token, session.id, 'start').catch(() => undefined);
      }
      setSessionId(session.id);
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) return setToken(null);
      setError(failure instanceof ApiError ? failure.message : sk.game.error);
      setBusy(false);
    }
  };

  return (
    <Card className={styles.wide}>
      <form className={styles.form} onSubmit={submit}>
        <h1 className={styles.title}>{sk.host.newSession}</h1>

        <div className={styles.formColumns}>
          <div className={styles.formColumn}>
            <label className={styles.field}>
              <span>{sk.host.duration}</span>
              <input
                type="number"
                min={1}
                max={MAX_MINUTES}
                disabled={noTimer}
                value={minutes}
                onChange={(event) => {
                  setMinutes(event.target.value);
                }}
              />
            </label>
            {games.length > 0 && (
              <span className={styles.muted}>
                {sk.host.questionTotal(totalQuestions, playedGames.length)}
              </span>
            )}
            {!noTimer && (
              <span className={styles.muted}>
                {shorterThanRecommended
                  ? sk.host.shorterThanRecommended(neededMinutes)
                  : sk.host.minimumMinutes(neededMinutes)}
              </span>
            )}
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={noTimer}
                onChange={(e) => setNoTimer(e.target.checked)}
              />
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
                {mode === 'AUTO' && (
                  <span className={styles.muted}> · {sk.host.noTeamLimitAuto}</span>
                )}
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

            <label className={styles.field}>
              <span>
                {sk.bonus.attempts}
                <span className={styles.muted}> · {sk.bonus.attemptsHint}</span>
              </span>
              <input
                type="number"
                min={0}
                max={BONUS_ATTEMPTS_MAX}
                value={bonusAttempts}
                onChange={(event) => setBonusAttempts(event.target.value)}
              />
            </label>

            <label className={styles.check}>
              <input
                type="checkbox"
                checked={keepQr}
                onChange={(e) => setKeepQr(e.target.checked)}
              />
              <span>
                {sk.host.keepJoinQr}
                <span className={styles.muted}> · {sk.host.keepJoinQrHint}</span>
              </span>
            </label>
          </div>
          <div className={styles.formColumn}>
            <fieldset className={styles.teams}>
              <legend>{sk.host.gamesTitle}</legend>
              <div className={styles.topics}>
                {games.map((game) => (
                  <label key={game.id} className={styles.topic}>
                    <input
                      type="checkbox"
                      checked={isEnabled(game)}
                      onChange={(event) => {
                        const current = enabled ?? games.map((g) => g.id);
                        setEnabled(
                          event.target.checked
                            ? games
                                .map((g) => g.id)
                                .filter((id) => id === game.id || current.includes(id))
                            : current.filter((id) => id !== game.id),
                        );
                      }}
                    />
                    <span>{game.title}</span>
                  </label>
                ))}
              </div>
              {!gamesOk && (
                <p role="alert" className={styles.error}>
                  {sk.host.noGame}
                </p>
              )}
              <p className={styles.muted}>{sk.host.gamesHint}</p>
            </fieldset>

            <fieldset className={styles.teams}>
              <legend>{sk.host.topics}</legend>
              <div className={styles.topics}>
                {QUESTION_CATEGORIES.map((topic) => (
                  <label key={topic} className={styles.topic}>
                    <input
                      type="checkbox"
                      checked={topics.includes(topic)}
                      onChange={(event) =>
                        setTopics(
                          event.target.checked
                            ? QUESTION_CATEGORIES.filter((c) => c === topic || topics.includes(c))
                            : topics.filter((c) => c !== topic),
                        )
                      }
                    />
                    <span>{CATEGORY_LABELS[topic]}</span>
                  </label>
                ))}
              </div>
              {!topicsOk && (
                <p role="alert" className={styles.error}>
                  {sk.host.noTopic}
                </p>
              )}
              <p className={styles.muted}>{sk.host.topicsHint}</p>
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
                  const offered = available(game);
                  const ok = text === '' || validCount(text, offered);
                  return (
                    <label key={game.id} className={styles.gameRow}>
                      <span className={styles.gameName}>
                        {game.title}{' '}
                        <span className={styles.muted}>
                          {!isEnabled(game)
                            ? sk.host.gameOff
                            : offered === 0
                              ? sk.host.noQuestionsInTopics
                              : sk.host.available(offered)}
                        </span>
                      </span>
                      <input
                        type="number"
                        min={1}
                        max={offered}
                        disabled={offered === 0}
                        aria-label={game.title}
                        aria-invalid={!ok}
                        value={text}
                        placeholder={allQuestions ? String(offered) : questions}
                        onChange={(event) =>
                          setPerGame({ ...perGame, [game.id]: event.target.value })
                        }
                      />
                    </label>
                  );
                })}
              </details>
            </fieldset>
          </div>
        </div>

        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
        <div className={styles.submitRow}>
          <Button type="submit" variant="secondary" disabled={busy || !valid}>
            {sk.host.create}
          </Button>
          <Button type="button" disabled={busy || !valid} onClick={(event) => submit(event, true)}>
            {sk.host.createAndStart}
          </Button>
        </div>
        <p className={styles.muted}>{sk.host.createHint}</p>
      </form>
    </Card>
  );
}
