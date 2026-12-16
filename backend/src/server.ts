import { createApp } from './app.js';
import { env } from './config/env.js';
import { closeDatabase } from './lib/database.js';
import { logger } from './lib/logger.js';

const server = createApp().listen(env.PORT, '127.0.0.1', () => {
  logger.info({ port: env.PORT }, 'Restaurant API listening');
});

async function shutdown(signal: string): Promise<void> {
  logger.info({ signal }, 'Shutting down restaurant API');

  server.close(async () => {
    try {
      await closeDatabase();
      process.exitCode = 0;
    } catch (error) {
      logger.error({ err: error }, 'Database shutdown failed');
      process.exitCode = 1;
    }
  });
}

process.once('SIGINT', () => void shutdown('SIGINT'));
process.once('SIGTERM', () => void shutdown('SIGTERM'));
