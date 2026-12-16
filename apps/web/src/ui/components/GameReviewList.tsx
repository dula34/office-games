import type { GameReviewView } from '@office-games/shared';
import { sk } from '../../i18n/sk';
import { RevealPanel } from './RevealPanel';
import styles from './GameReviewList.module.css';

/** Every answered question of a game with the result, the right answer and who answered. */
export function GameReviewList({ review, playerId }: { review: GameReviewView; playerId: string }) {
  return (
    <>
      <p className={styles.summary}>
        {sk.review.summary(review.items.length, review.total, review.points)}
      </p>
      {review.items.length === 0 && <p>{sk.review.empty}</p>}
      <ol className={styles.list}>
        {review.items.map((item) => (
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
  );
}
