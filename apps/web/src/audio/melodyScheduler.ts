import type { Melody } from '@office-games/shared';

export interface ScheduledNote {
  frequencyHz: number;
  startSec: number;
  durationSec: number;
}

export interface MelodySchedule {
  notes: ScheduledNote[];
  totalSec: number;
}

const SEMITONES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const NOTE_PATTERN = /^([A-G])([#b]?)(\d)$/;
/** Fraction of a note's length that actually sounds, leaving a small gap between notes. */
const ARTICULATION = 0.92;

export function noteToFrequency(name: string): number {
  const match = NOTE_PATTERN.exec(name);
  if (!match) throw new Error(`Invalid note name: ${name}`);
  const [, letter, accidental, octave] = match as unknown as [string, string, string, string];
  const offset = accidental === '#' ? 1 : accidental === 'b' ? -1 : 0;
  const midi = 12 * (Number(octave) + 1) + (SEMITONES[letter] as number) + offset;
  return 440 * 2 ** ((midi - 69) / 12);
}

export function scheduleMelody(melody: Melody): MelodySchedule {
  const secondsPerBeat = 60 / melody.tempoBpm;
  const notes: ScheduledNote[] = [];
  let cursorSec = 0;

  for (const [name, beats] of melody.notes) {
    const lengthSec = beats * secondsPerBeat;
    if (name !== 'R') {
      notes.push({
        frequencyHz: noteToFrequency(name),
        startSec: cursorSec,
        durationSec: lengthSec * ARTICULATION,
      });
    }
    cursorSec += lengthSec;
  }
  return { notes, totalSec: cursorSec };
}
