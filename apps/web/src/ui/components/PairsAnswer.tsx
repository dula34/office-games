import { sk } from '../../i18n/sk';
import styles from './PairsAnswer.module.css';

interface PairsAnswerProps {
  left: string[];
  right: string[];
  /** matches[i] is the index of the right item paired with left item i, or null. */
  matches: (number | null)[];
  /** The left item waiting for its partner on the right. */
  active: number | null;
  disabled: boolean;
  onLeft: (index: number) => void;
  onRight: (index: number) => void;
}

/** Two columns: tap an item on the left, then its partner on the right. Pairs share a number. */
export function PairsAnswer({
  left,
  right,
  matches,
  active,
  disabled,
  onLeft,
  onRight,
}: PairsAnswerProps) {
  return (
    <div className={styles.wrap}>
      <p className={styles.hint}>{sk.game.pairsHint}</p>
      <div className={styles.columns}>
        <ul className={styles.column} aria-label={sk.game.pairsLeft}>
          {left.map((text, index) => (
            <li key={text}>
              <button
                type="button"
                aria-pressed={active === index}
                disabled={disabled}
                className={active === index ? styles.active : styles.item}
                onClick={() => onLeft(index)}
              >
                <span className={matches[index] === null ? styles.emptyBadge : styles.badge}>
                  {index + 1}
                </span>
                <span className={styles.text}>{text}</span>
              </button>
            </li>
          ))}
        </ul>
        <ul className={styles.column} aria-label={sk.game.pairsRight}>
          {right.map((text, index) => {
            const owner = matches.indexOf(index);
            return (
              <li key={text}>
                <button
                  type="button"
                  disabled={disabled}
                  className={styles.item}
                  onClick={() => onRight(index)}
                >
                  <span className={owner < 0 ? styles.emptyBadge : styles.badge}>
                    {owner < 0 ? '' : owner + 1}
                  </span>
                  <span className={styles.text}>{text}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
