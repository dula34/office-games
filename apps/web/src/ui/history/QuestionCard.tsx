import type { QuestionStatView } from '@office-games/shared';
import { sk } from '../../i18n/sk';
import { MediaView } from '../components/MediaView';
import styles from './QuestionCard.module.css';

const BAD_BELOW_PCT = 40;
const GOOD_FROM_PCT = 70;

function tone(pct: number): 'bad' | 'mid' | 'good' {
  if (pct < BAD_BELOW_PCT) return 'bad';
  return pct >= GOOD_FROM_PCT ? 'good' : 'mid';
}

function answerText(question: QuestionStatView): string {
  if (question.answerType !== 'boolean') return question.correctAnswer;
  return question.correctAnswer === 'true' ? sk.history.true : sk.history.false;
}

/** One question with what it was about, the right answer and how often it was solved. */
export function QuestionCard({ question }: { question: QuestionStatView }) {
  const { media, options, correctAnswer } = question;
  return (
    <li className={styles.card}>
      {media && (
        <div className={styles.media}>
          <MediaView media={media} />
        </div>
      )}
      <div className={styles.body}>
        <p className={styles.prompt}>{question.prompt}</p>
        {options.length > 0 ? (
          <ul className={styles.options}>
            {options.map((option) => (
              <li key={option} className={option === correctAnswer ? styles.right : undefined}>
                {option}
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.answer}>
            <span className={styles.label}>{sk.history.columns.correctAnswer}</span>
            {answerText(question)}
          </p>
        )}
        <p className={styles.meta}>
          {question.gameTitle} · {sk.history.attemptsCount(question.attempts)}
        </p>
      </div>
      <div className={styles.score} data-tone={tone(question.correctPct)}>
        <strong>{question.correctPct} %</strong>
        <span className={styles.bar} aria-hidden="true">
          <span style={{ width: `${question.correctPct}%` }} />
        </span>
      </div>
    </li>
  );
}
