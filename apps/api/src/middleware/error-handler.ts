import type { ErrorRequestHandler, RequestHandler } from 'express';
import { AppError } from '../lib/app-error.js';
import { logger } from '../lib/logger.js';

export const notFound: RequestHandler = (req, _res, next) => {
  next(new AppError(404, 'NOT_FOUND', `Route ${req.method} ${req.path} was not found.`));
};

export const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
  const requestId: string = res.locals.requestId ?? 'unknown';
  const known = error instanceof AppError;
  const parseError = error instanceof SyntaxError && 'body' in error;
  const status = known ? error.statusCode : parseError ? 400 : 500;
  const code = known ? error.code : parseError ? 'INVALID_JSON' : 'UNEXPECTED_ERROR';
  const message = known
    ? error.message
    : parseError
      ? 'Request body must contain valid JSON.'
      : 'We could not complete this request. Please try again.';

  if (status >= 500) {
    logger.error({ err: error, requestId }, 'Request failed');
  } else {
    logger.warn({ requestId, code }, 'Request rejected');
  }

  res.status(status).json({ success: false, error: { code, message }, requestId });
};
