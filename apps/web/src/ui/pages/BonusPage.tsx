import { useCallback, useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { BONUS_POINTS_PER_OBSTACLE } from '@office-games/shared';
import { ApiError } from '../../api/client';
import { playerApi } from '../../api/playerApi';
import { FlappyCanvas, type FlappyResult } from '../../bonus/FlappyCanvas';
import { useResource } from '../../hooks/useResource';
import { sk } from '../../i18n/sk';
import { hasTeam, usePlayerStore, type TeamMember } from '../../player/playerStore';
import { useRealtime } from '../../realtime/useRealtime';
import { Button, ButtonLink } from '../components/Button';
import { Card } from '../components/Card';
import { Screen } from '../components/Screen';
import styles from './BonusPage.module.css';

type Phase = 'intro' | 'playing' | 'result';

export function BonusPage() {
  const identity = usePlayerStore((state) => state.identity);
  if (!identity) return <Navigate to="/" replace />;
  if (!hasTeam(identity)) return <Navigate to="/play" replace />;
  return <BonusView identity={identity} />;
}

function BonusView({ identity }: { identity: TeamMember }) {
  const { sessionId, teamId, playerId } = identity;
  const dashboard = useResource(() => playerApi.dashboard(sessionId, teamId), [sessionId, teamId]);
  useRealtime(sessionId, teamId, dashboard.reload);
  const [phase, setPhase] = useState<Phase>('intro');
  const [seed, setSeed] = useState(1);
  const [starting, setStarting] = useState(false);
  const runTokenRef = useRef<string | null>(null);
  const [last, setLast] = useState<{ result: FlappyResult; record: boolean } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const bonus = dashboard.data?.bonus;
  const best = bonus?.bestScore ?? 0;

  const finish = useCallback(
    async (result: FlappyResult) => {
      setPhase('result');
      setLast({ result, record: result.score > best });
      const runToken = runTokenRef.current;
      runTokenRef.current = null;
      if (!runToken) return;
      try {
        await playerApi.bonusRun(sessionId, teamId, playerId, { ...result, runToken });
      } catch (failure) {
        setMessage(failure instanceof ApiError ? failure.message : sk.game.error);
      } finally {
        dashboard.reload();
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sessionId, teamId, playerId, best],
  );

  if (dashboard.error instanceof ApiError && dashboard.error.status === 404)
    return <Navigate to="/play" replace />;
  if (!dashboard.data || !bonus) {
    return (
      <Screen>
        <p role="status">{dashboard.error ? sk.game.error : sk.loading}</p>
      </Screen>
    );
  }
  const unavailable = bonus.status === 'DISABLED' || bonus.status === 'LOCKED';
  if (unavailable && phase !== 'result') return <Navigate to="/play" replace />;

  const attemptsLeft = bonus.attemptsMax - bonus.attemptsUsed;
  const running = dashboard.data.sessionStatus === 'RUNNING';
  const canPlay = bonus.status === 'AVAILABLE' && running;

  const start = async () => {
    setMessage(null);
    setStarting(true);
    try {
      const { runToken } = await playerApi.startBonus(sessionId, teamId);
      runTokenRef.current = runToken;
      setSeed(Math.floor(Math.random() * 2 ** 31));
      setPhase('playing');
    } catch (failure) {
      setMessage(failure instanceof ApiError ? failure.message : sk.game.error);
      dashboard.reload();
    } finally {
      setStarting(false);
    }
  };

  return (
    <Screen fit>
      <header className={styles.header}>
        <ButtonLink variant="ghost" to="/play" className={styles.back}>
          ‹ {sk.back}
        </ButtonLink>
        <span className={styles.stats}>
          {sk.bonus.attemptsLeft(Math.max(0, attemptsLeft), bonus.attemptsMax)}
        </span>
      </header>

      {phase === 'playing' ? (
        <div className={styles.stage}>
          <FlappyCanvas key={seed} seed={seed} onGameOver={finish} />
        </div>
      ) : (
        <div className={styles.panel}>
          <Card className={styles.card}>
            <h1 className={styles.title}>{sk.bonus.title}</h1>
            {phase === 'result' && last ? (
              <>
                <p className={styles.big}>{sk.bonus.result(last.result.score)}</p>
                {last.record && last.result.score > 0 && (
                  <p className={styles.record}>{sk.bonus.record}</p>
                )}
              </>
            ) : (
              <p>{sk.bonus.rules(BONUS_POINTS_PER_OBSTACLE)}</p>
            )}
            <p className={styles.best}>{sk.bonus.best(bonus.bestScore, bonus.points)}</p>
            {message && <p role="alert">{message}</p>}
            {!running && (
              <p role="status">
                {
                  sk.game.sessionNotRunning[
                    dashboard.data.sessionStatus as 'LOBBY' | 'PAUSED' | 'FINISHED'
                  ]
                }
              </p>
            )}
          </Card>
          <div className={styles.actions}>
            {canPlay ? (
              <Button disabled={starting} onClick={() => void start()}>
                {phase === 'result' ? sk.bonus.again : sk.bonus.play}
              </Button>
            ) : (
              <ButtonLink to="/play">
                {bonus.status === 'EXHAUSTED' ? sk.bonus.noAttempts : sk.back}
              </ButtonLink>
            )}
          </div>
        </div>
      )}
    </Screen>
  );
}
