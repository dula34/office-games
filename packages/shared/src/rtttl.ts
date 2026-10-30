import { melodySchema, type Melody } from './melody.js';

const VALID_DURATIONS = [1, 2, 4, 8, 16, 32, 64];
const NOTE_PATTERN = /^(\d+)?([a-gp])(#)?(\.)?(\d)?(\.)?$/i;

/**
 * Parses an RTTTL ringtone ("name:d=4,o=5,b=120:8e6,8d6,p,...") into a melody.
 * Note lengths become quarter-note beats, so the tempo is the RTTTL `b` value.
 */
export function parseRtttl(source: string): Melody {
  const [, defaultsPart, notesPart, ...rest] = source.trim().split(':');
  if (defaultsPart === undefined || notesPart === undefined || rest.length > 0) {
    throw new Error('RTTTL must have the form name:defaults:notes');
  }

  const defaults = parseDefaults(defaultsPart);
  const notes = notesPart
    .split(',')
    .map((token) => token.trim())
    .filter((token) => token.length > 0)
    .map((token) => parseNote(token, defaults));

  return melodySchema.parse({ tempoBpm: defaults.bpm, notes });
}

interface Defaults {
  duration: number;
  octave: number;
  bpm: number;
}

function parseDefaults(part: string): Defaults {
  const values = new Map<string, number>();
  for (const pair of part.split(',')) {
    const [key, value] = pair.split('=').map((piece) => piece.trim());
    if (key && value) values.set(key.toLowerCase(), Number(value));
  }
  const defaults = {
    duration: values.get('d') ?? 4,
    octave: values.get('o') ?? 6,
    bpm: values.get('b') ?? 63,
  };
  if (!VALID_DURATIONS.includes(defaults.duration) || !(defaults.bpm > 0)) {
    throw new Error(`Invalid RTTTL defaults: ${part}`);
  }
  return defaults;
}

function parseNote(token: string, defaults: Defaults): [string, number] {
  const match = NOTE_PATTERN.exec(token);
  if (!match) throw new Error(`Invalid RTTTL note: ${token}`);

  const [, durationText, letter, sharp, dotBefore, octaveText, dotAfter] = match;
  const duration = durationText ? Number(durationText) : defaults.duration;
  if (!VALID_DURATIONS.includes(duration)) throw new Error(`Invalid RTTTL duration: ${token}`);

  const beats = (4 / duration) * (dotBefore || dotAfter ? 1.5 : 1);
  if (letter!.toLowerCase() === 'p') return ['R', beats];

  const octave = octaveText ? Number(octaveText) : defaults.octave;
  return [`${letter!.toUpperCase()}${sharp ?? ''}${octave}`, beats];
}
