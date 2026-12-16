import { useCallback, useEffect, useRef } from 'react';
import { ApiError } from '../api/client';
import { playerApi } from '../api/playerApi';

/** Well under the server's claim lifetime, so an active player never loses the claim. */
const HEARTBEAT_MS = 8000;

interface Target {
  sessionId: string;
  teamId: string;
  gameId: string;
  playerId: string;
  questionId: string | null;
}

/**
 * Tells the team that this player is answering the open question and keeps that claim alive.
 * `claim` is cheap to call on every touch: only the first call per question reaches the server.
 */
export function useAnswerClaim(target: Target, onRejected: (holderName: string) => void) {
  const { sessionId, teamId, gameId, playerId, questionId } = target;
  const claimedFor = useRef<string | null>(null);
  const rejected = useRef(onRejected);
  rejected.current = onRejected;

  const send = useCallback(
    async (id: string) => {
      try {
        await playerApi.claimAnswer(sessionId, teamId, gameId, id, playerId);
      } catch (failure) {
        claimedFor.current = null;
        if (failure instanceof ApiError && failure.code === 'ANSWER_LOCKED') {
          rejected.current(failure.message.replace(/ is answering.*$/, ''));
        }
      }
    },
    [sessionId, teamId, gameId, playerId],
  );

  const claim = useCallback(() => {
    if (!questionId || claimedFor.current === questionId) return;
    claimedFor.current = questionId;
    void send(questionId);
  }, [questionId, send]);

  useEffect(() => {
    if (!questionId) return;
    const timer = window.setInterval(() => {
      if (claimedFor.current === questionId) void send(questionId);
    }, HEARTBEAT_MS);
    return () => {
      window.clearInterval(timer);
      if (claimedFor.current === questionId) {
        claimedFor.current = null;
        playerApi.releaseAnswer(sessionId, teamId, gameId, playerId).catch(() => undefined);
      }
    };
  }, [questionId, send, sessionId, teamId, gameId, playerId]);

  return claim;
}
