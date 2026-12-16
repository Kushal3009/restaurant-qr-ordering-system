import { defineConfig } from '@playwright/test';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));

const executablePath =
  process.env.BROWSER_PATH ||
  (existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined);
export default defineConfig({
  testDir: './e2e',
  workers: 1,
  timeout: 100000,
  expect: { timeout: 12000 },
  use: { baseURL: 'http://localhost:3005', launchOptions: { executablePath }, trace: 'off' },
  webServer: [
    {
      cwd: projectRoot,
      command: 'npm run db:migrate && npm run start:api',
      url: 'http://127.0.0.1:4105/api/v1/health/ready',
      env: { NODE_ENV: 'test', LOG_LEVEL: 'silent', APP_ORIGIN: 'http://localhost:3005' },
      reuseExistingServer: false,
    },
    {
      cwd: projectRoot,
      command: 'npm run start:web',
      url: 'http://127.0.0.1:3005/staff/login',
      reuseExistingServer: false,
    },
  ],
});
