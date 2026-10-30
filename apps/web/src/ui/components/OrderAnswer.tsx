import { sk } from '../../i18n/sk';
import styles from './OrderAnswer.module.css';

interface OrderAnswerProps {
  items: string[];
  /** order[k] is the index of the item shown at position k. */
  order: number[];
  disabled: boolean;
  onChange: (order: number[]) => void;
}

/** Arranges items with up and down buttons; touch friendly, no dragging. */
export function OrderAnswer({ items, order, disabled, onChange }: OrderAnswerProps) {
  const move = (position: number, delta: -1 | 1) => {
    const next = [...order];
    [next[position], next[position + delta]] = [
      next[position + delta] as number,
      next[position] as number,
    ];
    onChange(next);
  };

  return (
    <div className={styles.wrap}>
      <p className={styles.hint}>{sk.game.orderHint}</p>
      <ol className={styles.list}>
        {order.map((itemIndex, position) => {
          const text = items[itemIndex] as string;
          return (
            <li key={itemIndex} className={styles.row}>
              <span className={styles.position}>{position + 1}</span>
              <span className={styles.text}>{text}</span>
              <button
                type="button"
                className={styles.move}
                aria-label={sk.game.moveUp(text)}
                disabled={disabled || position === 0}
                onClick={() => move(position, -1)}
              >
                ▲
              </button>
              <button
                type="button"
                className={styles.move}
                aria-label={sk.game.moveDown(text)}
                disabled={disabled || position === order.length - 1}
                onClick={() => move(position, 1)}
              >
                ▼
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
