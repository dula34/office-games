import { sk } from '../i18n/sk';

export type Verdict = 'correct' | 'wrong' | 'expired';

function hash(text: string): number {
  let value = 0;
  for (const char of text) value = (value * 31 + char.charCodeAt(0)) >>> 0;
  return value;
}

/** A short remark for a result; the same question always gets the same one, so it never flickers. */
export function pickCheer(verdict: Verdict, key: string, fast: boolean): string {
  if (verdict === 'correct' && fast) return sk.cheers.fast;
  const options = sk.cheers[verdict];
  return options[hash(key) % options.length] as string;
}

/** A correct answer that earned at least half of its base points again as a speed bonus. */
export function isFastAnswer(basePoints: number, bonusPoints: number): boolean {
  return bonusPoints > 0 && bonusPoints * 2 >= basePoints;
}
