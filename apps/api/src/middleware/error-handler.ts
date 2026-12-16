import type { ErrorRequestHandler, RequestHandler } from 'express';
import { UniqueConstraintError, ConnectionError, ConnectionAcquireTimeoutError } from 'sequelize';
import { ZodError } from 'zod';
import { AppError } from '../lib/app-error.js';
import { logger } from '../lib/logger.js';

export const notFound: RequestHandler = (_req, _res, next) =>
  next(new AppError(404, 'NOT_FOUND', 'This route was not found.'));
function safe(error: unknown): AppError {
  if (error instanceof AppError) return error;
  if (error instanceof ZodError) {
    const issue = error.issues[0];
    return new AppError(
      400,
      'VALIDATION_ERROR',
      issue?.path.length
        ? 'Check the ' + issue.path.join(' / ') + ' field.'
        : 'Check the submitted fields.',
    );
  }
  if (error instanceof UniqueConstraintError)
    return new AppError(409, 'DUPLICATE', 'This record already exists.');
  if (error instanceof ConnectionError || error instanceof ConnectionAcquireTimeoutError)
    return new AppError(503, 'UNAVAILABLE', 'Database unavailable. Try again shortly.');
  if (error instanceof SyntaxError && 'body' in error)
    return new AppError(400, 'INVALID_JSON', 'Request body must contain valid JSON.');
  if (error instanceof Error && 'status' in error && error.status === 413)
    return new AppError(413, 'TOO_LARGE', 'The request is too large.');
  return new AppError(500, 'UNEXPECTED_ERROR', 'We could not complete this request. Please try again.');
}
export const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
  const requestId: string = res.locals.requestId ?? 'unknown';
  const { statusCode, code, message } = safe(error);
  if (statusCode >= 500)
    logger.error(
      { requestId, code, type: error instanceof Error ? error.name : 'unknown' },
      'Request failed',
    );
  else logger.warn({ requestId, code }, 'Request rejected');
  res.status(statusCode).json({ success: false, error: { code, message }, requestId });
};
