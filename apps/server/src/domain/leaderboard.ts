export interface TeamStanding {
  teamId: string;
  score: number;
  /** Session active time of the latest scoring answer, null when the team has not scored. */
  lastScoredAtActiveMs: number | null;
  completedGames: number;
}

export interface RankedTeam extends TeamStanding {
  rank: number;
}

/** Higher score first; on equal score the team that reached it earlier wins. */
export function rankTeams(standings: TeamStanding[]): RankedTeam[] {
  const sorted = [...standings].sort(
    (a, b) =>
      b.score - a.score ||
      (a.lastScoredAtActiveMs ?? Infinity) - (b.lastScoredAtActiveMs ?? Infinity) ||
      a.teamId.localeCompare(b.teamId),
  );
  return sorted.map((standing, index) => ({ ...standing, rank: index + 1 }));
}
