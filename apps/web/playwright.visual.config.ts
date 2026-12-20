import { resolve } from "node:path";
import { defineConfig } from "@playwright/test";

// Brise visual comparison (App ↔ docs/design/brise/brise-reference.html).
// On demand only — NOT part of CI. Run: npm run test:visual -w apps/web
// (see e2e/visual/compare.visual.ts and docs/design/brise/brise-reference.md).
// Own ports so it can run next to the E2E suite.
const backendPort = Number(process.env.VISUAL_BACKEND_PORT ?? 3101);
const webPort = Number(process.env.VISUAL_WEB_PORT ?? 4174);
// e2e/support/backendApi.ts reads the backend port from this variable.
process.env.E2E_BACKEND_PORT = String(backendPort);
// Own log file so a parallel E2E run does not interleave with it.
const visualBackendLogPath = resolve(import.meta.dirname, ".e2e-logs/backend-visual.log");
const chromiumExecutable = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined;

export default defineConfig({
  testDir: "./e2e/visual",
  testMatch: "**/*.visual.ts",
  globalTeardown: "./e2e/visual/global-teardown.ts",
  outputDir: "test-results/visual-playwright",
  // Only used by VISUAL_MODE=baseline (toHaveScreenshot); nothing is committed yet.
  snapshotPathTemplate: "e2e/visual/baselines/{arg}{ext}",
  fullyParallel: true,
  forbidOnly: false,
  retries: 0,
  workers: process.env.VISUAL_WORKERS ? Number(process.env.VISUAL_WORKERS) : 4,
  timeout: 120_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  use: {
    baseURL: `http://127.0.0.1:${webPort}`,
    browserName: "chromium",
    launchOptions: chromiumExecutable ? { executablePath: chromiumExecutable } : {},
  },
  projects: [{ name: "chromium" }],
  webServer: [
    {
      command: "npx tsx e2e/support/backend-server.ts",
      url: `http://127.0.0.1:${backendPort}/health`,
      reuseExistingServer: true,
      timeout: 60_000,
      env: { E2E_BACKEND_PORT: String(backendPort), E2E_BACKEND_LOG: visualBackendLogPath },
    },
    {
      command: `npm run dev -- --host 127.0.0.1 --port ${webPort} --strictPort`,
      url: `http://127.0.0.1:${webPort}`,
      reuseExistingServer: true,
      timeout: 60_000,
      env: { API_BASE_URL: `http://127.0.0.1:${backendPort}`, ENVIRONMENT: "production" },
    },
  ],
});
