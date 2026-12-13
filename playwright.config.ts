import { defineConfig, devices } from "@playwright/test";

/*
 * The e2e build (`vite build --mode e2e`) reads releases from
 * e2e/fixtures/release and drives a simulated Heltec V4 instead of Web
 * Serial; each spec sets the board's scenario before the page loads.
 */
const port = Number(process.env.E2E_PORT ?? "4175");
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? `http://localhost:${port}`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  // In CI: annotations on the run, and the HTML report the workflow keeps
  // when a test fails.
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
    locale: "en-US",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : {
        command: `pnpm build:e2e && pnpm preview:e2e --port ${port} --strictPort`,
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
});
