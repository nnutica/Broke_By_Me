import "dotenv/config";
import { defineConfig } from "@playwright/test";

const port = 3100;
export default defineConfig({
  testDir: "tests/e2e",
  workers: 1,
  timeout: 60_000,
  use: { baseURL: `http://localhost:${port}`, viewport: { width: 1440, height: 900 }, locale: "th-TH", timezoneId: "Asia/Bangkok", screenshot: "only-on-failure", launchOptions: { executablePath: process.env.CHROME_PATH } },
  webServer: { command: `npx next start -p ${port}`, url: `http://localhost:${port}/login`, reuseExistingServer: false, env: { BETTER_AUTH_URL: `http://localhost:${port}` } },
});
