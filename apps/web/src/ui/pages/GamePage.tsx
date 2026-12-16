import { useEffect, useRef, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import type { AnswerDto } from '@office-games/shared';
import { ApiError } from '../../api/client';
import { playerApi } from '../../api/playerApi';
import { useResultFeedback } from '../../hooks/useResultFeedback';
import { useAnswerClaim } from '../../hooks/useAnswerClaim';
import { formatClock, useCountdown, useSessionClock } from '../../hooks/useCountdown';
import { useResource } from '../../hooks/useResource';
import { CATEGORY_LABELS, sk } from '../../i18n/sk';
import { hasTeam, usePlayerStore, type TeamMember } from '../../player/playerStore';
import { useRealtime } from '../../realtime/useRealtime';
import { AnswerPanel } from '../components/AnswerPanel';
import { Button, ButtonLink } from '../components/Button';
import { Card } from '../components/Card';
import { Confetti } from '../components/Confetti';
import { ConnectionBadge } from '../components/ConnectionBadge';
import { HintPanel } from '../components/HintPanel';
import { MediaView } from '../components/MediaView';
import { PromptText } from '../components/PromptText';
import { QuestionTimer } from '../components/QuestionTimer';
import { GameReviewList } from '../components/GameReviewList';
import { RevealPanel } from '../components/RevealPanel';
import { Screen } from '../components/Screen';
import styles from './GamePage.module.css';

/** After a deadline passes, ask the server again: its sweeper resolves the question within ~1 s. */
const EXPIRY_REFETCH_DELAYS_MS = [900, 2500];

export function GamePage() {
  const identity = usePlayerStore((state) => state.identity);
  const { gameId } = useParams<{ gameId: string }>();
  if (!identity || !gameId) return <Navigate to="/" replace />;
  if (!hasTeam(identity)) return <Navigate to="/play" replace />;
  return <GameView identity={identity} gameId={gameId} />;
}

function GameView({ identity, gameId }: { identity: TeamMember; gameId: string }) {
  const { sessionId, teamId, playerId } = identity;
  const game = useResource(
    () => playerApi.game(sessionId, teamId, gameId),
    [sessionId, teamId, gameId],
  );
  const dashboard = useResource(() => playerApi.dashboard(sessionId, teamId), [sessionId, teamId]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const reloadAll = () => {
    game.reload();
    dashboard.reload();
  };
  const connection = useRealtime(sessionId, teamId, reloadAll);

  const state = game.data;
  const running = dashboard.data?.sessionStatus === 'RUNNING';
  const sessionClock = useSessionClock(
    dashboard.data?.remainingMs ?? null,
    dashboard.data?.elapsedMs ?? 0,
    dashboard.receivedAt,
    running,
  );
  const questionRemaining = useCountdown(
    state?.question?.remainingMs ?? null,
    game.receivedAt,
    running,
  );

  const expired = running && state?.question?.opened === true && questionRemaining === 0;
  useEffect(() => {
    if (!expired) return;
    const timers = EXPIRY_REFETCH_DELAYS_MS.map((delay) => window.setTimeout(reloadAll, delay));
    return () => timers.forEach((timer) => window.clearTimeout(timer));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expired, state?.question?.id]);

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setMessage(null);
    try {
      await action();
    } catch (failure) {
      // A teammate may have answered first; the refetch below shows the current state.
      if (failure instanceof ApiError && failure.code === 'QUESTION_MISMATCH')
        setMessage(sk.game.alreadyAnswered);
      else setMessage(failure instanceof ApiError ? failure.message : sk.game.error);
    } finally {
      reloadAll();
      setBusy(false);
    }
  };

  const openQuestion = (questionId: string) =>
    run(() => playerApi.openQuestion(sessionId, teamId, gameId, questionId));
  const revealHint = (questionId: string) =>
    run(() => playerApi.revealHint(sessionId, teamId, gameId, questionId));
  const submit = (questionId: string, answer: AnswerDto) =>
    run(() => playerApi.answer(sessionId, teamId, gameId, questionId, playerId, answer));

  useResultFeedback(state?.lastResult ?? null, state?.streak ?? 0, Boolean(state));

  // Confetti only for a game that was finished right here, not for one opened again later.
  const sawQuestion = useRef(false);
  const [finishedLive, setFinishedLive] = useState(false);
  useEffect(() => {
    if (!state) return;
    if (state.question) sawQuestion.current = true;
    else if (sawQuestion.current) setFinishedLive(true);
  }, [state]);

  const claimAnswer = useAnswerClaim(
    {
      sessionId,
      teamId,
      gameId,
      playerId,
      questionId: state?.question?.opened ? state.question.id : null,
    },
    (holderName) => {
      setMessage(sk.game.answerLocked(holderName));
      reloadAll();
    },
  );

  if (
    game.error instanceof ApiError &&
    (game.error.status === 404 || game.error.status === 403 || game.error.status === 401)
  )
    return <Navigate to="/play" replace />;
  if (!state || !dashboard.data) {
    return (
      <Screen>
        <p role="status">{game.error ? sk.game.error : sk.loading}</p>
        {game.error && <Button onClick={reloadAll}>{sk.retry}</Button>}
      </Screen>
    );
  }

  const { question, lastResult } = state;
  const teammateAnswering =
    state.answering && state.answering.playerId !== playerId ? state.answering : null;
  const sessionStatus = dashboard.data.sessionStatus;
  const gameTitle = dashboard.data.games.find((g) => g.gameId === gameId)?.title;

  return (
    <Screen fit dense>
      <ConnectionBadge state={connection} />
      <header className={styles.header}>
        <ButtonLink
          variant="ghost"
          to="/play"
          className={styles.back}
          aria-label={sk.game.backToTeam}
        >
          ‹ {sk.back}
        </ButtonLink>
        <div className={styles.gameLine}>
          <strong>{gameTitle}</strong>
          {question && (
            <span>
              {sk.dashboard.questionOf(
                !question.opened && lastResult ? question.index : question.index + 1,
                state.total,
              )}
            </span>
          )}
        </div>
        <div className={styles.stats}>
          <span className={styles.session}>{formatClock(sessionClock.ms)}</span>
          <span className={styles.score}>{dashboard.data.score} b</span>
        </div>
      </header>

      {sessionStatus !== 'RUNNING' && (
        <p role="status" className={styles.notice}>
          {sk.game.sessionNotRunning[sessionStatus as 'LOBBY' | 'PAUSED' | 'FINISHED']}
        </p>
      )}
      {teammateAnswering && question?.opened && (
        <p role="status" className={styles.notice}>
          {sk.game.teammateAnswering(teammateAnswering.playerName)}
        </p>
      )}
      {message && (
        <p role="alert" className={styles.notice}>
          {message}
        </p>
      )}

      {question === null ? (
        <div className={styles.reveal}>
          <Card className={styles.done}>
            <h1 className={styles.doneTitle}>{sk.game.completedTitle}</h1>
            <p>{sk.game.completedText(state.points)}</p>
            {state.total > 0 && state.streak === state.total && (
              <p className={styles.perfect}>{sk.cheers.perfectGame}</p>
            )}
          </Card>
          {finishedLive && state.points > 0 && <Confetti />}
          <CompletedReview
            sessionId={sessionId}
            teamId={teamId}
            gameId={gameId}
            playerId={playerId}
            answered={state.answered}
          />
          {/* Same spot as "next question", so the main button never jumps. */}
          <div className={styles.actions}>
            <ButtonLink to="/play">{sk.game.backToTeam}</ButtonLink>
          </div>
        </div>
      ) : question.opened ? (
        <div key={question.id} className={styles.question}>
          {questionRemaining !== null && (
            <QuestionTimer remainingMs={questionRemaining} limitSec={question.timeLimitSec} />
          )}
          <Card className={styles.prompt}>
            {question.category && (
              <span className={styles.topic}>{CATEGORY_LABELS[question.category]}</span>
            )}
            <div className={styles.promptText}>
              <PromptText text={question.prompt} />
            </div>
          </Card>
          {question.media && (
            <div className={styles.media}>
              <MediaView media={question.media} />
            </div>
          )}
          {question.hints && question.hintsTotal && (
            <HintPanel
              hints={question.hints}
              total={question.hintsTotal}
              disabled={busy || !running || expired || teammateAnswering !== null}
              onReveal={() => revealHint(question.id)}
            />
          )}
          <AnswerPanel
            question={question}
            disabled={busy || !running || expired || teammateAnswering !== null}
            onSubmit={(answer) => submit(question.id, answer)}
            onActivity={claimAnswer}
          />
        </div>
      ) : lastResult ? (
        <div className={styles.reveal}>
          <RevealPanel
            reveal={lastResult}
            ownAnswer={lastResult.submittedBy === playerId}
            celebrate
            streak={state.streak}
          />
          <div className={styles.actions}>
            <Button disabled={busy || !running} onClick={() => openQuestion(question.id)}>
              {sk.game.next(question.index + 1, state.total)}
            </Button>
          </div>
        </div>
      ) : (
        <div className={styles.reveal}>
          <Card className={styles.intro}>
            <h1 className={styles.introTitle}>{gameTitle}</h1>
            <p>{sk.game.startHint(question.timeLimitSec)}</p>
          </Card>
          <div className={styles.actions}>
            <Button disabled={busy || !running} onClick={() => openQuestion(question.id)}>
              {sk.game.start}
            </Button>
          </div>
        </div>
      )}
    </Screen>
  );
}

/** A finished game goes straight to its answers, which scroll while the way back stays in place. */
function CompletedReview(props: {
  sessionId: string;
  teamId: string;
  gameId: string;
  playerId: string;
  answered: number;
}) {
  const { sessionId, teamId, gameId, playerId, answered } = props;
  const review = useResource(
    () => playerApi.review(sessionId, teamId, gameId),
    [sessionId, teamId, gameId, answered],
  );

  return (
    <div className={styles.review}>
      {review.data ? (
        <GameReviewList review={review.data} playerId={playerId} />
      ) : (
        <p role="status">{review.error ? sk.game.error : sk.loading}</p>
      )}
    </div>
  );
}
