import { defineConfig, devices } from "@playwright/test";
const frontendPort = Number(process.env.UI_TEST_PORT || 5173);
const frontendUrl = `http://127.0.0.1:${frontendPort}`;
export default defineConfig({
  testDir: "./tests",
  testMatch: "*.spec.ts",
  fullyParallel: false,
  workers: 1,
  timeout: 40_000,
  use: {
    baseURL: frontendUrl,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "desktop",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 1050 },
      },
    },
    {
      name: "mobile",
      use: { ...devices["Pixel 7"], defaultBrowserType: "chromium" },
    },
  ],
  webServer: [
    {
      command: "node tests/serve-api.ts",
      url: "http://127.0.0.1:3310/health",
      reuseExistingServer: false,
      timeout: 60_000,
      gracefulShutdown: { signal: "SIGTERM", timeout: 10_000 },
    },
    {
      command: `npm run dev -- --host 127.0.0.1 --port ${frontendPort} --bypass-lock`,
      url: frontendUrl,
      env: { API_PROXY_TARGET: "http://127.0.0.1:3310" },
      reuseExistingServer: false,
    },
  ],
});
