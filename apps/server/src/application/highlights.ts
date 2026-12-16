import type { AwardView, HighlightView } from '@office-games/shared';
import { isCompleted, progressPoints, type GameProgress } from '../domain/gameProgress.js';
import type { Game } from '../domain/question.js';
import type { BonusRun } from '../domain/bonus.js';
import type { Session } from '../domain/session.js';

export const HIGHLIGHT_LIMIT = 6;
const STREAK_MILESTONES = [3, 5, 10, 15, 20];
const MIN_ANSWERS_FOR_ACCURACY = 3;

interface TimedRecord {
  teamId: string;
  gameId: string;
  isCorrect: boolean;
  outcome: 'ANSWERED' | 'EXPIRED';
  points: number;
  bonusPoints: number;
  submittedBy: string | null;
  atActiveMs: number;
}

function timeline(progress: readonly GameProgress[]): TimedRecord[] {
  return progress
    .flatMap((entry) =>
      entry.records.map((record) => ({
        teamId: entry.teamId,
        gameId: entry.gameId,
        isCorrect: record.isCorrect,
        outcome: record.outcome,
        points: record.points,
        bonusPoints: record.bonusPoints,
        submittedBy: record.submittedBy,
        atActiveMs: record.resolvedAtActiveMs,
      })),
    )
    .sort((a, b) => a.atActiveMs - b.atActiveMs);
}

function teamLook(session: Session, teamId: string) {
  const team = session.teams.find((candidate) => candidate.id === teamId);
  return { teamId, teamName: team?.name ?? '', teamAvatar: team?.avatar ?? '' };
}

/** Longest run of correct answers per team, in the order the team answered. */
function streakEvents(session: Session, records: readonly TimedRecord[]): HighlightView[] {
  const current = new Map<string, number>();
  const events: HighlightView[] = [];
  for (const record of records) {
    const run = record.isCorrect ? (current.get(record.teamId) ?? 0) + 1 : 0;
    current.set(record.teamId, run);
    if (STREAK_MILESTONES.includes(run)) {
      events.push({
        kind: 'STREAK',
        ...teamLook(session, record.teamId),
        gameTitle: '',
        value: run,
        otherTeamName: null,
        atActiveMs: record.atActiveMs,
      });
    }
  }
  return events;
}

/** Replays the answers and reports every moment a different team took the lead. */
function leadChangeEvents(session: Session, records: readonly TimedRecord[]): HighlightView[] {
  const scores = new Map<string, number>();
  const events: HighlightView[] = [];
  let leader: string | null = null;
  for (const record of records) {
    if (record.points <= 0) continue;
    const total = (scores.get(record.teamId) ?? 0) + record.points;
    scores.set(record.teamId, total);
    const leaderScore = leader === null ? -1 : (scores.get(leader) ?? 0);
    if (record.teamId === leader || total <= leaderScore) continue;
    if (leader !== null) {
      events.push({
        kind: 'LEAD_CHANGE',
        ...teamLook(session, record.teamId),
        gameTitle: '',
        value: 0,
        otherTeamName: teamLook(session, leader).teamName,
        atActiveMs: record.atActiveMs,
      });
    }
    leader = record.teamId;
  }
  return events;
}

function gameEvents(
  session: Session,
  progress: readonly GameProgress[],
  games: readonly Game[],
): HighlightView[] {
  return progress.filter(isCompleted).map((entry): HighlightView => {
    const perfect = entry.records.every((record) => record.isCorrect);
    const lastAt = Math.max(0, ...entry.records.map((record) => record.resolvedAtActiveMs));
    return {
      kind: perfect ? 'PERFECT_GAME' : 'GAME_COMPLETED',
      ...teamLook(session, entry.teamId),
      gameTitle: games.find((game) => game.id === entry.gameId)?.title ?? entry.gameId,
      value: progressPoints(entry),
      otherTeamName: null,
      atActiveMs: lastAt,
    };
  });
}

function bonusEvents(session: Session, runs: readonly BonusRun[]): HighlightView[] {
  return runs.map((run) => ({
    kind: 'BONUS_RUN',
    ...teamLook(session, run.teamId),
    gameTitle: '',
    value: run.score,
    otherTeamName: null,
    atActiveMs: run.playedAtActiveMs,
  }));
}

/** The latest notable moments, newest first; derived from the answers, nothing is stored. */
export function computeHighlights(
  session: Session,
  progress: readonly GameProgress[],
  games: readonly Game[],
  runs: readonly BonusRun[],
): HighlightView[] {
  const records = timeline(progress);
  return [
    ...streakEvents(session, records),
    ...leadChangeEvents(session, records),
    ...gameEvents(session, progress, games),
    ...bonusEvents(session, runs),
  ]
    .sort((a, b) => b.atActiveMs - a.atActiveMs)
    .slice(0, HIGHLIGHT_LIMIT);
}

interface PlayerTally {
  playerId: string;
  teamId: string;
  answered: number;
  correct: number;
}

function tallyPlayers(session: Session, records: readonly TimedRecord[]): PlayerTally[] {
  const tallies = new Map<string, PlayerTally>();
  for (const record of records) {
    if (record.outcome !== 'ANSWERED' || record.submittedBy === null) continue;
    const tally = tallies.get(record.submittedBy) ?? {
      playerId: record.submittedBy,
      teamId: record.teamId,
      answered: 0,
      correct: 0,
    };
    tally.answered += 1;
    if (record.isCorrect) tally.correct += 1;
    tallies.set(record.submittedBy, tally);
  }
  return [...tallies.values()].filter((tally) =>
    session.players.some((player) => player.id === tally.playerId),
  );
}

function bestStreak(records: readonly TimedRecord[]): { teamId: string; length: number } | null {
  const current = new Map<string, number>();
  let best: { teamId: string; length: number } | null = null;
  for (const record of records) {
    const run = record.isCorrect ? (current.get(record.teamId) ?? 0) + 1 : 0;
    current.set(record.teamId, run);
    if (run >= 2 && run > (best?.length ?? 0)) best = { teamId: record.teamId, length: run };
  }
  return best;
}

/** Live prizes for the best performances so far; a category stays out until someone earns it. */
export function computeAwards(session: Session, progress: readonly GameProgress[]): AwardView[] {
  const records = timeline(progress);
  const tallies = tallyPlayers(session, records);
  const playerName = (id: string) => session.players.find((player) => player.id === id)?.name ?? '';
  const awards: AwardView[] = [];

  const mvp = [...tallies].sort((a, b) => b.correct - a.correct || a.answered - b.answered)[0];
  if (mvp && mvp.correct > 0) {
    awards.push({
      kind: 'MVP',
      playerName: playerName(mvp.playerId),
      ...teamLook(session, mvp.teamId),
      value: mvp.correct,
    });
  }

  const fastest = records
    .filter((record) => record.bonusPoints > 0 && record.submittedBy !== null)
    .sort((a, b) => b.bonusPoints - a.bonusPoints)[0];
  if (fastest?.submittedBy) {
    awards.push({
      kind: 'LIGHTNING',
      playerName: playerName(fastest.submittedBy),
      ...teamLook(session, fastest.teamId),
      value: fastest.bonusPoints,
    });
  }

  const streak = bestStreak(records);
  if (streak) {
    awards.push({
      kind: 'STREAK',
      playerName: null,
      ...teamLook(session, streak.teamId),
      value: streak.length,
    });
  }

  const accurate = tallies
    .filter((tally) => tally.answered >= MIN_ANSWERS_FOR_ACCURACY && tally.correct > 0)
    .map((tally) => ({ tally, pct: Math.round((tally.correct / tally.answered) * 100) }))
    .sort((a, b) => b.pct - a.pct || b.tally.answered - a.tally.answered)[0];
  if (accurate) {
    awards.push({
      kind: 'ACCURACY',
      playerName: playerName(accurate.tally.playerId),
      ...teamLook(session, accurate.tally.teamId),
      value: accurate.pct,
    });
  }

  return awards;
}
