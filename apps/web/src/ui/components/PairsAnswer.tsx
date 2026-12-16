import { useRef, useState, type PointerEvent } from 'react';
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
  /** Dragging a left item onto a right item pairs them directly. */
  onPair: (leftIndex: number, rightIndex: number) => void;
}

const DRAG_THRESHOLD_PX = 8;

interface Drag {
  index: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  moved: boolean;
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
  onPair,
}: PairsAnswerProps) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const justDragged = useRef(false);

  const start = (event: PointerEvent<HTMLElement>, index: number) => {
    if (disabled) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag({
      index,
      startX: event.clientX,
      startY: event.clientY,
      x: event.clientX,
      y: event.clientY,
      moved: false,
    });
  };

  const track = (event: PointerEvent<HTMLElement>) => {
    if (!drag) return;
    const moved =
      drag.moved ||
      Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > DRAG_THRESHOLD_PX;
    setDrag({ ...drag, x: event.clientX, y: event.clientY, moved });
  };

  const drop = (event: PointerEvent<HTMLElement>) => {
    if (!drag) return;
    if (drag.moved) {
      // The click that follows a drag must not also select the item.
      justDragged.current = true;
      const target = document
        .elementFromPoint(event.clientX, event.clientY)
        ?.closest<HTMLElement>('[data-right-index]');
      if (target) onPair(drag.index, Number(target.dataset.rightIndex));
    }
    setDrag(null);
  };

  const select = (index: number) => {
    if (justDragged.current) {
      justDragged.current = false;
      return;
    }
    onLeft(index);
  };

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
                onClick={() => select(index)}
                onPointerDown={(event) => start(event, index)}
                onPointerMove={track}
                onPointerUp={drop}
                onPointerCancel={() => setDrag(null)}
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
              <li key={text} data-right-index={index}>
                <button
                  type="button"
                  disabled={disabled}
                  className={drag?.moved ? styles.target : styles.item}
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
      {drag?.moved && (
        <span className={styles.ghost} style={{ left: drag.x, top: drag.y }}>
          {left[drag.index]}
        </span>
      )}
    </div>
  );
}
