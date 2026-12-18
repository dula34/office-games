import { describe, expect, it } from 'vitest';
import { highlightText } from './historyFormat';

describe('highlightText', () => {
  it('words a tie and a gap differently', () => {
    const base = {
      kind: 'CLOSE_RACE' as const,
      teamName: 'Líšky',
      teamAvatar: null,
      playerName: null,
      detail: null,
    };

    expect(highlightText({ ...base, value: 0 })).toBe('Líšky vyhral len na čas');
    expect(highlightText({ ...base, value: 15 })).toBe('Líšky vyhral s náskokom 15 b');
  });

  it('names the game of a perfect run and survives missing names', () => {
    expect(
      highlightText({
        kind: 'PERFECT_GAME',
        teamName: 'Vlci',
        teamAvatar: null,
        playerName: null,
        detail: 'Kvíz',
        value: 6,
      }),
    ).toBe('Vlci dokončil Kvíz bez chyby');
    expect(
      highlightText({
        kind: 'MVP_PLAYER',
        teamName: null,
        teamAvatar: null,
        playerName: null,
        detail: null,
        value: 4,
      }),
    ).toBe('– odpovedal správne 4×');
  });
});
