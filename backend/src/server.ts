import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { logger } from './logger/logger.ts';
import { createApp } from './app.ts';
import { createDatabase } from './config/database.ts';

const port = Number(process.env.PORT ?? 3000);

const database = createDatabase();
await database.sequelize.authenticate();
const app = createApp(database);
await app.locals.cleanupMenuImages();
const photoCleanup = setInterval(() => {
  void app.locals.cleanupMenuImages().catch(() => logger.warn('Photo cleanup is pending; run npm run media:cleanup to retry.'));
}, 60 * 60 * 1000);
photoCleanup.unref();
const server = createServer(app);

server.on('error', (error) => {
  logger.error(`HTTP server error: ${error.message}`);
  process.exitCode = 1;
  void database.sequelize.close();
});

server.listen(port, () => {
  const address = server.address();
  if (!address || typeof address === 'string') {
    return;
  }

  const networkUrls = Object.values(networkInterfaces())
    .flatMap((interfaces) => interfaces ?? [])
    .filter((entry) => entry.family === 'IPv4' && !entry.internal)
    .map((entry) => `http://${entry.address}:${address.port}`);

  const lines = [
    'Restaurant QR Ordering API is running',
    '',
    `Local    http://localhost:${address.port}`,
    ...networkUrls.map((url) => `Network  ${url}`),
  ];
  const width = Math.max(...lines.map((line) => line.length));

  logger.info('\n' + [
    `┌${'─'.repeat(width + 2)}┐`,
    ...lines.map((line) => `│ ${line.padEnd(width)} │`),
    `└${'─'.repeat(width + 2)}┘`,
  ].join('\n'));

  if (networkUrls.length === 0) {
    logger.warn('No non-loopback IPv4 address found. Use the localhost URL on this PC.');
  }
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    clearInterval(photoCleanup);
    server.close(() => {
      void database.sequelize.close().catch(() => { process.exitCode = 1; });
    });
    setTimeout(() => { server.closeAllConnections(); }, 10_000).unref();
  });
}
