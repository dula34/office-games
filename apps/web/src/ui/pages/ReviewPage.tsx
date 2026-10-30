import { Navigate, useParams } from 'react-router-dom';
import { playerApi } from '../../api/playerApi';
import { useResource } from '../../hooks/useResource';
import { sk } from '../../i18n/sk';
import { hasTeam, usePlayerStore, type TeamMember } from '../../player/playerStore';
import { ButtonLink } from '../components/Button';
import { RevealPanel } from '../components/RevealPanel';
import { Screen } from '../components/Screen';
import styles from './ReviewPage.module.css';

export function ReviewPage() {
  const identity = usePlayerStore((state) => state.identity);
  const { gameId } = useParams<{ gameId: string }>();
  if (!identity || !gameId) return <Navigate to="/" replace />;
  if (!hasTeam(identity)) return <Navigate to="/play" replace />;
  return <ReviewView identity={identity} gameId={gameId} />;
}

function ReviewView({ identity, gameId }: { identity: TeamMember; gameId: string }) {
  const { sessionId, teamId, playerId } = identity;
  const review = useResource(
    () => playerApi.review(sessionId, teamId, gameId),
    [sessionId, teamId, gameId],
  );
  const data = review.data;

  return (
    <Screen>
      <header className={styles.header}>
        <ButtonLink variant="ghost" to="/play" className={styles.back}>
          ‹ {sk.back}
        </ButtonLink>
        <h1 className={styles.title}>{data?.title ?? sk.review.title}</h1>
      </header>
      {!data && <p role="status">{review.error ? sk.game.error : sk.loading}</p>}
      {data && (
        <>
          <p className={styles.summary}>
            {sk.review.summary(data.items.length, data.total, data.points)}
          </p>
          {data.items.length === 0 && <p>{sk.review.empty}</p>}
          <ol className={styles.list}>
            {data.items.map((item) => (
              <li key={item.questionId} className={styles.item}>
                <span className={styles.number}>{item.index + 1}.</span>
                <RevealPanel
                  reveal={item}
                  ownAnswer={item.submittedBy === playerId}
                  answeredByName={item.submittedByName}
                />
              </li>
            ))}
          </ol>
        </>
      )}
    </Screen>
  );
}
