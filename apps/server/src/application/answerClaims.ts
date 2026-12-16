/** How long a claim lives without a heartbeat, so a closed phone never blocks the team for long. */
export const ANSWER_CLAIM_TTL_MS = 20_000;

export interface AnswerClaim {
  playerId: string;
  questionId: string;
  expiresAtMs: number;
}

/**
 * Who in a team is composing the answer to the open question. Short-lived and in memory only:
 * losing it on restart merely lets teammates answer at once, which the first-answer-wins rule covers.
 */
export class AnswerClaims {
  private readonly claims = new Map<string, AnswerClaim>();

  constructor(private readonly now: () => number) {}

  /** The live claim of a team for this question, if any. */
  holder(sessionId: string, teamId: string, questionId: string): AnswerClaim | null {
    const key = this.key(sessionId, teamId);
    const claim = this.claims.get(key);
    if (!claim) return null;
    if (claim.expiresAtMs <= this.now() || claim.questionId !== questionId) {
      this.claims.delete(key);
      return null;
    }
    return claim;
  }

  /** Takes or refreshes the claim; returns true when the holder changed (worth announcing). */
  claim(sessionId: string, teamId: string, questionId: string, playerId: string): boolean {
    const previous = this.holder(sessionId, teamId, questionId);
    this.claims.set(this.key(sessionId, teamId), {
      playerId,
      questionId,
      expiresAtMs: this.now() + ANSWER_CLAIM_TTL_MS,
    });
    return previous?.playerId !== playerId;
  }

  /** Drops the claim if the player holds it; returns true when something was released. */
  release(sessionId: string, teamId: string, playerId: string): boolean {
    const key = this.key(sessionId, teamId);
    if (this.claims.get(key)?.playerId !== playerId) return false;
    this.claims.delete(key);
    return true;
  }

  clearTeam(sessionId: string, teamId: string): void {
    this.claims.delete(this.key(sessionId, teamId));
  }

  private key(sessionId: string, teamId: string): string {
    return `${sessionId}:${teamId}`;
  }
}
