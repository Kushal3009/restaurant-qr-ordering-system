import { checkDatabaseConnection } from '../../lib/database.js';
import { logger } from '../../lib/logger.js';

export async function checkReadiness(): Promise<boolean> {
  try {
    logger.debug('Checking database readiness');
    await checkDatabaseConnection();
    logger.debug('Database readiness passed');
    return true;
  } catch (error) {
    logger.warn({ reason: error instanceof Error ? error.message : 'unknown' }, 'Database not ready');
    return false;
  }
}
