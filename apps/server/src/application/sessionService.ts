import {
  estimateGameSeconds,
  QUESTION_CATEGORIES,
  requiredMinutes,
  type QuestionCategory,
} from '@office-games/shared';
import { DomainError } from '../domain/errors.js';
import {
  assignPlayerToTeam,
  createSession,
  endSession,
  extendSession,
  joinPlayer,
  pauseSession,
  elapsedActiveMs,
  remainingMs,
  removePlayer,
  resumeSession,
  setJoinQrVisible,
  setLeaderboardHidden,
  startSession,
  teamMembers,
  type Player,
  type Session,
} from '../domain/session.js';
import type { RankedTeam } from '../domain/leaderboard.js';
import { computeLeaderboard } from './standings.js';
import type { SessionLifecycle } from './sessionLifecycle.js';
import { isCompleted, progressPoints, type GameProgress } from '../domain/gameProgress.js';
import type { BonusRun } from '../domain/bonus.js';
import type { Game } from '../domain/question.js';
import type {
  ActivityItemView,
  GameInfoView,
  HostSessionView,
  PlayerStateView,
  SessionOverviewView,
  TeamSelection,
} from './views.js';
import { createTeamForPlayer, formTeams, removeEmptyTeams } from '../domain/teamFormation.js';
import {
  countByCategory,
  secondsByCategory,
  effectiveQuestionCount,
  inCategories,
  isGameActive,
  isGameEnabled,
  selectDecks,
  validateQuestionLimits,
} from '../domain/questionSelection.js';

const MINUTE_MS = 60_000;
const MAX_NAME_LENGTH = 30;
const MAX_PIN_ATTEMPTS = 10;

export interface CreateSessionCommand {
  /** Null creates a game without a time limit; the host ends it. */
  durationMinutes: number | null;
  /** Optional pre-made teams; normally players create teams or the server forms them. */
  teamNames?: string[];
  /** Undefined: default size; null: no limit. */
  maxTeamSize?: number | null;
  /** Questions per game (null or undefined: all) and per-game overrides. */
  questionLimit?: number | null;
  gameLimits?: Record<string, number>;
  /** Topics to draw from; undefined or null means all. */
  categories?: QuestionCategory[] | null;
  /** Keep the join QR code on the big screen during the game. */
  joinQrVisible?: boolean;
  /** Bonus game attempts per team; 0 turns it off, undefined uses the default. */
  bonusAttempts?: number;
  /** Ids of the games to use; undefined or null means all of them. */
  gameIds?: string[] | null;
  teamSelection?: TeamSelection;
}

export interface JoinSessionCommand {
  pin: string;
  name: string;
  /** Device token from an earlier join; lets a player rejoin without creating a duplicate. */
  playerId?: string;
  teamId?: string;
  /** Create a new team for this player (name optional: the server picks a fun one). */
  createTeam?: { name?: string };
}

export class SessionService {
  constructor(
    private readonly lifecycle: SessionLifecycle,
    private readonly options: { publicUrl?: string } = {},
  ) {}

  private get deps() {
    return this.lifecycle.deps;
  }

  async createSession(command: CreateSessionCommand): Promise<Session> {
    const { ids, sessions } = this.deps;
    const games = await this.deps.content.listGames();
    const questionLimit = command.questionLimit ?? null;
    const gameLimits = command.gameLimits ?? {};
    const categories = command.categories ?? null;
    if (categories !== null && categories.length === 0) {
      throw new DomainError('INVALID_ARGUMENT', 'Choose at least one topic');
    }
    const enabledGames = command.gameIds ?? null;
    if (enabledGames !== null) {
      if (enabledGames.length === 0) {
        throw new DomainError('INVALID_ARGUMENT', 'Choose at least one game');
      }
      for (const id of enabledGames) {
        if (!games.some((game) => game.id === id)) {
          throw new DomainError('GAME_NOT_FOUND', `Game ${id} not found`);
        }
      }
    }
    // Limits are checked against what the chosen games and topics actually leave.
    const sizes = games
      .filter((game) => enabledGames === null || enabledGames.includes(game.id))
      .map((game) => ({
        id: game.id,
        title: game.title,
        count: inCategories(game.questions, categories).length,
      }))
      .filter((game) => game.count > 0);
    if (sizes.length === 0) {
      throw new DomainError('INVALID_ARGUMENT', 'The chosen topics contain no questions');
    }
    validateQuestionLimits({ questionLimit, gameLimits }, sizes);
    if (command.durationMinutes !== null) {
      const topics = categories ?? QUESTION_CATEGORIES;
      const totalSeconds = games
        .filter((game) => enabledGames === null || enabledGames.includes(game.id))
        .reduce(
          (sum, game) =>
            sum +
            estimateGameSeconds(
              {
                categoryCounts: countByCategory(game.questions),
                categorySeconds: secondsByCategory(game.questions),
              },
              topics,
              gameLimits[game.id] ?? questionLimit,
            ),
          0,
        );
      const minimum = requiredMinutes(totalSeconds);
      if (command.durationMinutes < minimum) {
        throw new DomainError(
          'INVALID_ARGUMENT',
          `The game needs at least ${minimum} minutes for the chosen questions`,
        );
      }
    }
    const session = createSession({
      id: ids.newId(),
      pin: await this.newUniquePin(),
      durationMs: command.durationMinutes === null ? null : command.durationMinutes * MINUTE_MS,
      teams: (command.teamNames ?? []).map((name) => ({ id: ids.newId(), name: cleanName(name) })),
      ...(command.maxTeamSize !== undefined && { maxTeamSize: command.maxTeamSize }),
      questionLimit,
      gameLimits,
      categories,
      enabledGames,
      ...(command.joinQrVisible !== undefined && { joinQrVisible: command.joinQrVisible }),
      ...(command.bonusAttempts !== undefined && { bonusAttempts: command.bonusAttempts }),
      ...(command.teamSelection !== undefined && { teamSelection: command.teamSelection }),
    });
    await sessions.save(session);
    return session;
  }

  async joinSession(command: JoinSessionCommand): Promise<{ session: Session; player: Player }> {
    const found = await this.deps.sessions.findByPin(command.pin);
    if (!found) throw new DomainError('SESSION_NOT_FOUND', `No session with PIN ${command.pin}`);

    return this.lifecycle.withSession(found.id, async (session) => {
      const existing = session.players.find((player) => player.id === command.playerId);
      if (existing) return { session, player: existing };

      const player: Player = {
        id: this.deps.ids.newId(),
        name: cleanName(command.name),
        teamId: null,
        token: this.deps.ids.newToken(),
      };
      let updated = joinPlayer(session, player);
      if (command.createTeam) {
        updated = this.withNewTeam(updated, player.id, command.createTeam.name);
      } else if (command.teamId) {
        requirePlayerChoice(updated);
        updated = assignPlayerToTeam(updated, player.id, command.teamId);
      }
      // Once the game runs there is no "wait for the start": late joiners are placed right away.
      if (updated.status !== 'LOBBY') updated = this.placeWaitingPlayers(updated, false);
      await this.lifecycle.saveSession(updated);
      return {
        session: updated,
        player: updated.players.find((p) => p.id === player.id) ?? player,
      };
    });
  }

  /** A player leaves (or the host removes them); the team's member count drops immediately. */
  leave(sessionId: string, playerId: string): Promise<Session> {
    return this.update(sessionId, (session) => {
      const left = removePlayer(session, playerId);
      // Before the start, a team nobody is in anymore simply disappears from the lobby.
      return left.status === 'LOBBY' ? removeEmptyTeams(left) : left;
    });
  }

  /** Players pick a team themselves (not in AUTO mode); the host can always move players. */
  chooseTeam(
    sessionId: string,
    playerId: string,
    teamId: string,
    asHost = false,
  ): Promise<Session> {
    return this.update(sessionId, (session) => {
      if (!asHost) requirePlayerChoice(session);
      return assignPlayerToTeam(session, playerId, teamId);
    });
  }

  /** A player who has no team yet (or wants another) starts a new one. */
  createTeam(sessionId: string, playerId: string, name?: string): Promise<Session> {
    return this.update(sessionId, (session) => this.withNewTeam(session, playerId, name));
  }

  /** Forms the teams (balanced in AUTO mode), then starts the clock. Works without any player too. */
  start(sessionId: string): Promise<Session> {
    return this.update(sessionId, async (session, now) => {
      // The host may start an empty game (e.g. with the QR code on the big screen); players who join
      // later are placed into teams as they arrive.
      const formed = this.placeWaitingPlayers(session, true);
      // The questions of every game are fixed now, so all teams play exactly the same set.
      const games = await this.deps.content.listGames();
      const decked = selectDecks(
        formed,
        games.map((game) => ({ id: game.id, questions: game.questions })),
        this.deps.random,
      );
      return startSession(decked, now);
    });
  }

  /** The games the host can configure, with the number of questions each one has. */
  async getGamesInfo(): Promise<GameInfoView[]> {
    const games = await this.deps.content.listGames();
    return games.map((game) => ({
      id: game.id,
      type: game.type,
      title: game.title,
      questionCount: game.questions.length,
      categoryCounts: countByCategory(game.questions),
      categorySeconds: secondsByCategory(game.questions),
    }));
  }

  getPlayerState(sessionId: string, playerId: string): Promise<PlayerStateView> {
    return this.lifecycle.withSession(sessionId, async (session) => {
      const player = session.players.find((candidate) => candidate.id === playerId);
      if (!player) throw new DomainError('PLAYER_NOT_FOUND', `Player ${playerId} not found`);
      return {
        player: publicPlayer(player),
        status: session.status,
        maxTeamSize: session.maxTeamSize,
        teamSelection: session.teamSelection,
        teams: session.teams.map((team) => ({
          id: team.id,
          name: team.name,
          memberCount: teamMembers(session, team.id).length,
        })),
      };
    });
  }

  pause(sessionId: string): Promise<Session> {
    return this.update(sessionId, (session, now) => pauseSession(session, now));
  }

  resume(sessionId: string): Promise<Session> {
    return this.update(sessionId, (session, now) => resumeSession(session, now));
  }

  extend(sessionId: string, extraMinutes: number): Promise<Session> {
    return this.update(sessionId, (session, now) =>
      extendSession(session, extraMinutes * MINUTE_MS, now),
    );
  }

  end(sessionId: string): Promise<Session> {
    return this.lifecycle.withSession(sessionId, async (session) => {
      const ended = endSession(session, this.deps.clock.now());
      if (ended === session) return session;
      await this.lifecycle.saveSession(ended);
      await this.lifecycle.closeAllOpenQuestions(ended);
      return ended;
    });
  }

  getLeaderboard(sessionId: string): Promise<RankedTeam[]> {
    return this.lifecycle.withSession(sessionId, async (session) => {
      await this.lifecycle.sweepExpiredQuestions(session);
      const [progress, runs] = await Promise.all([
        this.deps.sessions.listProgress(session.id),
        this.deps.sessions.listBonusRuns(session.id),
      ]);
      return computeLeaderboard(session, progress, runs);
    });
  }

  /** Full overview, for the host. */
  getOverview(sessionId: string): Promise<SessionOverviewView> {
    return this.lifecycle.withSession(sessionId, async (session) => {
      await this.lifecycle.sweepExpiredQuestions(session);
      return (await this.build(session)).overview;
    });
  }

  /** Public overview for the big screen and the join screen; scores can be hidden by the host. */
  getDisplayOverview(sessionId: string): Promise<SessionOverviewView> {
    return this.lifecycle.withSession(sessionId, async (session) => {
      await this.lifecycle.sweepExpiredQuestions(session);
      const { overview } = await this.build(session);
      if (!session.leaderboardHidden || session.status === 'FINISHED') {
        return { ...overview, leaderboardHidden: false };
      }

      return {
        ...overview,
        leaderboardHidden: true,
        activity: [],
        leaderboard: [...overview.leaderboard]
          .sort((a, b) => nameOf(session, a.teamId).localeCompare(nameOf(session, b.teamId)))
          .map((entry, index) => ({
            ...entry,
            score: 0,
            lastScoredAtActiveMs: null,
            rank: index + 1,
          })),
      };
    });
  }

  getHostView(sessionId: string): Promise<HostSessionView> {
    return this.lifecycle.withSession(sessionId, async (session) => {
      await this.lifecycle.sweepExpiredQuestions(session);
      const { overview, progress, games } = await this.build(session);
      return {
        ...overview,
        questionPlan: games.map((game) => ({
          gameId: game.id,
          title: game.title,
          available: isGameEnabled(session, game.id)
            ? inCategories(game.questions, session.categories).length
            : 0,
          selected: !isGameEnabled(session, game.id)
            ? 0
            : (session.decks?.[game.id]?.length ??
              effectiveQuestionCount(
                session,
                game.id,
                inCategories(game.questions, session.categories).length,
              )),
        })),
        players: session.players.map(publicPlayer),
        teamProgress: session.teams.map((team) => {
          const own = progress.filter((p) => p.teamId === team.id);
          const open = own.find((p) => p.openedAtActiveMs !== null && !isCompleted(p));
          const standing = overview.leaderboard.find((entry) => entry.teamId === team.id);
          return {
            id: team.id,
            name: team.name,
            memberCount: teamMembers(session, team.id).length,
            score: standing?.score ?? 0,
            completedGames: standing?.completedGames ?? 0,
            answered: own.reduce((sum, p) => sum + p.records.length, 0),
            currentGameTitle: open
              ? (games.find((g) => g.id === open.gameId)?.title ?? null)
              : null,
          };
        }),
      };
    });
  }

  setJoinQrVisible(sessionId: string, visible: boolean): Promise<Session> {
    return this.update(sessionId, (session) => setJoinQrVisible(session, visible));
  }

  setLeaderboardHidden(sessionId: string, hidden: boolean): Promise<Session> {
    return this.update(sessionId, (session) => setLeaderboardHidden(session, hidden));
  }

  /** Time-based expiry for a scheduler: applies session end and question deadlines. */
  sweep(sessionId: string): Promise<void> {
    return this.lifecycle.withSession(sessionId, (session) =>
      this.lifecycle.sweepExpiredQuestions(session),
    );
  }

  private update(
    sessionId: string,
    change: (session: Session, now: number) => Session | Promise<Session>,
  ): Promise<Session> {
    return this.lifecycle.withSession(sessionId, async (session) => {
      const updated = await change(session, this.deps.clock.now());
      await this.lifecycle.saveSession(updated);
      return updated;
    });
  }

  private withNewTeam(session: Session, playerId: string, name?: string): Session {
    requirePlayerChoice(session);
    if (session.status !== 'LOBBY') {
      throw new DomainError(
        'INVALID_SESSION_STATE',
        'Cannot create a new team after the game has started',
      );
    }
    const teamName = name?.trim()
      ? cleanName(name)
      : this.deps.random.teamName(session.teams.map((team) => team.name));
    return createTeamForPlayer(session, playerId, { id: this.deps.ids.newId(), name: teamName });
  }

  private placeWaitingPlayers(session: Session, pruneEmpty: boolean): Session {
    return formTeams(session, { random: this.deps.random, ids: this.deps.ids }, { pruneEmpty });
  }

  private async build(session: Session) {
    const [progress, games, runs] = await Promise.all([
      this.deps.sessions.listProgress(session.id),
      this.deps.content.listGames(),
      this.deps.sessions.listBonusRuns(session.id),
    ]);
    const overview: SessionOverviewView = {
      sessionId: session.id,
      pin: session.pin,
      joinUrl: `${this.options.publicUrl ?? 'http://localhost:5173'}/?pin=${session.pin}`,
      maxTeamSize: session.maxTeamSize,
      teamSelection: session.teamSelection,
      unassignedCount: session.players.filter((player) => player.teamId === null).length,
      status: session.status,
      durationMs: session.durationMs,
      remainingMs: remainingMs(session, this.deps.clock.now()),
      elapsedMs: elapsedActiveMs(session, this.deps.clock.now()),
      gameCount: games.filter((game) => isGameActive(session, game.id)).length,
      answeredTotal: progress.reduce((sum, p) => sum + p.records.length, 0),
      leaderboardHidden: session.leaderboardHidden,
      joinQrVisible: session.joinQrVisible,
      teams: session.teams.map((team) => ({
        id: team.id,
        name: team.name,
        memberCount: teamMembers(session, team.id).length,
      })),
      leaderboard: computeLeaderboard(session, progress, runs),
      activity: recentActivity(session, progress, games, runs),
    };
    return { overview, progress, games };
  }

  private async newUniquePin(): Promise<string> {
    for (let attempt = 0; attempt < MAX_PIN_ATTEMPTS; attempt++) {
      const pin = this.deps.ids.newPin();
      if (!(await this.deps.sessions.findByPin(pin))) return pin;
    }
    throw new DomainError('INVALID_ARGUMENT', 'Could not allocate a unique PIN');
  }
}

function cleanName(raw: string): string {
  const name = raw.trim();
  if (name.length === 0 || name.length > MAX_NAME_LENGTH) {
    throw new DomainError('INVALID_ARGUMENT', `Name must be 1-${MAX_NAME_LENGTH} characters`);
  }
  return name;
}

const ACTIVITY_LIMIT = 10;

function nameOf(session: Session, teamId: string): string {
  return session.teams.find((team) => team.id === teamId)?.name ?? '';
}

function recentActivity(
  session: Session,
  progress: GameProgress[],
  games: Game[],
  runs: BonusRun[],
): ActivityItemView[] {
  const titleOf = (gameId: string) => games.find((game) => game.id === gameId)?.title ?? gameId;
  const answers = progress.flatMap((entry): ActivityItemView[] =>
    entry.records.map((record) => ({
      teamId: entry.teamId,
      teamName: nameOf(session, entry.teamId),
      gameTitle: titleOf(entry.gameId),
      outcome: record.outcome,
      isCorrect: record.isCorrect,
      points: record.points,
      atActiveMs: record.resolvedAtActiveMs,
    })),
  );
  const completions = progress.filter(isCompleted).map((entry): ActivityItemView => ({
    teamId: entry.teamId,
    teamName: nameOf(session, entry.teamId),
    gameTitle: titleOf(entry.gameId),
    outcome: 'GAME_COMPLETED',
    isCorrect: true,
    points: progressPoints(entry),
    // Just after the last answer, so it is listed above it.
    atActiveMs: Math.max(0, ...entry.records.map((record) => record.resolvedAtActiveMs)) + 1,
  }));
  const bonusRuns = runs.map((run): ActivityItemView => ({
    teamId: run.teamId,
    teamName: nameOf(session, run.teamId),
    gameTitle: '',
    outcome: 'BONUS_RUN',
    isCorrect: run.score > 0,
    points: run.score,
    atActiveMs: run.playedAtActiveMs,
  }));
  return [...answers, ...completions, ...bonusRuns]
    .sort((a, b) => b.atActiveMs - a.atActiveMs)
    .slice(0, ACTIVITY_LIMIT);
}

function publicPlayer(player: Player): { id: string; name: string; teamId: string | null } {
  return { id: player.id, name: player.name, teamId: player.teamId };
}

function requirePlayerChoice(session: Session): void {
  if (session.teamSelection === 'AUTO') {
    throw new DomainError(
      'TEAM_SELECTION_DISABLED',
      'Teams are formed automatically when the game starts',
    );
  }
}
