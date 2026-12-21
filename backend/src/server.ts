import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { logger } from './logger/logger.ts';
import { logRequest } from './logger/request-logger.ts';

const port = Number(process.env.PORT ?? 3000);

const server = createServer((request, response) => {
  const path = request.url?.split('?', 1)[0];
  const correlationId = randomUUID();
  let errorMessage: string | undefined;

  response.setHeader('X-Correlation-ID', correlationId);
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  response.once('finish', () => {
    logRequest(`${request.method} ${path ?? '/'}`, response.statusCode, correlationId, errorMessage);
  });

  if (request.method === 'GET' && path === '/') {
    response.end(JSON.stringify({ message: 'Restaurant QR Ordering API' }));
    return;
  }

  if (request.method === 'GET' && path === '/health') {
    response.end(JSON.stringify({ status: 'ok' }));
    return;
  }

  response.statusCode = 404;
  errorMessage = 'Not found';
  response.end(JSON.stringify({ error: errorMessage }));
});

server.on('error', (error) => {
  logger.error(`HTTP server error: ${error.message}`);
  process.exitCode = 1;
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
