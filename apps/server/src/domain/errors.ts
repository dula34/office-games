export type DomainErrorCode =
  | 'INVALID_ARGUMENT'
  | 'INVALID_SESSION_STATE'
  | 'SESSION_NOT_ACCEPTING_ANSWERS'
  | 'SESSION_NOT_FOUND'
  | 'GAME_NOT_FOUND'
  | 'QUESTION_NOT_FOUND'
  | 'PLAYER_NOT_IN_TEAM'
  | 'TEAM_FULL'
  | 'TEAM_NAME_TAKEN'
  | 'TEAM_LIMIT_REACHED'
  | 'TEAM_SELECTION_DISABLED'
  | 'TEAM_NOT_FOUND'
  | 'PLAYER_NOT_FOUND'
  | 'GAME_COMPLETED'
  | 'BONUS_NOT_AVAILABLE'
  | 'QUESTION_NOT_OPEN'
  | 'QUESTION_MISMATCH'
  | 'ANSWER_LOCKED'
  | 'ANSWER_TYPE_MISMATCH';

export class DomainError extends Error {
  constructor(
    readonly code: DomainErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'DomainError';
  }
}
