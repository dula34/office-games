export const SESSION_STATUSES = ['LOBBY', 'RUNNING', 'PAUSED', 'FINISHED'] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number];

export const TEAM_SELECTIONS = ['PLAYERS', 'AUTO'] as const;
export type TeamSelection = (typeof TEAM_SELECTIONS)[number];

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
] as const;
export type GameType = (typeof GAME_TYPES)[number];
