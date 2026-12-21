import { describe, expect, it } from "vitest";
import {
  BACKEND_PORT_BASE,
  CI_BACKEND_PORT,
  CI_WEB_PORT,
  PORT_RANGE_SIZE,
  WEB_PORT_BASE,
  derivePortsFromPath,
  resolveE2EPorts,
} from "./ports";

describe("derivePortsFromPath", () => {
  it("is deterministic", () => {
    expect(derivePortsFromPath("/home/a/golist2")).toEqual(derivePortsFromPath("/home/a/golist2"));
  });

  it("stays in range with web and backend in separate ranges", () => {
    for (let i = 0; i < 500; i += 1) {
      const { web, backend } = derivePortsFromPath(`/work/tree-${i}`);
      expect(web).toBeGreaterThanOrEqual(WEB_PORT_BASE);
      expect(web).toBeLessThan(WEB_PORT_BASE + PORT_RANGE_SIZE);
      expect(backend).toBeGreaterThanOrEqual(BACKEND_PORT_BASE);
      expect(backend).toBeLessThan(BACKEND_PORT_BASE + PORT_RANGE_SIZE);
      expect(web).not.toBe(backend);
    }
  });

  it("gives different checkouts different ports", () => {
    const a = derivePortsFromPath("/home/a/.t3/worktrees/golist2/one");
    const b = derivePortsFromPath("/home/a/.t3/worktrees/golist2/two");
    expect(a).not.toEqual(b);
  });
});

describe("resolveE2EPorts", () => {
  it("uses the per-checkout ports locally", () => {
    expect(resolveE2EPorts({}, "/x")).toEqual(derivePortsFromPath("/x"));
  });

  it("keeps the classic ports in CI", () => {
    expect(resolveE2EPorts({ CI: "true" }, "/x")).toEqual({
      web: CI_WEB_PORT,
      backend: CI_BACKEND_PORT,
    });
  });

  it("lets explicit variables win, independently of each other", () => {
    const derived = derivePortsFromPath("/x");
    expect(resolveE2EPorts({ E2E_WEB_PORT: "5000" }, "/x")).toEqual({
      web: 5000,
      backend: derived.backend,
    });
    expect(
      resolveE2EPorts({ CI: "true", E2E_BACKEND_PORT: "6000" }, "/x"),
    ).toEqual({ web: CI_WEB_PORT, backend: 6000 });
  });

  it("rejects invalid ports", () => {
    expect(() => resolveE2EPorts({ E2E_WEB_PORT: "abc" }, "/x")).toThrow(/E2E_WEB_PORT/);
    expect(() => resolveE2EPorts({ E2E_BACKEND_PORT: "70000" }, "/x")).toThrow(/E2E_BACKEND_PORT/);
  });
});
