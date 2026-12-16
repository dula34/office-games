import { describe, expect, it } from 'vitest';
import { sk } from '../i18n/sk';
import { isFastAnswer, pickCheer } from './cheers';

describe('pickCheer', () => {
  it('gives the same remark for the same question', () => {
    expect(pickCheer('wrong', 'q7', false)).toBe(pickCheer('wrong', 'q7', false));
    expect(sk.cheers.wrong).toContain(pickCheer('wrong', 'q7', false));
  });

  it('praises a fast correct answer specially', () => {
    expect(pickCheer('correct', 'q1', true)).toBe(sk.cheers.fast);
    expect(sk.cheers.correct).toContain(pickCheer('correct', 'q1', false));
  });
});

describe('isFastAnswer', () => {
  it('needs a speed bonus of at least half the base points', () => {
    expect(isFastAnswer(100, 50)).toBe(true);
    expect(isFastAnswer(100, 20)).toBe(false);
    expect(isFastAnswer(100, 0)).toBe(false);
  });
});
