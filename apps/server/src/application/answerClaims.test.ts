import { describe, expect, it } from 'vitest';
import { ANSWER_CLAIM_TTL_MS, AnswerClaims } from './answerClaims.js';

describe('AnswerClaims', () => {
  it('reports the holder until the claim expires', () => {
    let now = 0;
    const claims = new AnswerClaims(() => now);
    expect(claims.claim('s', 't', 'q1', 'p1')).toBe(true);
    expect(claims.holder('s', 't', 'q1')?.playerId).toBe('p1');
    now = ANSWER_CLAIM_TTL_MS;
    expect(claims.holder('s', 't', 'q1')).toBeNull();
  });

  it('refreshes the same holder without announcing a change', () => {
    const claims = new AnswerClaims(() => 0);
    claims.claim('s', 't', 'q1', 'p1');
    expect(claims.claim('s', 't', 'q1', 'p1')).toBe(false);
  });

  it('ignores a claim made for another question', () => {
    const claims = new AnswerClaims(() => 0);
    claims.claim('s', 't', 'q1', 'p1');
    expect(claims.holder('s', 't', 'q2')).toBeNull();
  });

  it('lets only the holder release', () => {
    const claims = new AnswerClaims(() => 0);
    claims.claim('s', 't', 'q1', 'p1');
    expect(claims.release('s', 't', 'p2')).toBe(false);
    expect(claims.release('s', 't', 'p1')).toBe(true);
    expect(claims.holder('s', 't', 'q1')).toBeNull();
  });
});
