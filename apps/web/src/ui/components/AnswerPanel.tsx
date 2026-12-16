import { useState } from 'react';
import type { AnswerDto, PublicQuestionView } from '@office-games/shared';
import { sk } from '../../i18n/sk';
import { Button } from './Button';
import { LineAnswer } from './LineAnswer';
import { OrderAnswer } from './OrderAnswer';
import { PairsAnswer } from './PairsAnswer';
import styles from './AnswerPanel.module.css';

interface AnswerPanelProps {
  question: PublicQuestionView;
  disabled: boolean;
  onSubmit: (answer: AnswerDto) => void;
  /** Fired on the first touch of the panel, so teammates can be told someone is answering. */
  onActivity?: () => void;
}

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

/** Collects an answer locally; nothing is sent until the player confirms. */
export function AnswerPanel({ question, disabled, onSubmit, onActivity }: AnswerPanelProps) {
  const [choice, setChoice] = useState<number | null>(null);
  const [truth, setTruth] = useState<boolean | null>(null);
  const [estimate, setEstimate] = useState('');
  // The panel is remounted for every question, so the initial values come from the question.
  const [order, setOrder] = useState<number[]>(() =>
    Array.from({ length: question.options?.length ?? 0 }, (_, index) => index),
  );
  const [matches, setMatches] = useState<(number | null)[]>(() =>
    Array.from({ length: question.pairs?.left.length ?? 0 }, () => null),
  );
  const [activeLeft, setActiveLeft] = useState<number | null>(null);
  const [line, setLine] = useState<number | null>(null);

  const pickLeft = (index: number) => {
    if (matches[index] !== null) {
      setMatches(matches.map((match, i) => (i === index ? null : match)));
      setActiveLeft(index);
    } else {
      setActiveLeft(activeLeft === index ? null : index);
    }
  };

  const pairByDrag = (leftIndex: number, rightIndex: number) => {
    setMatches(
      matches.map((match, i) =>
        i === leftIndex ? rightIndex : match === rightIndex ? null : match,
      ),
    );
    setActiveLeft(null);
  };

  const pickRight = (index: number) => {
    const owner = matches.indexOf(index);
    if (activeLeft === null) {
      if (owner >= 0) {
        setMatches(matches.map((match, i) => (i === owner ? null : match)));
        setActiveLeft(owner);
      }
      return;
    }
    setMatches(
      matches.map((match, i) => (i === activeLeft ? index : match === index ? null : match)),
    );
    setActiveLeft(null);
  };

  const answer = collectAnswer(question, { choice, truth, estimate, order, matches, line });

  return (
    <div className={styles.panel} onPointerDownCapture={onActivity} onKeyDownCapture={onActivity}>
      {question.answerType === 'choice' && (
        <div className={styles.options} role="radiogroup" aria-label="Možnosti odpovede">
          {question.options?.map((option, index) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={choice === index}
              disabled={disabled}
              className={choice === index ? styles.picked : styles.option}
              onClick={() => setChoice(index)}
            >
              <span className={styles.badge}>{LETTERS[index]}</span>
              <span>{option}</span>
            </button>
          ))}
        </div>
      )}

      {question.answerType === 'boolean' && (
        <div className={styles.options} role="radiogroup" aria-label="Možnosti odpovede">
          {([true, false] as const).map((value) => (
            <button
              key={String(value)}
              type="button"
              role="radio"
              aria-checked={truth === value}
              disabled={disabled}
              className={truth === value ? styles.picked : styles.option}
              onClick={() => setTruth(value)}
            >
              {value ? sk.game.true : sk.game.false}
            </button>
          ))}
        </div>
      )}

      {question.answerType === 'number' && (
        <label className={styles.estimate}>
          <span>{sk.game.estimate}</span>
          <input
            type="number"
            inputMode="decimal"
            step="any"
            value={estimate}
            disabled={disabled}
            placeholder={sk.game.estimatePlaceholder}
            onChange={(event) => setEstimate(event.target.value)}
          />
        </label>
      )}

      {question.answerType === 'order' && (
        <OrderAnswer
          items={question.options ?? []}
          order={order}
          disabled={disabled}
          onChange={setOrder}
        />
      )}

      {question.answerType === 'pairs' && question.pairs && (
        <PairsAnswer
          left={question.pairs.left}
          right={question.pairs.right}
          matches={matches}
          active={activeLeft}
          disabled={disabled}
          onLeft={pickLeft}
          onRight={pickRight}
          onPair={pairByDrag}
        />
      )}

      {question.answerType === 'line' && (
        <LineAnswer
          lines={question.lines ?? []}
          language={question.language}
          picked={line}
          disabled={disabled}
          onPick={setLine}
        />
      )}

      <Button disabled={disabled || answer === null} onClick={() => answer && onSubmit(answer)}>
        {sk.game.submit}
      </Button>
    </div>
  );
}

interface Draft {
  choice: number | null;
  truth: boolean | null;
  estimate: string;
  order: number[];
  matches: (number | null)[];
  line: number | null;
}

/** The answer the player has put together so far, or null while it is incomplete. */
function collectAnswer(question: PublicQuestionView, draft: Draft): AnswerDto | null {
  switch (question.answerType) {
    case 'choice':
      return draft.choice === null ? null : { type: 'choice', index: draft.choice };
    case 'boolean':
      return draft.truth === null ? null : { type: 'boolean', value: draft.truth };
    case 'number':
      return draft.estimate.trim() !== '' && Number.isFinite(Number(draft.estimate))
        ? { type: 'number', value: Number(draft.estimate) }
        : null;
    case 'order':
      return { type: 'order', order: draft.order };
    case 'pairs':
      return draft.matches.every((match) => match !== null)
        ? { type: 'pairs', matches: draft.matches as number[] }
        : null;
    case 'line':
      return draft.line === null ? null : { type: 'line', index: draft.line };
  }
}
