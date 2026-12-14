import type { AnswerDto, RevealView } from '@office-games/shared';
import { sk } from '../../i18n/sk';
import { CodeHighlight } from './CodeHighlight';
import { LanguageCaption } from './LanguageCaption';
import styles from './RevealArrangement.module.css';

/** Shows the solution of an ordering, matching or "find the line" question next to the team's try. */
export function RevealArrangement({ reveal }: { reveal: RevealView }) {
  const { correctAnswer, givenAnswer } = reveal;

  if (correctAnswer.type === 'order') {
    const items = reveal.options ?? [];
    const sequence = (answer: AnswerDto | null) =>
      answer?.type === 'order' ? answer.order.map((index) => items[index] ?? '') : null;
    return (
      <Lists
        correctTitle={sk.game.correctOrder}
        givenTitle={sk.game.yourOrder}
        correct={sequence(correctAnswer) ?? []}
        given={reveal.isCorrect ? null : sequence(givenAnswer)}
        numbered
      />
    );
  }

  if (correctAnswer.type === 'pairs') {
    const left = reveal.pairs?.left ?? [];
    const right = reveal.pairs?.right ?? [];
    const pairs = (answer: AnswerDto | null) =>
      answer?.type === 'pairs'
        ? answer.matches.map((match, index) => `${left[index] ?? ''} — ${right[match] ?? ''}`)
        : null;
    return (
      <Lists
        correctTitle={sk.game.correctPairs}
        givenTitle={sk.game.yourPairs}
        correct={pairs(correctAnswer) ?? []}
        given={reveal.isCorrect ? null : pairs(givenAnswer)}
      />
    );
  }

  const lines = reveal.lines ?? [];
  const correctLine = correctAnswer.type === 'line' ? correctAnswer.index : -1;
  const givenLine = givenAnswer?.type === 'line' ? givenAnswer.index : -1;
  return (
    <div className={styles.listing}>
      <LanguageCaption language={reveal.language} />
      <div className={styles.code}>
        {lines.map((line, index) => (
          <div
            key={index}
            className={
              index === correctLine
                ? styles.right
                : index === givenLine
                  ? styles.wrong
                  : styles.line
            }
          >
            <span className={styles.number}>{index + 1}</span>
            <code className={styles.source}>
              {line ? <CodeHighlight code={line} language={reveal.language} /> : ' '}
            </code>
          </div>
        ))}
      </div>
      <p className={styles.legend}>
        <span className={styles.rightKey}>{sk.game.buggyLine}</span>
        {givenLine >= 0 && givenLine !== correctLine && (
          <span className={styles.wrongKey}>{sk.game.yourLine}</span>
        )}
      </p>
    </div>
  );
}

interface ListsProps {
  correctTitle: string;
  givenTitle: string;
  correct: string[];
  /** The team's own attempt; null when it was right or there was none. */
  given: string[] | null;
  numbered?: boolean;
}

function Lists({ correctTitle, givenTitle, correct, given, numbered = false }: ListsProps) {
  return (
    <div className={styles.lists}>
      <List title={correctTitle} items={correct} tone="right" numbered={numbered} />
      {given && <List title={givenTitle} items={given} tone="other" numbered={numbered} />}
    </div>
  );
}

function List({
  title,
  items,
  tone,
  numbered,
}: {
  title: string;
  items: string[];
  tone: 'right' | 'other';
  numbered: boolean;
}) {
  return (
    <section className={styles[tone]}>
      <h3 className={styles.title}>{title}</h3>
      <ol className={numbered ? styles.numbers : styles.plain}>
        {items.map((item, index) => (
          <li key={index}>{item}</li>
        ))}
      </ol>
    </section>
  );
}
