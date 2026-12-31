import { randomUUID } from 'node:crypto';
import express from 'express';
import type { ErrorRequestHandler } from 'express';
import { UniqueConstraintError, ValidationError } from 'sequelize';
import { ZodError } from 'zod';
import { logger } from './logger/logger.ts';
import { logRequest } from './logger/request-logger.ts';
import { readStaffConfig } from './modules/staff/staff.config.ts';
import type { StaffConfig } from './modules/staff/staff.config.ts';
import { StaffError } from './modules/staff/staff.types.ts';
import type { StaffDatabase } from './modules/staff/staff.types.ts';
import { createStaffRouter } from './modules/staff/routes/staff.routes.ts';
import { createStaffService } from './modules/staff/services/staff.service.ts';
import { createMenuRouter } from './modules/menu/menu.routes.ts';

export function createApp(database: StaffDatabase, config: StaffConfig = readStaffConfig(), options: { menuUploadDir?: string } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use((request, response, next) => {
    const correlationId = randomUUID();
    const endpoint = `${request.method} ${request.path}`;
    response.locals.correlationId = correlationId;
    response.setHeader('X-Correlation-ID', correlationId);
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.once('finish', () => {
      logRequest(endpoint, response.statusCode, correlationId, response.locals.errorMessage);
    });
    next();
  });
  app.use(express.json({ limit: '16kb' }));
  app.get('/', (_request, response) => { response.json({ message: 'Restaurant QR Ordering API' }); });
  app.get('/health', async (_request, response) => {
    try {
      await database.sequelize.authenticate();
      response.json({ status: 'ok' });
    } catch {
      response.status(503).json({ status: 'unavailable' });
    }
  });
  const staffService = createStaffService(database, config);
  const menu = createMenuRouter(database, staffService, options.menuUploadDir);
  app.locals.cleanupMenuImages = menu.cleanup;
  app.use('/api/admin/menu', menu.router);
  app.use('/api/media/menu', menu.mediaRouter);
  app.use('/api', createStaffRouter(staffService));
  app.use((_request, _response) => { throw new StaffError(404, 'Not found'); });

  const handleError: ErrorRequestHandler = (error: unknown, _request, response, _next) => {
    if (response.headersSent) { _next(error); return; }
    let status = 500;
    let message = 'An unexpected error occurred.';
    let details: { field: string; message: string }[] | undefined;
    if (error instanceof StaffError) {
      status = error.status;
      message = error.message;
    } else if (error instanceof ZodError) {
      status = 400;
      message = 'Check the request fields.';
      details = error.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message }));
    } else if (error instanceof UniqueConstraintError) {
      status = 409;
      message = 'An account with that email already exists.';
    } else if (error instanceof ValidationError) {
      status = 400;
      message = 'The requested change is invalid.';
    } else if (error && typeof error === 'object' && 'type' in error) {
      if (error.type === 'entity.parse.failed') {
        status = 400;
        message = 'Request body must be valid JSON.';
      } else if (error.type === 'entity.too.large') {
        status = 413;
        message = 'Request body is too large.';
      }
    }
    response.locals.errorMessage = message;
    if (status === 500) logger.error(`Request failed. Correlation ID ${response.locals.correlationId}`);
    response.status(status).json({ error: message, ...(details && { details }), correlationId: response.locals.correlationId });
  };
  app.use(handleError);
  return app;
}
