import { useRef, useState, type PointerEvent } from 'react';
import { sk } from '../../i18n/sk';
import { dropPosition, moveItem } from './dragReorder';
import styles from './OrderAnswer.module.css';

interface OrderAnswerProps {
  items: string[];
  /** order[k] is the index of the item shown at position k. */
  order: number[];
  disabled: boolean;
  onChange: (order: number[]) => void;
}

interface Drag {
  itemIndex: number;
  /** Pointer position inside the dragged row when it was grabbed. */
  grabOffset: number;
  /** How far the row is pulled from its slot, so it follows the finger. */
  shift: number;
}

/** Arranges items by dragging the handle; the up and down buttons remain for precise or keyboard use. */
export function OrderAnswer({ items, order, disabled, onChange }: OrderAnswerProps) {
  const list = useRef<HTMLOListElement>(null);
  const rows = useRef(new Map<number, HTMLLIElement>());
  const [drag, setDrag] = useState<Drag | null>(null);

  const move = (position: number, delta: -1 | 1) =>
    onChange(moveItem(order, position, position + delta));

  const start = (event: PointerEvent<HTMLElement>, itemIndex: number) => {
    const row = rows.current.get(itemIndex);
    if (disabled || !row || !list.current) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const top = list.current.getBoundingClientRect().top + row.offsetTop;
    setDrag({ itemIndex, grabOffset: event.clientY - top, shift: 0 });
  };

  const track = (event: PointerEvent<HTMLElement>) => {
    const row = drag && rows.current.get(drag.itemIndex);
    if (!drag || !row || !list.current) return;
    const listTop = list.current.getBoundingClientRect().top;
    const rowTop = event.clientY - drag.grabOffset - listTop;
    const middles = order
      .filter((itemIndex) => itemIndex !== drag.itemIndex)
      .map((itemIndex) => {
        const other = rows.current.get(itemIndex) as HTMLLIElement;
        return other.offsetTop + other.offsetHeight / 2;
      });
    const target = dropPosition(middles, rowTop + row.offsetHeight / 2);
    const current = order.indexOf(drag.itemIndex);
    if (target !== current) onChange(moveItem(order, current, target));
    setDrag({ ...drag, shift: rowTop - row.offsetTop });
  };

  const stop = () => setDrag(null);

  return (
    <div className={styles.wrap}>
      <p className={styles.hint}>{sk.game.orderHint}</p>
      <ol className={styles.list} ref={list}>
        {order.map((itemIndex, position) => {
          const text = items[itemIndex] as string;
          const dragged = drag?.itemIndex === itemIndex;
          return (
            <li
              key={itemIndex}
              ref={(element) => {
                if (element) rows.current.set(itemIndex, element);
                else rows.current.delete(itemIndex);
              }}
              className={dragged ? styles.dragging : styles.row}
              style={dragged ? { transform: `translateY(${drag.shift}px)` } : undefined}
            >
              <span
                className={styles.handle}
                aria-hidden="true"
                onPointerDown={(event) => start(event, itemIndex)}
                onPointerMove={track}
                onPointerUp={stop}
                onPointerCancel={stop}
              >
                ⠿
              </span>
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
