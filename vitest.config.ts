import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, "src"), "server-only": path.resolve(__dirname, "tests/empty.ts") } },
  test: { include: process.env.DB_TESTS ? ["tests/integration/**/*.test.ts"] : ["src/**/*.test.ts"], fileParallelism: !process.env.DB_TESTS, testTimeout: 30_000, hookTimeout: 30_000 },
});
