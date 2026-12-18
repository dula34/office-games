import { correctAnswerText, optionTexts } from './questionDescription.js';
import type {
  BonusReportView,
  FinalStatsView,
  GameReportView,
  HistoryItemView,
  PlayerReportView,
  QuestionStatView,
  ReportHighlightView,
  SessionReportView,
  TeamReportView,
} from '@office-games/shared';
import type { BonusRun } from '../domain/bonus.js';
import { bonusPoints, totalScore } from '../domain/bonus.js';
import type { AnswerRecord, GameProgress } from '../domain/gameProgress.js';
import type { ArchivedSession } from '../domain/ports.js';
import type { Game, Question } from '../domain/question.js';
import { elapsedActiveMs, type Session } from '../domain/session.js';
import { computeLeaderboard } from './standings.js';

/** Everything the report of one game is computed from. */
export interface ReportInput {
  archived: ArchivedSession;
  progress: GameProgress[];
  runs: BonusRun[];
  games: Game[];
}

const MIN_ANSWERS_FOR_ACCURACY = 3;
const MIN_PLAYER_ANSWERS = 3;
const FINALE_HIGHLIGHTS = 6;

interface Resolved {
  teamId: string;
  gameId: string;
  record: AnswerRecord;
}

export function percent(part: number, whole: number): number {
  return whole === 0 ? 0 : Math.round((part / whole) * 100);
}

function resolvedRecords(progress: readonly GameProgress[]): Resolved[] {
  return progress.flatMap((entry) =>
    entry.records.map((record) => ({ teamId: entry.teamId, gameId: entry.gameId, record })),
  );
}

/** Longest run of correct answers in the order the records were resolved. */
function longestStreak(records: readonly AnswerRecord[]): number {
  const ordered = [...records].sort((a, b) => a.resolvedAtActiveMs - b.resolvedAtActiveMs);
  let best = 0;
  let current = 0;
  for (const record of ordered) {
    current = record.isCorrect ? current + 1 : 0;
    best = Math.max(best, current);
  }
  return best;
}

export function questionIndex(
  games: readonly Game[],
): Map<string, { game: Game; question: Question }> {
  const index = new Map<string, { game: Game; question: Question }>();
  for (const game of games) {
    for (const question of game.questions) index.set(question.id, { game, question });
  }
  return index;
}

/** How each question fared, one entry per question that was resolved at least once. */
export function questionStats(
  resolved: readonly { questionId: string; record: AnswerRecord }[],
  games: readonly Game[],
): QuestionStatView[] {
  const index = questionIndex(games);
  const counts = new Map<string, { correct: number; wrong: number; expired: number }>();
  for (const { questionId, record } of resolved) {
    const entry = counts.get(questionId) ?? { correct: 0, wrong: 0, expired: 0 };
    if (record.outcome === 'EXPIRED') entry.expired++;
    else if (record.isCorrect) entry.correct++;
    else entry.wrong++;
    counts.set(questionId, entry);
  }

  const stats: QuestionStatView[] = [];
  for (const [questionId, entry] of counts) {
    const known = index.get(questionId);
    if (!known) continue;
    const attempts = entry.correct + entry.wrong + entry.expired;
    stats.push({
      questionId,
      gameId: known.game.id,
      gameTitle: known.game.title,
      prompt: known.question.prompt,
      category: known.question.category ?? null,
      answerType: known.question.answerType,
      media: known.question.media ?? null,
      options: optionTexts(known.question),
      correctAnswer: correctAnswerText(known.question),
      attempts,
      ...entry,
      correctPct: percent(entry.correct, attempts),
    });
  }
  return stats.sort((a, b) => a.correctPct - b.correctPct || b.attempts - a.attempts);
}

export function summarize(
  archived: ArchivedSession,
  progress: readonly GameProgress[],
  runs: readonly BonusRun[],
): HistoryItemView {
  const { session } = archived;
  const board = computeLeaderboard(session, [...progress], [...runs]);
  const top = board[0];
  const winnerTeam = top ? session.teams.find((team) => team.id === top.teamId) : undefined;
  const records = resolvedRecords(progress).map((entry) => entry.record);
  const answered = records.filter((record) => record.outcome === 'ANSWERED');

  return {
    sessionId: session.id,
    pin: session.pin,
    status: session.status,
    createdAtMs: archived.createdAtMs,
    lastActivityMs: archived.lastActivityMs,
    durationMs: session.durationMs,
    playedMs: elapsedActiveMs(session, archived.lastActivityMs),
    teamCount: session.teams.length,
    playerCount: session.players.length,
    winner:
      top && winnerTeam && records.length > 0
        ? { teamName: winnerTeam.name, teamAvatar: winnerTeam.avatar, score: top.score }
        : null,
    answered: answered.length,
    accuracyPct: percent(answered.filter((record) => record.isCorrect).length, answered.length),
    protected: archived.protected,
  };
}

function teamReports(
  session: Session,
  progress: readonly GameProgress[],
  runs: readonly BonusRun[],
  games: readonly Game[],
): TeamReportView[] {
  const titles = new Map(games.map((game) => [game.id, game.title]));
  return computeLeaderboard(session, [...progress], [...runs]).flatMap((standing) => {
    const team = session.teams.find((candidate) => candidate.id === standing.teamId);
    if (!team) return [];
    const own = progress.filter((entry) => entry.teamId === team.id);
    const records = own.flatMap((entry) => entry.records);
    const answered = records.filter((record) => record.outcome === 'ANSWERED');
    const correct = answered.filter((record) => record.isCorrect).length;
    return [
      {
        teamId: team.id,
        name: team.name,
        avatar: team.avatar,
        rank: standing.rank,
        score: standing.score,
        bonusPoints: bonusPoints(runs.filter((run) => run.teamId === team.id)),
        answered: answered.length,
        correct,
        wrong: answered.length - correct,
        expired: records.length - answered.length,
        accuracyPct: percent(correct, answered.length),
        bestStreak: longestStreak(records),
        members: session.players.filter((player) => player.teamId === team.id).length,
        games: own.map((entry) => ({
          gameId: entry.gameId,
          gameTitle: titles.get(entry.gameId) ?? entry.gameId,
          correct: entry.records.filter((record) => record.isCorrect).length,
          total: entry.questionIds.length,
          points: entry.records.reduce((sum, record) => sum + record.points, 0),
        })),
      },
    ];
  });
}

function playerReports(session: Session, progress: readonly GameProgress[]): PlayerReportView[] {
  const resolved = resolvedRecords(progress);
  return session.players
    .map((player): PlayerReportView => {
      const team = session.teams.find((candidate) => candidate.id === player.teamId);
      const own = resolved.filter(
        (entry) => entry.record.outcome === 'ANSWERED' && entry.record.submittedBy === player.id,
      );
      const correct = own.filter((entry) => entry.record.isCorrect).length;
      return {
        playerId: player.id,
        name: player.name,
        teamName: team?.name ?? '',
        teamAvatar: team?.avatar ?? '',
        submitted: own.length,
        correct,
        wrong: own.length - correct,
        accuracyPct: percent(correct, own.length),
        points: own.reduce((sum, entry) => sum + entry.record.points, 0),
        speedBonus: own.reduce((sum, entry) => sum + entry.record.bonusPoints, 0),
        bestStreak: longestStreak(own.map((entry) => entry.record)),
      };
    })
    .sort((a, b) => b.correct - a.correct || b.points - a.points || a.name.localeCompare(b.name));
}

function gameReports(progress: readonly GameProgress[], games: readonly Game[]): GameReportView[] {
  return games.flatMap((game) => {
    const records = progress
      .filter((entry) => entry.gameId === game.id)
      .flatMap((entry) => entry.records);
    if (records.length === 0) return [];
    return [
      {
        gameId: game.id,
        gameTitle: game.title,
        attempts: records.length,
        correctPct: percent(records.filter((record) => record.isCorrect).length, records.length),
        points: records.reduce((sum, record) => sum + record.points, 0),
      },
    ];
  });
}

function bonusReports(session: Session, runs: readonly BonusRun[]): BonusReportView[] {
  return session.teams.flatMap((team) => {
    const own = runs.filter((run) => run.teamId === team.id);
    if (own.length === 0) return [];
    const best = own.reduce((top, run) => (run.score > top.score ? run : top));
    return [
      {
        teamName: team.name,
        teamAvatar: team.avatar,
        attempts: own.length,
        totalScore: totalScore(own),
        bestScore: best.score,
        bestPlayerName: session.players.find((player) => player.id === best.playerId)?.name ?? null,
      },
    ];
  });
}

/** Counts how often a different team took the lead while the answers came in. */
function leadChanges(progress: readonly GameProgress[]): number {
  const scores = new Map<string, number>();
  let leader: string | null = null;
  let changes = 0;
  const timeline = resolvedRecords(progress).sort(
    (a, b) => a.record.resolvedAtActiveMs - b.record.resolvedAtActiveMs,
  );
  for (const { teamId, record } of timeline) {
    if (record.points <= 0) continue;
    const total = (scores.get(teamId) ?? 0) + record.points;
    scores.set(teamId, total);
    if (teamId === leader) continue;
    if (leader === null) {
      leader = teamId;
    } else if (total > (scores.get(leader) ?? 0)) {
      leader = teamId;
      changes++;
    }
  }
  return changes;
}

function highlights(
  teams: readonly TeamReportView[],
  players: readonly PlayerReportView[],
  bonus: readonly BonusReportView[],
  questions: readonly QuestionStatView[],
  progress: readonly GameProgress[],
  games: readonly Game[],
): ReportHighlightView[] {
  const result: ReportHighlightView[] = [];
  const team = (entry: TeamReportView | undefined) => ({
    teamName: entry?.name ?? null,
    teamAvatar: entry?.avatar ?? null,
  });
  const add = (
    kind: ReportHighlightView['kind'],
    value: number,
    extra: Partial<ReportHighlightView> = {},
  ) =>
    result.push({
      kind,
      teamName: null,
      teamAvatar: null,
      playerName: null,
      detail: null,
      value,
      ...extra,
    });

  const [first, second] = teams;
  if (first && second) add('CLOSE_RACE', first.score - second.score, team(first));

  const changes = leadChanges(progress);
  if (changes > 0) add('LEAD_CHANGES', changes);

  const streaker = [...teams].sort((a, b) => b.bestStreak - a.bestStreak)[0];
  if (streaker && streaker.bestStreak >= 3)
    add('LONGEST_STREAK', streaker.bestStreak, team(streaker));

  const accurate = [...teams]
    .filter((entry) => entry.answered >= MIN_ANSWERS_FOR_ACCURACY)
    .sort((a, b) => b.accuracyPct - a.accuracyPct || b.correct - a.correct)[0];
  if (accurate) add('MOST_ACCURATE', accurate.accuracyPct, team(accurate));

  const titles = new Map(games.map((game) => [game.id, game.title]));
  for (const entry of progress) {
    const complete =
      entry.records.length > 0 &&
      entry.records.length >= entry.questionIds.length &&
      entry.records.every((record) => record.isCorrect);
    if (!complete) continue;
    const owner = teams.find((candidate) => candidate.teamId === entry.teamId);
    add('PERFECT_GAME', entry.records.length, {
      ...team(owner),
      detail: titles.get(entry.gameId) ?? null,
    });
  }

  const quick = [...players].sort((a, b) => b.speedBonus - a.speedBonus)[0];
  if (quick && quick.speedBonus > 0) {
    add('BIGGEST_SPEED_BONUS', quick.speedBonus, {
      playerName: quick.name,
      teamName: quick.teamName,
      teamAvatar: quick.teamAvatar,
    });
  }

  const flyer = [...bonus].sort((a, b) => b.bestScore - a.bestScore)[0];
  if (flyer && flyer.bestScore > 0) {
    add('BEST_BONUS_RUN', flyer.bestScore, {
      teamName: flyer.teamName,
      teamAvatar: flyer.teamAvatar,
      playerName: flyer.bestPlayerName,
    });
  }

  const mvp = players.find(
    (player) => player.submitted >= MIN_PLAYER_ANSWERS && player.correct > 0,
  );
  if (mvp) {
    add('MVP_PLAYER', mvp.correct, {
      playerName: mvp.name,
      teamName: mvp.teamName,
      teamAvatar: mvp.teamAvatar,
    });
  }

  const compared = questions.filter((question) => question.attempts >= 2);
  const hardest = compared[0];
  if (hardest) add('HARDEST_QUESTION', hardest.correctPct, { detail: labelOf(hardest) });
  const easiest = compared[compared.length - 1];
  if (easiest && easiest !== hardest) {
    add('EASIEST_QUESTION', easiest.correctPct, { detail: labelOf(easiest) });
  }

  const sleepy = [...teams].sort((a, b) => b.expired - a.expired)[0];
  if (sleepy && sleepy.expired > 0) add('MOST_MISSED', sleepy.expired, team(sleepy));

  return result;
}

/** The prompt, plus the right answer when the prompt alone does not identify the question. */
function labelOf(stat: QuestionStatView): string {
  return stat.answerType === 'boolean' ? stat.prompt : `${stat.prompt} → ${stat.correctAnswer}`;
}

function analyze(session: Session, progress: GameProgress[], runs: BonusRun[], games: Game[]) {
  const resolved = resolvedRecords(progress);
  return {
    teams: teamReports(session, progress, runs, games),
    players: playerReports(session, progress),
    bonus: bonusReports(session, runs),
    questions: questionStats(
      resolved.map(({ record }) => ({ questionId: record.questionId, record })),
      games,
    ),
    resolved,
  };
}

/** The closing numbers for the big screen, computed from the same data as the report. */
export function finalStats(
  session: Session,
  progress: GameProgress[],
  runs: BonusRun[],
  games: Game[],
): FinalStatsView {
  const { teams, players, bonus, questions, resolved } = analyze(session, progress, runs, games);
  const answered = resolved.filter(({ record }) => record.outcome === 'ANSWERED');
  return {
    answered: answered.length,
    accuracyPct: percent(answered.filter(({ record }) => record.isCorrect).length, answered.length),
    highlights: highlights(teams, players, bonus, questions, progress, games).slice(
      0,
      FINALE_HIGHLIGHTS,
    ),
  };
}

export function buildReport(input: ReportInput): SessionReportView {
  const { archived, progress, runs, games } = input;
  const { session } = archived;
  const { teams, players, bonus, questions } = analyze(session, progress, runs, games);

  return {
    summary: summarize(archived, progress, runs),
    teams,
    players,
    games: gameReports(progress, games),
    questions,
    bonus,
    highlights: highlights(teams, players, bonus, questions, progress, games),
  };
}
