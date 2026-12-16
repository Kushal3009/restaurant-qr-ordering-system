import { config as loadDotEnv } from 'dotenv';
import { z } from 'zod';

// Resolve the same backend configuration from src/, dist/ and the test workspace.
loadDotEnv({ path: new URL('../../.env', import.meta.url), quiet: true });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4105),
  APP_ORIGIN: z.url().default('http://localhost:3005'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  DATABASE_URL: z.string().min(1).optional(),
  TEST_DATABASE_URL: z.string().min(1).optional(),
  SESSION_IDLE_MINUTES: z.coerce.number().int().positive().default(60),
  SESSION_HOURS: z.coerce.number().int().positive().max(168).default(12),
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
  const fields = result.error.issues.map((issue) => issue.path.join('.')).join(', ');
  throw new Error(`Invalid backend environment configuration: ${fields}`);
}

export const env = result.data;
