import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { ZodError } from 'zod';
import { DomainError, type DomainErrorCode } from '../../domain/errors.js';

const NOT_FOUND: DomainErrorCode[] = [
  'SESSION_NOT_FOUND',
  'GAME_NOT_FOUND',
  'QUESTION_NOT_FOUND',
  'TEAM_NOT_FOUND',
  'PLAYER_NOT_FOUND',
];

export function statusForDomainError(code: DomainErrorCode): number {
  if (NOT_FOUND.includes(code)) return 404;
  if (code === 'INVALID_ARGUMENT' || code === 'ANSWER_TYPE_MISMATCH') return 400;
  if (code === 'PLAYER_NOT_IN_TEAM') return 403;
  return 409;
}

export function errorHandler(
  error: FastifyError | Error,
  _request: FastifyRequest,
  reply: FastifyReply,
): FastifyReply {
  if (error instanceof DomainError) {
    return reply
      .status(statusForDomainError(error.code))
      .send({ error: error.code, message: error.message });
  }
  if (error instanceof ZodError) {
    return reply.status(400).send({ error: 'INVALID_REQUEST', message: error.message });
  }
  const status = (error as FastifyError).statusCode ?? 500;
  return reply.status(status).send({
    error: status >= 500 ? 'INTERNAL_ERROR' : 'BAD_REQUEST',
    message: status >= 500 ? 'Unexpected server error' : error.message,
  });
}
