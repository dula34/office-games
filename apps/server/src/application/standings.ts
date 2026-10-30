import {
  isCompleted,
  lastScoredAtActiveMs,
  progressPoints,
  type GameProgress,
} from '../domain/gameProgress.js';
import { rankTeams, type RankedTeam } from '../domain/leaderboard.js';
import type { Session } from '../domain/session.js';

export function computeLeaderboard(session: Session, allProgress: GameProgress[]): RankedTeam[] {
  return rankTeams(
    session.teams.map((team) => {
      const own = allProgress.filter((progress) => progress.teamId === team.id);
      const scoredTimes = own
        .map(lastScoredAtActiveMs)
        .filter((time): time is number => time !== null);
      return {
        teamId: team.id,
        score: own.reduce((sum, progress) => sum + progressPoints(progress), 0),
        lastScoredAtActiveMs: scoredTimes.length === 0 ? null : Math.max(...scoredTimes),
        completedGames: own.filter(isCompleted).length,
      };
    }),
  );
}
