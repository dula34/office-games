import type { Melody } from '@office-games/shared';
import { scheduleMelody } from './melodyScheduler';

export interface MelodyPlayback {
  stop(): void;
}

const MASTER_VOLUME = 0.25;
const ATTACK_SEC = 0.02;

/** Plays a melody with a simple synth. Must be called from a user gesture (browser autoplay rules). */
export function playMelody(melody: Melody, onEnd?: () => void): MelodyPlayback {
  const context = new AudioContext();
  void context.resume();

  const master = context.createGain();
  master.gain.value = MASTER_VOLUME;
  master.connect(context.destination);

  const { notes, totalSec } = scheduleMelody(melody);
  const origin = context.currentTime + 0.05;

  for (const note of notes) {
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    const start = origin + note.startSec;
    const end = start + note.durationSec;

    oscillator.type = 'triangle';
    oscillator.frequency.value = note.frequencyHz;
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(1, start + ATTACK_SEC);
    envelope.gain.exponentialRampToValueAtTime(0.001, end);

    oscillator.connect(envelope).connect(master);
    oscillator.start(start);
    oscillator.stop(end + 0.05);
  }

  const timer = window.setTimeout(() => onEnd?.(), (totalSec + 0.1) * 1000);

  return {
    stop() {
      window.clearTimeout(timer);
      void context.close();
    },
  };
}
