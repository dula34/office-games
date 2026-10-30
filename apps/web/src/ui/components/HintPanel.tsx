import { BASE_POINTS } from '@office-games/shared';
import { sk } from '../../i18n/sk';
import { Button } from './Button';
import styles from './HintPanel.module.css';

interface HintPanelProps {
  /** Hints revealed so far. */
  hints: string[];
  total: number;
  disabled: boolean;
  onReveal: () => void;
}

/** Progressive hints: each further hint takes an equal share of the base points. */
export function HintPanel({ hints, total, disabled, onReveal }: HintPanelProps) {
  const cost = Math.round(BASE_POINTS / total);
  return (
    <div className={styles.panel}>
      <ol className={styles.list} aria-label={sk.game.hintsTitle}>
        {hints.map((hint, index) => (
          <li key={index} className={styles.hint}>
            <span className={styles.label}>{sk.game.hintOf(index + 1, total)}</span>
            <span>{hint}</span>
          </li>
        ))}
      </ol>
      {hints.length < total && (
        <Button variant="secondary" disabled={disabled} onClick={onReveal}>
          {sk.game.nextHint(cost)}
        </Button>
      )}
    </div>
  );
}
