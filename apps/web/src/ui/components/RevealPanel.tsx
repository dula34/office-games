import type { AnswerDto, RevealView } from '@office-games/shared';
import { CATEGORY_LABELS, sk } from '../../i18n/sk';
import { Card } from './Card';
import { PromptText } from './PromptText';
import { RevealArrangement } from './RevealArrangement';
import styles from './RevealPanel.module.css';

interface RevealPanelProps {
  reveal: RevealView;
  ownAnswer: boolean;
  /** Teammate who answered; when given it replaces the generic "you or a teammate" line. */
  answeredByName?: string | null;
}

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

function describe(answer: AnswerDto, reveal: RevealView): string {
  if (answer.type === 'choice') return reveal.options?.[answer.index] ?? '';
  if (answer.type === 'boolean') return answer.value ? sk.game.true : sk.game.false;
  if (answer.type === 'number') return String(answer.value);
  return '';
}

function same(a: AnswerDto | null, b: AnswerDto | null): boolean {
  return a !== null && b !== null && JSON.stringify(a) === JSON.stringify(b);
}

export function RevealPanel({ reveal, ownAnswer, answeredByName }: RevealPanelProps) {
  const verdict = reveal.outcome === 'EXPIRED' ? 'expired' : reveal.isCorrect ? 'correct' : 'wrong';
  const title = { correct: sk.game.correct, wrong: sk.game.wrong, expired: sk.game.expired }[
    verdict
  ];

  return (
    <div className={styles.panel}>
      <Card className={`${styles.banner} ${styles[verdict]}`} aria-live="polite">
        <span className={styles.title}>{title}</span>
        <span className={styles.points}>+{reveal.points} b</span>
        {reveal.points > 0 && (
          <span className={styles.detail}>
            {sk.game.breakdown(reveal.basePoints, reveal.bonusPoints)}
          </span>
        )}
        <span className={styles.detail}>
          {reveal.outcome === 'EXPIRED'
            ? sk.game.noAnswer
            : answeredByName
              ? sk.review.answeredByName(answeredByName)
              : sk.game.answeredBy(ownAnswer)}
        </span>
      </Card>

      {reveal.category && <span className={styles.topic}>{CATEGORY_LABELS[reveal.category]}</span>}
      <div className={reveal.prompt.includes('```') ? styles.promptWithCode : styles.prompt}>
        <PromptText text={reveal.prompt} />
      </div>

      {reveal.hints && (
        <ol className={styles.hints}>
          {reveal.hints.map((hint, index) => (
            <li key={index}>{hint}</li>
          ))}
        </ol>
      )}

      {reveal.answerType === 'order' ||
      reveal.answerType === 'pairs' ||
      reveal.answerType === 'line' ? (
        <RevealArrangement reveal={reveal} />
      ) : reveal.answerType === 'choice' ? (
        <ul className={styles.options}>
          {reveal.options?.map((option, index) => {
            const isCorrect = same({ type: 'choice', index }, reveal.correctAnswer);
            const isGiven = same({ type: 'choice', index }, reveal.givenAnswer);
            return (
              <li key={option} className={isCorrect ? styles.right : styles.other}>
                <span className={styles.badge}>{LETTERS[index]}</span>
                <span className={styles.optionText}>{option}</span>
                <span className={styles.tag}>
                  {isCorrect ? sk.game.correctAnswer : isGiven ? sk.game.yourAnswer : ''}
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <ul className={styles.options}>
          <li className={styles.right}>
            <span className={styles.optionText}>{describe(reveal.correctAnswer, reveal)}</span>
            <span className={styles.tag}>{sk.game.correctAnswer}</span>
          </li>
          {reveal.givenAnswer && (
            <li className={styles.other}>
              <span className={styles.optionText}>{describe(reveal.givenAnswer, reveal)}</span>
              <span className={styles.tag}>{sk.game.yourAnswer}</span>
            </li>
          )}
        </ul>
      )}

      {reveal.explanation && (
        <Card>
          <h3 className={styles.explanationTitle}>{sk.game.explanation}</h3>
          <p className={styles.explanation}>{reveal.explanation}</p>
        </Card>
      )}
    </div>
  );
}
