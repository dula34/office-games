import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parseRtttl } from './rtttl.js';

describe('parseRtttl', () => {
  it('parses the classic Nokia example', () => {
    const melody = parseRtttl('Nokia:d=4,o=5,b=225:8e6,8d6,f#,g#,8c#6,8b,d,e,8b,8a,c#,e,2a');

    expect(melody.tempoBpm).toBe(225);
    expect(melody.notes.slice(0, 4)).toEqual([
      ['E6', 0.5],
      ['D6', 0.5],
      ['F#5', 1],
      ['G#5', 1],
    ]);
    expect(melody.notes.at(-1)).toEqual(['A5', 2]);
  });

  it('handles dotted notes before and after the octave, and pauses', () => {
    const melody = parseRtttl('x:d=4,o=5,b=100:c.,8d6.,2p,e4.');

    expect(melody.notes).toEqual([
      ['C5', 1.5],
      ['D6', 0.75],
      ['R', 2],
      ['E4', 1.5],
    ]);
  });

  it('rejects malformed input', () => {
    expect(() => parseRtttl('no-colons')).toThrow();
    expect(() => parseRtttl('x:d=4,o=5,b=100:h4')).toThrow();
    expect(() => parseRtttl('x:d=5,o=5,b=100:c')).toThrow();
    expect(() => parseRtttl('x:d=4,o=5,b=100:3c')).toThrow();
  });

  it('parses every shipped melody', () => {
    const directory = fileURLToPath(new URL('../../../content/media/melodies/', import.meta.url));
    const files = readdirSync(directory).filter((file) => file.endsWith('.rtttl'));

    expect(files.length).toBeGreaterThanOrEqual(30);
    for (const file of files) {
      expect(() => parseRtttl(readFileSync(directory + file, 'utf8')), file).not.toThrow();
    }
  });
});
