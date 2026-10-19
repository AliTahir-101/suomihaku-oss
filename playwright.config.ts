import { defineConfig, devices } from "@playwright/test";
const external = process.env.E2E_BASE_URL;
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 2,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: external ?? "http://127.0.0.1:3000",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "iphone-webkit",
      testMatch:
        /(selector-(touch|sitewide)|safety-comparison|weather-comparison|service-contact-actions|housing-estimate|brain-search|back-to-top)\.spec\.ts/,
      use: { ...devices["iPhone 13"], browserName: "webkit" },
    },
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    {
      name: "mobile",
      // Both projects use the same captured-mail admin identity. Avoid token races.
      dependencies: ["desktop"],
      use: { ...devices["iPhone 13"], defaultBrowserType: "chromium" },
    },
  ],
  webServer: external
    ? undefined
    : {
        command: process.env.CI
          ? "npm run build && npm run start"
          : "npm run dev",
        url: "http://127.0.0.1:3000/en",
        reuseExistingServer: !process.env.CI,
        timeout: 240000,
        env: { APP_ENV: "local", SOURCE_MODE: "fixture", AI_MODE: "fake" },
      },
});
