import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";

const url = process.env.TABLE_TEST_URL;
const browserName =
  process.env.TABLE_BROWSER === "webkit"
    ? "webkit"
    : process.env.TABLE_BROWSER === "firefox"
      ? "firefox"
      : "chromium";
const hasChrome = [
  "/Applications/Google Chrome.app",
  "/usr/bin/google-chrome",
].some((p) => existsSync(p));

export default defineConfig({
  testDir: "./e2e",
  timeout: 150000,
  expect: { timeout: 12000 },
  retries: 0,
  workers: 1,
  reporter: "line",
  use: {
    baseURL: url ?? "http://127.0.0.1:8798",
    channel:
      browserName === "chromium"
        ? process.env.BROWSER_CHANNEL || (hasChrome ? "chrome" : undefined)
        : undefined,
    browserName,
    viewport: { width: 1366, height: 768 },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    actionTimeout: 10000,
  },
  webServer: url
    ? undefined
    : {
        command: "npm run build && npm start -- --port 8798",
        url: "http://127.0.0.1:8798",
        reuseExistingServer: false,
        timeout: 120000,
      },
});
