import { createHash } from "node:crypto";
import { realpathSync } from "node:fs";
import { resolve } from "node:path";

// The one place that knows which ports the E2E suite uses (playwright.config.ts,
// backend-server.ts and backendApi.ts all read it).
//
// CI keeps the classic 4173 (web) / 3100 (backend). Locally, several worktrees
// or agents often run the suite on one machine, so the defaults are derived
// from the checkout path: every checkout gets its own stable pair of ports and
// parallel runs no longer talk to each other's servers. E2E_WEB_PORT /
// E2E_BACKEND_PORT still win when set (also the escape hatch for the rare hash
// collision between two checkouts: Playwright then fails loudly, never silently).
//
// Both ranges sit below Linux' ephemeral port range (32768+), so outgoing
// connections do not grab them, and they do not overlap, so web !== backend.
export const WEB_PORT_BASE = 12_000;
export const BACKEND_PORT_BASE = 22_000;
export const PORT_RANGE_SIZE = 10_000;

export const CI_WEB_PORT = 4173;
export const CI_BACKEND_PORT = 3100;

export type E2EPorts = { web: number; backend: number };

/** Stable per-checkout ports (pure; no environment access). */
export const derivePortsFromPath = (checkoutPath: string): E2EPorts => {
  const hash = createHash("sha256").update(checkoutPath).digest();
  const offset = hash.readUInt32BE(0) % PORT_RANGE_SIZE;
  return { web: WEB_PORT_BASE + offset, backend: BACKEND_PORT_BASE + offset };
};

const parsePort = (name: string, value: string): number => {
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error(`${name} must be a port number (1-65535), got "${value}"`);
  }
  return port;
};

/** Ports for this run: explicit env vars, else CI defaults in CI, else per-checkout ports. */
export const resolveE2EPorts = (
  env: NodeJS.ProcessEnv,
  checkoutPath: string,
): E2EPorts => {
  const fallback = env.CI
    ? { web: CI_WEB_PORT, backend: CI_BACKEND_PORT }
    : derivePortsFromPath(checkoutPath);
  return {
    web: env.E2E_WEB_PORT ? parsePort("E2E_WEB_PORT", env.E2E_WEB_PORT) : fallback.web,
    backend: env.E2E_BACKEND_PORT
      ? parsePort("E2E_BACKEND_PORT", env.E2E_BACKEND_PORT)
      : fallback.backend,
  };
};

// Repo root = four levels above this file (apps/web/e2e/support).
// realpath: the same checkout reached through a symlink keeps its ports.
export const checkoutRoot = realpathSync(resolve(import.meta.dirname, "../../../.."));

export const e2ePorts: E2EPorts = resolveE2EPorts(process.env, checkoutRoot);
