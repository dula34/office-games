import { describe, expect, it } from 'vitest';
import { noteToFrequency, scheduleMelody } from './melodyScheduler';

describe('noteToFrequency', () => {
  it('maps reference pitches', () => {
    expect(noteToFrequency('A4')).toBeCloseTo(440, 5);
    expect(noteToFrequency('C4')).toBeCloseTo(261.626, 2);
    expect(noteToFrequency('A5')).toBeCloseTo(880, 5);
  });

  it('handles sharps and flats as the same pitch', () => {
    expect(noteToFrequency('D#4')).toBeCloseTo(noteToFrequency('Eb4'), 5);
    expect(noteToFrequency('F#4')).toBeGreaterThan(noteToFrequency('F4'));
  });

  it('rejects invalid names', () => {
    expect(() => noteToFrequency('H4')).toThrow();
    expect(() => noteToFrequency('R')).toThrow();
  });
});

describe('scheduleMelody', () => {
  it('places notes on a timeline and keeps rests silent', () => {
    const schedule = scheduleMelody({
      tempoBpm: 60,
      notes: [
        ['C4', 1],
        ['R', 0.5],
        ['E4', 2],
      ],
    });

    expect(schedule.notes).toHaveLength(2);
    expect(schedule.notes[0]).toMatchObject({ startSec: 0 });
    expect(schedule.notes[1]).toMatchObject({ startSec: 1.5 });
    expect(schedule.totalSec).toBe(3.5);
  });

  it('shortens each sounding note slightly to separate repeated notes', () => {
    const [note] = scheduleMelody({ tempoBpm: 120, notes: [['C4', 1]] }).notes;

    expect(note!.durationSec).toBeLessThan(0.5);
    expect(note!.durationSec).toBeGreaterThan(0.4);
  });
});
