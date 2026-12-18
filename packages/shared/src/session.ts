export const SESSION_STATUSES = ['LOBBY', 'RUNNING', 'PAUSED', 'FINISHED'] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number];

/** Points for a correct answer, before the speed bonus. */
export const BASE_POINTS = 100;

/** Bonus game: attempts a team gets after completing every game (0 turns the bonus off). */
export const BONUS_ATTEMPTS_DEFAULT = 10;
export const BONUS_ATTEMPTS_MAX = 50;
/** Points for every obstacle passed, over all attempts of the team. */
export const BONUS_POINTS_PER_OBSTACLE = 5;

export const TEAM_SELECTIONS = ['PLAYERS', 'AUTO'] as const;
export type TeamSelection = (typeof TEAM_SELECTIONS)[number];

export const QUESTION_CATEGORIES = [
  'film',
  'games',
  'programming',
  'sport',
  'facts',
  'slovakia',
] as const;
export type QuestionCategory = (typeof QUESTION_CATEGORIES)[number];

export const GAME_PROGRESS_STATUSES = ['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED'] as const;
export type GameProgressStatus = (typeof GAME_PROGRESS_STATUSES)[number];

export const GAME_TYPES = [
  'emoji-quiz',
  'guess-the-logo',
  'general-knowledge',
  'true-or-false',
  'guess-the-picture',
  'music-quiz',
  'estimation',
  'rebus',
  'weird-facts',
  'code-quiz',
  'proverbs',
  'sort-it',
  'match-pairs',
  'find-the-bug',
  'hint-quiz',
  'higher-lower',
] as const;
export type GameType = (typeof GAME_TYPES)[number];
