import { useState } from 'react';
import type { AnswerDto, PublicQuestionView } from '@office-games/shared';
import { sk } from '../../i18n/sk';
import { Button } from './Button';
import styles from './AnswerPanel.module.css';

interface AnswerPanelProps {
  question: PublicQuestionView;
  disabled: boolean;
  onSubmit: (answer: AnswerDto) => void;
}

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

/** Collects an answer locally; nothing is sent until the player confirms. */
export function AnswerPanel({ question, disabled, onSubmit }: AnswerPanelProps) {
  const [choice, setChoice] = useState<number | null>(null);
  const [truth, setTruth] = useState<boolean | null>(null);
  const [estimate, setEstimate] = useState('');

  const answer: AnswerDto | null =
    question.answerType === 'choice' && choice !== null
      ? { type: 'choice', index: choice }
      : question.answerType === 'boolean' && truth !== null
        ? { type: 'boolean', value: truth }
        : question.answerType === 'number' &&
            estimate.trim() !== '' &&
            Number.isFinite(Number(estimate))
          ? { type: 'number', value: Number(estimate) }
          : null;

  return (
    <div className={styles.panel}>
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

      <p className={styles.rule}>{sk.game.teamRule}</p>
      <Button disabled={disabled || answer === null} onClick={() => answer && onSubmit(answer)}>
        {sk.game.submit}
      </Button>
    </div>
  );
}
