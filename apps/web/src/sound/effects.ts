export type EffectKind = 'correct' | 'wrong' | 'streak';

export interface Tone {
  frequency: number;
  /** Seconds after the effect starts. */
  at: number;
  length: number;
  wave: OscillatorType;
}

/** Short synthesized jingles, so the app ships no audio files. */
export const EFFECTS: Record<EffectKind, Tone[]> = {
  correct: [
    { frequency: 523, at: 0, length: 0.14, wave: 'sine' },
    { frequency: 659, at: 0.1, length: 0.14, wave: 'sine' },
    { frequency: 784, at: 0.2, length: 0.24, wave: 'sine' },
  ],
  wrong: [
    { frequency: 196, at: 0, length: 0.2, wave: 'triangle' },
    { frequency: 147, at: 0.16, length: 0.3, wave: 'triangle' },
  ],
  streak: [
    { frequency: 523, at: 0, length: 0.12, wave: 'sine' },
    { frequency: 659, at: 0.09, length: 0.12, wave: 'sine' },
    { frequency: 784, at: 0.18, length: 0.12, wave: 'sine' },
    { frequency: 1047, at: 0.27, length: 0.34, wave: 'sine' },
  ],
};

export const VIBRATIONS: Record<EffectKind, number[]> = {
  correct: [30],
  wrong: [140],
  streak: [30, 50, 30, 50, 60],
};

const VOLUME = 0.16;

/** Schedules the tones on an audio context; split out so it can be tested with a fake context. */
export function playTones(context: AudioContext, tones: readonly Tone[]): void {
  const start = context.currentTime;
  for (const tone of tones) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = tone.wave;
    oscillator.frequency.value = tone.frequency;
    const from = start + tone.at;
    const to = from + tone.length;
    gain.gain.setValueAtTime(0.0001, from);
    gain.gain.exponentialRampToValueAtTime(VOLUME, from + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, to);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(from);
    oscillator.stop(to + 0.02);
  }
}

let shared: AudioContext | null = null;

function audioContext(): AudioContext | null {
  if (shared) return shared;
  const Constructor =
    typeof window === 'undefined'
      ? undefined
      : (window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext);
  if (!Constructor) return null;
  shared = new Constructor();
  return shared;
}

/** Must run from a tap; browsers keep audio locked until the page has had one. */
export function unlockAudio(): void {
  void audioContext()?.resume();
}

export function playEffect(kind: EffectKind): void {
  const context = audioContext();
  if (!context) return;
  void context.resume().then(() => playTones(context, EFFECTS[kind]));
}

export function vibrate(kind: EffectKind): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    navigator.vibrate(VIBRATIONS[kind]);
  }
}
