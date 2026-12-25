import { defineConfig } from "@playwright/test";

/*
 * These run against the real backend with its sample data, because what they are for is
 * finding out whether the two halves agree. Start both first (see the README).
 *
 * Each file signs in as different people, so files can run at the same time.
 */
export default defineConfig({
  testDir: "e2e",
  workers: 4,
  timeout: 45_000,
  expect: { timeout: 7_000 },
  forbidOnly: !!process.env.CI,
  reporter: "list",
  use: {
    baseURL: process.env.BASE_URL ?? "http://localhost:3000",
    // Uses the Chrome that is already installed. Set PLAYWRIGHT_CHANNEL=chromium for Playwright's own.
    channel: process.env.PLAYWRIGHT_CHANNEL ?? "chrome",
    viewport: { width: 1440, height: 900 },
    timezoneId: "America/Los_Angeles",
    actionTimeout: 7_000,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
});
