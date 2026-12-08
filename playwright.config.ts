import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 45_000,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  use: {
    baseURL: "http://localhost:3117",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    channel: process.env.PLAYWRIGHT_CHANNEL,
  },
  projects: [
    { name: "desktop", use: devices["Desktop Chrome"] },
    { name: "mobile", use: devices["Pixel 7"], testMatch: "**/public.spec.ts" },
  ],
  webServer: {
    command: "node --experimental-strip-types scripts/playwright-server.mjs",
    url: "http://localhost:3117",
    timeout: 60_000,
    reuseExistingServer: false,
  },
});
