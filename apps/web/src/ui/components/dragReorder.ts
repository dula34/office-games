/** Moves the entry at `from` so that it ends up at `to`; out-of-range or equal positions change nothing. */
export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) {
    return [...items];
  }
  const next = [...items];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved as T);
  return next;
}

/** Where a dragged row belongs: how many of the other rows have their middle above the dragged middle. */
export function dropPosition(otherMiddles: readonly number[], draggedMiddle: number): number {
  return otherMiddles.filter((middle) => middle < draggedMiddle).length;
}
