import { defineConfig, devices } from "@playwright/test";

const syntheticAgendaFixture = process.env.ECHOA_TEST_AGENDA_FIXTURE === "1";
const baseURL = syntheticAgendaFixture ? "http://localhost:3001" : "http://localhost:3000";
const defaultWebServer = {
  command: process.env.CI ? "npm run start" : "npm run dev",
  url: baseURL,
  reuseExistingServer: !process.env.CI,
  timeout: 120_000,
};

export default defineConfig({
  testDir: "./e2e",
  outputDir: "./test-results",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
      testIgnore: /cross-browser-smoke\.spec\.ts/,
    },
    {
      name: "firefox",
      use: { ...devices["Desktop Firefox"] },
      testMatch: /cross-browser-smoke\.spec\.ts/,
    },
    {
      name: "webkit",
      use: { ...devices["Desktop Safari"] },
      testMatch: /cross-browser-smoke\.spec\.ts/,
    },
  ],
  webServer: syntheticAgendaFixture
    ? [
      {
        command: "node e2e/fixtures/agenda-api.cjs",
        url: "http://127.0.0.1:5069/health",
        reuseExistingServer: false,
        timeout: 30_000,
      },
      {
        command: process.env.CI ? "npm run start -- -p 3001" : "npm run dev -- -p 3001",
        url: baseURL,
        reuseExistingServer: false,
        timeout: 120_000,
        env: { ECHOA_API_URL: "http://127.0.0.1:5069" },
      },
    ]
    : defaultWebServer,
});
