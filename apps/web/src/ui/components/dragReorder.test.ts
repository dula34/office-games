import { describe, expect, it } from 'vitest';
import { dropPosition, moveItem } from './dragReorder';

describe('moveItem', () => {
  it('moves an entry down and up', () => {
    expect(moveItem(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(moveItem(['a', 'b', 'c', 'd'], 3, 1)).toEqual(['a', 'd', 'b', 'c']);
  });

  it('ignores moves that go nowhere', () => {
    expect(moveItem(['a', 'b'], 1, 1)).toEqual(['a', 'b']);
    expect(moveItem(['a', 'b'], 0, 5)).toEqual(['a', 'b']);
  });
});

describe('dropPosition', () => {
  it('counts the rows whose middle is above the dragged row', () => {
    expect(dropPosition([20, 70, 120], 10)).toBe(0);
    expect(dropPosition([20, 70, 120], 80)).toBe(2);
    expect(dropPosition([20, 70, 120], 500)).toBe(3);
  });
});
