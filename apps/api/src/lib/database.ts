import { Pool } from 'pg';
import { env } from '../config/env.js';
import { logger } from './logger.js';

let pool: Pool | undefined;

function getPool(): Pool {
  if (!env.DATABASE_URL) {
    throw new Error('DATABASE_URL_NOT_CONFIGURED');
  }

  if (!pool) {
    pool = new Pool({
      connectionString: env.DATABASE_URL,
      max: 5,
      connectionTimeoutMillis: 2000,
      idleTimeoutMillis: 10000,
    });

    pool.on('error', (error) => {
      logger.error({ err: error }, 'Idle PostgreSQL connection error');
    });
  }

  return pool;
}

export async function checkDatabaseConnection(): Promise<void> {
  await getPool().query('SELECT 1');
}

export async function closeDatabase(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = undefined;
  }
}
