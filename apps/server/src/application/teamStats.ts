import type { MemberStatsView, TeamStatsView } from '@office-games/shared';
import type { GameProgress } from '../domain/gameProgress.js';
import type { Session } from '../domain/session.js';

/** Questions every team plays: the decks drawn when the session started (none before that). */
export function totalQuestions(session: Session): number {
  return Object.values(session.decks ?? {}).reduce((sum, deck) => sum + deck.length, 0);
}

function percent(part: number, whole: number): number {
  return whole === 0 ? 0 : Math.min(100, Math.round((part / whole) * 100));
}

/** Answer counts of one team across all games, plus what each current member contributed. */
export function teamStats(
  session: Session,
  teamId: string,
  allProgress: readonly GameProgress[],
): TeamStatsView {
  const records = allProgress
    .filter((progress) => progress.teamId === teamId)
    .flatMap((progress) => progress.records);
  const answered = records.filter((record) => record.outcome === 'ANSWERED');
  const correct = answered.filter((record) => record.isCorrect).length;
  const total = totalQuestions(session);

  const members: MemberStatsView[] = session.players
    .filter((player) => player.teamId === teamId)
    .map((player) => {
      const own = answered.filter((record) => record.submittedBy === player.id);
      return {
        id: player.id,
        name: player.name,
        answered: own.length,
        correct: own.filter((record) => record.isCorrect).length,
        wrong: own.filter((record) => !record.isCorrect).length,
        points: own.reduce((sum, record) => sum + record.points, 0),
      };
    });

  return {
    answered: answered.length,
    correct,
    wrong: answered.length - correct,
    expired: records.length - answered.length,
    totalQuestions: total,
    progressPct: percent(records.length, total),
    members,
  };
}
