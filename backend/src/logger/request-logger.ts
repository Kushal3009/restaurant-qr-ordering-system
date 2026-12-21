import { STATUS_CODES } from 'node:http';

export function logRequest(
  endpoint: string,
  statusCode: number,
  correlationId: string,
  errorMessage?: string,
): void {
  const failed = statusCode >= 400;
  const color = failed ? '\x1b[31m' : '\x1b[35m';
  const error = failed ? errorMessage ?? STATUS_CODES[statusCode] ?? 'Request failed' : null;
  const details = JSON.stringify({ endpoint, statusCode, errorMessage: error, correlationId });
  const line = `${color}${failed ? 'FAILED' : 'SUCCESS'} ${details}\x1b[0m`;

  if (failed) {
    console.error(line);
    return;
  }

  console.log(line);
}
