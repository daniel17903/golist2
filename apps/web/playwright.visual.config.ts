import { resolve } from "node:path";
import { defineConfig } from "@playwright/test";
import { e2ePorts } from "./e2e/support/ports";

// Brise visual comparison (App ↔ docs/design/brise/brise-reference.html).
// On demand only — NOT part of CI. Run: npm run test:visual -w apps/web
// (see e2e/visual/compare.visual.ts and docs/design/brise/brise-reference.md).
// Ports come from e2e/support/ports.ts, like the E2E suite: a stable pair per checkout
// (4173/3100 in CI), E2E_WEB_PORT / E2E_BACKEND_PORT override. Servers are only reused
// with E2E_REUSE_SERVER=1 (never silently another checkout's).
const { backend: backendPort, web: webPort } = e2ePorts;
// Test workers re-read the ports from the environment (e2e/support/backendApi.ts).
process.env.E2E_BACKEND_PORT = String(backendPort);
process.env.E2E_WEB_PORT = String(webPort);
const reuseExistingServer = !process.env.CI && process.env.E2E_REUSE_SERVER === "1";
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
      reuseExistingServer,
      timeout: 60_000,
      env: { E2E_BACKEND_PORT: String(backendPort), E2E_BACKEND_LOG: visualBackendLogPath },
    },
    {
      command: `npm run dev -- --host 127.0.0.1 --port ${webPort} --strictPort`,
      url: `http://127.0.0.1:${webPort}`,
      reuseExistingServer,
      timeout: 60_000,
      env: { API_BASE_URL: `http://127.0.0.1:${backendPort}`, ENVIRONMENT: "production" },
    },
  ],
});
