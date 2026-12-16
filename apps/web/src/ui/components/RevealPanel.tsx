import type { AnswerDto, RevealView } from '@office-games/shared';
import { useEffect, useState } from 'react';
import { isFastAnswer, pickCheer } from '../../feedback/cheers';
import { useAnimatedNumber } from '../../hooks/useAnimatedNumber';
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
  /** Play the result animation and show a remark; the review of old answers stays calm. */
  celebrate?: boolean;
  /** Correct answers in a row, shown as a flame from three on. */
  streak?: number;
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

const STREAK_BADGE_FROM = 3;

export function RevealPanel({
  reveal,
  ownAnswer,
  answeredByName,
  celebrate = false,
  streak = 0,
}: RevealPanelProps) {
  // Points count up from zero when the result is new.
  const [target, setTarget] = useState(celebrate ? 0 : reveal.points);
  useEffect(() => setTarget(reveal.points), [reveal.points]);
  const shownPoints = useAnimatedNumber(target);

  const verdict = reveal.outcome === 'EXPIRED' ? 'expired' : reveal.isCorrect ? 'correct' : 'wrong';
  const title = { correct: sk.game.correct, wrong: sk.game.wrong, expired: sk.game.expired }[
    verdict
  ];

  const cheer = celebrate
    ? pickCheer(verdict, reveal.questionId, isFastAnswer(reveal.basePoints, reveal.bonusPoints))
    : null;
  const motion = celebrate ? (verdict === 'correct' ? styles.pop : styles.shake) : '';

  return (
    <div className={styles.panel}>
      <Card className={`${styles.banner} ${styles[verdict]} ${motion}`} aria-live="polite">
        <span className={styles.title}>{title}</span>
        <span className={styles.points}>+{shownPoints} b</span>
        {cheer && (
          <span className={styles.cheer}>
            {cheer}
            {verdict === 'correct' && streak >= STREAK_BADGE_FROM && (
              <span className={styles.streak}> · {sk.cheers.streak(streak)}</span>
            )}
          </span>
        )}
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
