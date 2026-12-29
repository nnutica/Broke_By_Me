import "dotenv/config";
import { defineConfig } from "@playwright/test";

const port = 3100;
export default defineConfig({
  testDir: "tests/e2e",
  workers: 1,
  timeout: 60_000,
  use: { baseURL: `http://localhost:${port}`, viewport: { width: 1440, height: 900 }, locale: "th-TH", timezoneId: "Asia/Bangkok", screenshot: "only-on-failure", launchOptions: { executablePath: process.env.CHROME_PATH } },
  webServer: [
    { command: "npx tsx tests/fake-rates.ts 3198", port: 3198, reuseExistingServer: false },
    { command: "npx tsx tests/fake-s3.ts 3199", port: 3199, reuseExistingServer: false },
    {
      command: `npx next start -p ${port}`,
      url: `http://localhost:${port}/login`,
      reuseExistingServer: false,
      env: { BETTER_AUTH_URL: `http://localhost:${port}`, RATES_URL: "http://localhost:3198", AWS_ENDPOINT_URL_S3: "http://localhost:3199", AWS_ACCESS_KEY_ID: "test-key", AWS_SECRET_ACCESS_KEY: "test-secret" },
    },
  ],
});
