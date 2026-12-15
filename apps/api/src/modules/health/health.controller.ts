import type { RequestHandler } from 'express';
import { logger } from '../../lib/logger.js';
import { checkReadiness } from './health.service.js';

export const liveness: RequestHandler = (_req, res) => {
  try {
    logger.debug('Liveness check');
    res.json({ success: true, data: { status: 'alive' }, requestId: res.locals.requestId });
  } catch (error) {
    logger.error({ err: error }, 'Liveness handler failed');
    throw error;
  }
};

export const readiness: RequestHandler = async (_req, res) => {
  try {
    logger.debug('Readiness check');
    const ready = await checkReadiness();
    res.status(ready ? 200 : 503).json({
      success: ready,
      data: { status: ready ? 'ready' : 'unavailable' },
      requestId: res.locals.requestId,
    });
  } catch (error) {
    logger.error({ err: error }, 'Readiness handler failed');
    throw error;
  }
};
