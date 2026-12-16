import { staffRouter } from './modules/staff/staff.routes.js';
import express from 'express';
import helmet from 'helmet';
import { z } from 'zod';
import { AppError } from './lib/app-error.js';
import { errorHandler, notFound } from './middleware/error-handler.js';
import { requestContext } from './middleware/request-context.js';
import { healthRouter } from './modules/health/health.routes.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(requestContext);
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/v1', (_req, res) => {
    res.json({
      success: true,
      data: { service: 'restaurant-ordering-api', version: 'v1' },
      requestId: res.locals.requestId,
    });
  });

  app.use('/api/v1/health', healthRouter);

  const echoSchema = z.object({ name: z.string().trim().min(1).max(80) }).strict();

  app.post('/api/v1/demo/validate', (req, res) => {
    const parsed = echoSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Please provide a name between 1 and 80 characters.');
    }

    res.json({
      success: true,
      data: { greeting: `Hello, ${parsed.data.name}` },
      requestId: res.locals.requestId,
    });
  });

  app.use('/api/v1', staffRouter);
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
