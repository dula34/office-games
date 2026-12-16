import { bestScore, bonusPoints, isBonusUnlocked, validateRun } from '../domain/bonus.js';
import { DomainError } from '../domain/errors.js';
import {
  createProgress,
  currentQuestionId,
  isCompleted,
  openQuestion,
  progressPoints,
  progressStatus,
  questionDeadlineMs,
  revealHint,
  submitAnswer,
  type AnswerRecord,
  type GameProgress,
} from '../domain/gameProgress.js';
import type { Answer, Game, Question } from '../domain/question.js';
import { prepareQuestionForSession } from '../domain/questionPresentation.js';
import type { BonusStartView, BonusView } from './views.js';
import { elapsedActiveMs, remainingMs, type Session } from '../domain/session.js';
import { isGameActive, teamQuestionOrder } from '../domain/questionSelection.js';
import { computeLeaderboard } from './standings.js';
import { teamStats } from './teamStats.js';
import type { SessionLifecycle } from './sessionLifecycle.js';
import type {
  GameStateView,
  GameSummaryView,
  PublicQuestionView,
  RevealView,
  GameReviewView,
  TeamDashboardView,
} from './views.js';

interface ActiveBonusRun {
  sessionId: string;
  teamId: string;
  playerId: string;
  startedAtMs: number;
}

export class PlayService {
  private readonly activeBonusRuns = new Map<string, ActiveBonusRun>();

  constructor(private readonly lifecycle: SessionLifecycle) {}

  private get deps() {
    return this.lifecycle.deps;
  }

  getTeamDashboard(sessionId: string, teamId: string): Promise<TeamDashboardView> {
    return this.lifecycle.withSession(sessionId, async (session) => {
      const team = requireTeam(session, teamId);
      await this.lifecycle.sweepExpiredQuestions(session, teamId);

      const [games, allProgress, allRuns] = await Promise.all([
        this.deps.content.listGames(),
        this.deps.sessions.listProgress(session.id),
        this.deps.sessions.listBonusRuns(session.id),
      ]);
      const own = allProgress.filter((progress) => progress.teamId === teamId);
      const ranking = computeLeaderboard(session, allProgress, allRuns).find(
        (r) => r.teamId === teamId,
      );
      const activeGames = games.filter((game) => isGameActive(session, game.id));

      return {
        teamId,
        teamName: team.name,
        teamAvatar: team.avatar,
        members: session.players
          .filter((player) => player.teamId === teamId)
          .map((player) => ({ id: player.id, name: player.name })),
        stats: teamStats(session, teamId, allProgress),
        score: ranking?.score ?? 0,
        rank: ranking?.rank ?? session.teams.length,
        sessionStatus: session.status,
        durationMs: session.durationMs,
        remainingMs: remainingMs(session, this.deps.clock.now()),
        elapsedMs: elapsedActiveMs(session, this.deps.clock.now()),
        bonus: bonusView(
          session,
          activeGames.map((game) => game.id),
          own,
          allRuns.filter((run) => run.teamId === teamId),
        ),
        games: activeGames.map((game) =>
          summarize(
            game,
            own.find((progress) => progress.gameId === game.id) ?? null,
            questionOrder(session, game, teamId).length,
          ),
        ),
      };
    });
  }

  getGameState(sessionId: string, teamId: string, gameId: string): Promise<GameStateView> {
    return this.lifecycle.withSession(sessionId, async (session) => {
      requireTeam(session, teamId);
      await this.lifecycle.sweepExpiredQuestions(session, teamId);
      const game = await this.requireGame(session, gameId);
      const progress = await this.deps.sessions.findProgress(session.id, teamId, gameId);
      return this.buildGameState(session, game, progress, teamId);
    });
  }

  /** Every question the team has resolved in a game, with the teammate who answered it. */
  getGameReview(sessionId: string, teamId: string, gameId: string): Promise<GameReviewView> {
    return this.lifecycle.withSession(sessionId, async (session) => {
      requireTeam(session, teamId);
      await this.lifecycle.sweepExpiredQuestions(session, teamId);
      const game = await this.requireGame(session, gameId);
      const progress = await this.deps.sessions.findProgress(session.id, teamId, gameId);
      const records = progress?.records ?? [];
      return {
        gameId,
        title: game.title,
        total: progress?.questionIds.length ?? 0,
        points: progress ? progressPoints(progress) : 0,
        items: records.flatMap((record, index) => {
          const rawQuestion = game.questions.find(
            (candidate) => candidate.id === record.questionId,
          );
          if (!rawQuestion) return [];
          const question = prepareQuestionForSession(rawQuestion, session.id);
          const author = session.players.find((player) => player.id === record.submittedBy);
          return [{ ...reveal(question, record), index, submittedByName: author?.name ?? null }];
        }),
      };
    });
  }

  /** Creates the team's progress for a game on first entry. Does not start any question timer. */
  openGame(sessionId: string, teamId: string, gameId: string): Promise<GameStateView> {
    return this.lifecycle.withSession(sessionId, async (session) => {
      requireTeam(session, teamId);
      requireRunning(session);
      const game = await this.requireGame(session, gameId);
      const existing = await this.deps.sessions.findProgress(session.id, teamId, gameId);
      if (existing) return this.buildGameState(session, game, existing, teamId);

      const created = createProgress(teamId, game, questionOrder(session, game, teamId));
      await this.lifecycle.saveProgress(session.id, created);
      return this.buildGameState(session, game, created, teamId);
    });
  }

  /** Starts the timer of the current question; `questionId` guards against double-advancing. */
  openQuestion(
    sessionId: string,
    teamId: string,
    gameId: string,
    questionId: string,
  ): Promise<GameStateView> {
    return this.lifecycle.withSession(sessionId, async (session) => {
      requireTeam(session, teamId);
      requireRunning(session);
      await this.lifecycle.sweepExpiredQuestions(session, teamId);
      const game = await this.requireGame(session, gameId);
      const existing = await this.deps.sessions.findProgress(session.id, teamId, gameId);
      const progress =
        existing ?? createProgress(teamId, game, questionOrder(session, game, teamId));

      if (currentQuestionId(progress) !== questionId) {
        throw new DomainError(
          'QUESTION_MISMATCH',
          `Question ${questionId} is not the current question`,
        );
      }
      const opened = openQuestion(progress, elapsedActiveMs(session, this.deps.clock.now()));
      if (opened !== existing) await this.lifecycle.saveProgress(session.id, opened);
      return this.buildGameState(session, game, opened, teamId);
    });
  }

  /** Shows the team the next hint of the open question; every hint lowers the base points. */
  revealHint(
    sessionId: string,
    teamId: string,
    gameId: string,
    questionId: string,
  ): Promise<GameStateView> {
    return this.lifecycle.withSession(sessionId, async (session) => {
      requireTeam(session, teamId);
      requireRunning(session);
      await this.lifecycle.sweepExpiredQuestions(session, teamId);
      const game = await this.requireGame(session, gameId);
      const rawQuestion = game.questions.find((q) => q.id === questionId);
      if (!rawQuestion)
        throw new DomainError('QUESTION_NOT_FOUND', `Question ${questionId} not found`);
      const question = prepareQuestionForSession(rawQuestion, session.id);
      const progress = await this.deps.sessions.findProgress(session.id, teamId, gameId);
      if (!progress)
        throw new DomainError('QUESTION_NOT_OPEN', `Game ${gameId} has not been started`);

      const updated = revealHint(progress, question);
      if (updated !== progress) await this.lifecycle.saveProgress(session.id, updated);
      return this.buildGameState(session, game, updated, teamId);
    });
  }

  /** The first submission of a team wins; later ones fail because the question has moved on. */
  submitAnswer(
    sessionId: string,
    teamId: string,
    gameId: string,
    playerId: string,
    questionId: string,
    answer: Answer,
  ): Promise<RevealView> {
    return this.lifecycle.withSession(sessionId, async (session) => {
      requireTeam(session, teamId);
      if (!session.players.some((p) => p.id === playerId && p.teamId === teamId)) {
        throw new DomainError('PLAYER_NOT_IN_TEAM', `Player ${playerId} is not in team ${teamId}`);
      }
      requireRunning(session);

      const game = await this.requireGame(session, gameId);
      const rawQuestion = game.questions.find((q) => q.id === questionId);
      if (!rawQuestion)
        throw new DomainError('QUESTION_NOT_FOUND', `Question ${questionId} not found`);
      const question = prepareQuestionForSession(rawQuestion, session.id);
      const progress = await this.deps.sessions.findProgress(session.id, teamId, gameId);
      if (!progress)
        throw new DomainError('QUESTION_NOT_OPEN', `Game ${gameId} has not been started`);

      const activeMs = elapsedActiveMs(session, this.deps.clock.now());
      const resolution = submitAnswer(progress, question, answer, playerId, activeMs);
      await this.lifecycle.saveProgress(session.id, resolution.progress);
      return reveal(question, resolution.record);
    });
  }

  /** Issues a one-time token recording the server start time of a bonus attempt. */
  startBonusRun(sessionId: string, teamId: string, playerId: string): Promise<BonusStartView> {
    return this.lifecycle.withSession(sessionId, async (session) => {
      requireTeam(session, teamId);
      if (!session.players.some((p) => p.id === playerId && p.teamId === teamId)) {
        throw new DomainError('PLAYER_NOT_IN_TEAM', `Player ${playerId} is not in team ${teamId}`);
      }
      requireRunning(session);

      const [games, progress, runs] = await Promise.all([
        this.deps.content.listGames(),
        this.deps.sessions.listProgress(session.id, teamId),
        this.deps.sessions.listBonusRuns(session.id, teamId),
      ]);
      const gameIds = games.filter((g) => isGameActive(session, g.id)).map((g) => g.id);
      const current = bonusView(session, gameIds, progress, runs);
      if (current.status !== 'AVAILABLE') {
        throw new DomainError('BONUS_NOT_AVAILABLE', `The bonus game is ${current.status}`);
      }

      const runToken = this.deps.ids.newToken();
      this.activeBonusRuns.set(runToken, {
        sessionId,
        teamId,
        playerId,
        startedAtMs: this.deps.clock.now(),
      });
      return { runToken };
    });
  }

  /** Records one bonus attempt. Only a team that finished every game, with attempts left, can play. */
  submitBonusRun(
    sessionId: string,
    teamId: string,
    playerId: string,
    score: number,
    durationMs: number,
    runToken?: string,
  ): Promise<BonusView> {
    return this.lifecycle.withSession(sessionId, async (session) => {
      requireTeam(session, teamId);
      if (!session.players.some((p) => p.id === playerId && p.teamId === teamId)) {
        throw new DomainError('PLAYER_NOT_IN_TEAM', `Player ${playerId} is not in team ${teamId}`);
      }
      requireRunning(session);

      let effectiveDurationMs = durationMs;
      if (runToken !== undefined) {
        const started = this.activeBonusRuns.get(runToken);
        if (
          !started ||
          started.sessionId !== sessionId ||
          started.teamId !== teamId ||
          started.playerId !== playerId
        ) {
          throw new DomainError('INVALID_ARGUMENT', 'Invalid or expired bonus run token');
        }
        this.activeBonusRuns.delete(runToken);
        const serverElapsedMs = Math.max(0, this.deps.clock.now() - started.startedAtMs);
        effectiveDurationMs = Math.min(durationMs, serverElapsedMs);
      }
      validateRun(score, effectiveDurationMs);

      const [games, progress, runs] = await Promise.all([
        this.deps.content.listGames(),
        this.deps.sessions.listProgress(session.id, teamId),
        this.deps.sessions.listBonusRuns(session.id, teamId),
      ]);
      const gameIds = games.filter((g) => isGameActive(session, g.id)).map((g) => g.id);
      const current = bonusView(session, gameIds, progress, runs);
      if (current.status !== 'AVAILABLE') {
        throw new DomainError('BONUS_NOT_AVAILABLE', `The bonus game is ${current.status}`);
      }

      const run = {
        teamId,
        playerId,
        score,
        durationMs,
        playedAtActiveMs: elapsedActiveMs(session, this.deps.clock.now()),
      };
      await this.lifecycle.saveBonusRun(session.id, run);
      return bonusView(session, gameIds, progress, [...runs, run]);
    });
  }

  private async requireGame(session: Session, gameId: string): Promise<Game> {
    const game = await this.deps.content.findGame(gameId);
    // A game without questions in the chosen topics is not part of this session.
    if (!game || !isGameActive(session, gameId)) {
      throw new DomainError('GAME_NOT_FOUND', `Game ${gameId} not found`);
    }
    return game;
  }

  private buildGameState(
    session: Session,
    game: Game,
    progress: GameProgress | null,
    teamId: string,
  ): GameStateView {
    const activeMs = elapsedActiveMs(session, this.deps.clock.now());
    const records = progress?.records ?? [];
    const lastRecord = records[records.length - 1];
    const rawLast = game.questions.find((q) => q.id === lastRecord?.questionId);
    const lastQuestion = rawLast ? prepareQuestionForSession(rawLast, session.id) : undefined;
    const order = progress?.questionIds ?? questionOrder(session, game, teamId);
    const index = records.length;
    const rawCurrent = game.questions.find((q) => q.id === order[index]);
    const current = rawCurrent ? prepareQuestionForSession(rawCurrent, session.id) : undefined;

    return {
      gameId: game.id,
      status: progress ? progressStatus(progress) : 'NOT_STARTED',
      answered: records.length,
      total: order.length,
      points: progress ? progressPoints(progress) : 0,
      question:
        current && (!progress || !isCompleted(progress))
          ? publicQuestion(current, index, progress, activeMs)
          : null,
      lastResult: lastRecord && lastQuestion ? reveal(lastQuestion, lastRecord) : null,
    };
  }
}

function bonusView(
  session: Session,
  activeGameIds: string[],
  teamProgress: GameProgress[],
  runs: { score: number }[],
): BonusView {
  const base = {
    attemptsMax: session.bonusAttempts,
    attemptsUsed: runs.length,
    bestScore: bestScore(runs as Parameters<typeof bestScore>[0]),
    points: bonusPoints(runs as Parameters<typeof bonusPoints>[0]),
  };
  if (session.bonusAttempts === 0) return { ...base, status: 'DISABLED' };
  if (!isBonusUnlocked(activeGameIds, teamProgress)) return { ...base, status: 'LOCKED' };
  return { ...base, status: runs.length >= session.bonusAttempts ? 'EXHAUSTED' : 'AVAILABLE' };
}

function requireTeam(session: Session, teamId: string) {
  const team = session.teams.find((t) => t.id === teamId);
  if (!team) throw new DomainError('TEAM_NOT_FOUND', `Team ${teamId} not found`);
  return team;
}

function requireRunning(session: Session): void {
  if (session.status !== 'RUNNING') {
    throw new DomainError(
      'SESSION_NOT_ACCEPTING_ANSWERS',
      `Session is ${session.status}, play is not possible`,
    );
  }
}

/** The questions a team plays in a game, in its own order (the session's deck, or all questions). */
function questionOrder(session: Session, game: Game, teamId: string): string[] {
  const deck = session.decks?.[game.id] ?? game.questions.map((question) => question.id);
  return teamQuestionOrder(deck, `${session.id}:${teamId}:${game.id}`);
}

function summarize(game: Game, progress: GameProgress | null, total: number): GameSummaryView {
  return {
    gameId: game.id,
    type: game.type,
    title: game.title,
    status: progress ? progressStatus(progress) : 'NOT_STARTED',
    answered: progress?.records.length ?? 0,
    total: progress?.questionIds.length ?? total,
    points: progress ? progressPoints(progress) : 0,
  };
}

function publicQuestion(
  question: Question,
  index: number,
  progress: GameProgress | null,
  activeMs: number,
): PublicQuestionView {
  const deadline = progress ? questionDeadlineMs(progress, question) : null;
  if (deadline === null) {
    // Never reveal prompt, media or options before the team starts the question timer.
    return {
      id: question.id,
      index,
      category: null,
      prompt: '',
      answerType: question.answerType,
      ...(question.answerType === 'choice' &&
        question.hints && { hintsTotal: question.hints.length }),
      timeLimitSec: question.timeLimitSec,
      opened: false,
      remainingMs: null,
    };
  }
  return {
    id: question.id,
    index,
    category: question.category ?? null,
    prompt: question.prompt,
    ...(question.media !== undefined && { media: question.media }),
    answerType: question.answerType,
    ...questionShape(question),
    ...hintsOf(question, 1 + (progress?.extraHints ?? 0)),
    ...(question.answerType === 'choice' &&
      question.hints && { hintsTotal: question.hints.length }),
    timeLimitSec: question.timeLimitSec,
    opened: true,
    remainingMs: Math.max(0, deadline - activeMs),
  };
}

/** What a player needs to see to answer (and later to review) a question, without the solution. */
function questionShape(
  question: Question,
): Pick<PublicQuestionView, 'options' | 'lines' | 'language' | 'pairs'> {
  switch (question.answerType) {
    case 'choice':
    case 'order':
      return { options: question.options };
    case 'pairs':
      return { pairs: { left: question.left, right: question.right } };
    case 'line':
      return {
        lines: question.lines,
        ...(question.language !== undefined && { language: question.language }),
      };
    default:
      return {};
  }
}

function hintsOf(question: Question, shown: number): Pick<PublicQuestionView, 'hints'> {
  return question.answerType === 'choice' && question.hints
    ? { hints: question.hints.slice(0, shown) }
    : {};
}

function correctAnswerOf(question: Question): Answer {
  switch (question.answerType) {
    case 'choice':
      return { type: 'choice', index: question.correctIndex };
    case 'boolean':
      return { type: 'boolean', value: question.correct };
    case 'number':
      return { type: 'number', value: question.correct };
    case 'order':
      return { type: 'order', order: question.correctOrder };
    case 'pairs':
      return { type: 'pairs', matches: question.correctMatches };
    case 'line':
      return { type: 'line', index: question.correctLine };
  }
}

function reveal(question: Question, record: AnswerRecord): RevealView {
  return {
    questionId: question.id,
    category: question.category ?? null,
    prompt: question.prompt,
    ...(question.media !== undefined && { media: question.media }),
    answerType: question.answerType,
    ...questionShape(question),
    ...(question.answerType === 'choice' && question.hints && { hints: question.hints }),
    outcome: record.outcome,
    isCorrect: record.isCorrect,
    basePoints: record.basePoints,
    bonusPoints: record.bonusPoints,
    points: record.points,
    givenAnswer: record.answer,
    correctAnswer: correctAnswerOf(question),
    explanation: question.explanation,
    submittedBy: record.submittedBy,
  };
}
