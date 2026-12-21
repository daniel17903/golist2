import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { Browser, BrowserContext, BrowserContextOptions, Page, WebSocketRoute } from "@playwright/test";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";
import { backendUrl } from "../support/backendApi";
import { fixedNow, type SeedData } from "./data";
import { keyboardHeight, viewports, type ViewportId } from "./viewports";

// Shared plumbing of the Brise visual comparison: identical fonts, clock and
// data for the app and the reference, the (simulated) mobile keyboard, image
// diffing and the result files the report is built from.

const repoRoot = resolve(import.meta.dirname, "../../../..");
export const referenceHtml = resolve(repoRoot, "docs/design/brise/brise-reference.html");
export const resultsDir = resolve(import.meta.dirname, "../../test-results/visual");
export const dataDir = resolve(resultsDir, "data");

export const caseId = (viewIndex: number, slug: string, viewportId: ViewportId) =>
  `${String(viewIndex).padStart(2, "0")}-${slug}-${viewportId}`;

export const imagePath = (kind: "app" | "ref" | "diff", id: string) => resolve(resultsDir, kind, `${id}.png`);

const writeFileEnsuringDir = (path: string, content: Buffer | string) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
};

// ---------------------------------------------------------------- fonts

const interWeights = [400, 500, 600, 700, 800] as const;

// Both sides render with the same Inter build (@fontsource/inter), so the
// diff measures layout and colour, not the font that happens to be installed.
const interCss = () => {
  const require = createRequire(import.meta.url);
  const dir = dirname(require.resolve("@fontsource/inter/package.json"));
  return interWeights
    .map((weight) => {
      const data = readFileSync(resolve(dir, `files/inter-latin-${weight}-normal.woff2`)).toString("base64");
      return `@font-face{font-family:"Inter";font-style:normal;font-weight:${weight};font-display:block;src:url(data:font/woff2;base64,${data}) format("woff2")}`;
    })
    .join("\n");
};

let cachedInterCss: string | undefined;

const installFonts = async (context: BrowserContext) => {
  cachedInterCss ??= interCss();
  await context.addInitScript(
    ({ css }) => {
      const add = () => {
        const style = document.createElement("style");
        style.dataset.harness = "fonts";
        style.textContent = css;
        document.head.append(style);
      };
      if (document.head) {
        add();
      } else {
        document.addEventListener("DOMContentLoaded", add);
      }
    },
    { css: cachedInterCss },
  );
};

export const waitForFonts = async (page: Page) => {
  await page.evaluate(async () => {
    await Promise.all(["400", "500", "600", "700", "800"].map((weight) => document.fonts.load(`${weight} 16px Inter`)));
    await document.fonts.ready;
  });
};

// ---------------------------------------------------------------- contexts

export const contextOptionsFor = (viewportId: ViewportId): BrowserContextOptions => {
  const { width, height } = viewports[viewportId];
  const isTouchDevice = width < 1024;
  return {
    viewport: { width, height },
    deviceScaleFactor: 1,
    // Phones and tablets get overlay scrollbars and a mobile viewport, like the real devices.
    isMobile: isTouchDevice,
    hasTouch: isTouchDevice,
    locale: "de-DE",
    timezoneId: "Europe/Berlin",
    colorScheme: "light",
    reducedMotion: "no-preference",
  };
};

export const newVisualContext = async (
  browser: Browser,
  viewportId: ViewportId,
  extra: BrowserContextOptions = {},
) => {
  const context = await browser.newContext({ ...contextOptionsFor(viewportId), ...extra });
  await installFonts(context);
  return context;
};

// ---------------------------------------------------------------- app side

export class BackendSwitch {
  private reachable = true;
  private readonly sockets = new Set<WebSocketRoute>();

  static async install(page: Page) {
    const instance = new BackendSwitch();
    await page.route(`${backendUrl}/**`, async (route) => {
      if (instance.reachable) {
        await route.fallback();
      } else {
        await route.abort("internetdisconnected");
      }
    });
    await page.routeWebSocket(/\/v1\/ws/, (ws) => {
      if (!instance.reachable) {
        void ws.close({ code: 4000, reason: "backend unreachable" });
        return;
      }
      const server = ws.connectToServer();
      instance.sockets.add(ws);
      ws.onMessage((message) => server.send(message));
      server.onMessage((message) => ws.send(message));
      ws.onClose((code, reason) => {
        instance.sockets.delete(ws);
        void server.close({ code, reason });
      });
      server.onClose((code, reason) => {
        instance.sockets.delete(ws);
        void ws.close({ code, reason });
      });
    });
    return instance;
  }

  async disconnect(page: Page) {
    this.reachable = false;
    await Promise.all([...this.sockets].map((ws) => ws.close({ code: 1001 })));
    this.sockets.clear();
    await page.evaluate(() => window.dispatchEvent(new Event("offline")));
  }
}

export type AppPage = { page: Page; backend: BackendSwitch };

// Locale de, no language suggestion, recorded clipboard, switchable keyboard
// and fixed clock. Nothing here touches the app's code.
export const preparePage = async (context: BrowserContext, options: { suppressLanguageSuggestion?: boolean } = {}) => {
  const page = await context.newPage();
  await page.clock.setFixedTime(fixedNow);
  const backend = await BackendSwitch.install(page);
  const suppress = options.suppressLanguageSuggestion ?? true;
  await page.addInitScript(
    ({ suppressLanguageSuggestion, keyboardColor }) => {
      localStorage.setItem("golist.languagePreference", "de");
      localStorage.setItem("golist.locale", "de");
      if (suppressLanguageSuggestion && !localStorage.getItem("golist.languageSuggestionHandled")) {
        localStorage.setItem(
          "golist.languageSuggestionHandled",
          JSON.stringify({ suggestedLocale: "en", handledAt: Date.now(), action: "dismissed" }),
        );
      }
      const copied: string[] = [];
      Reflect.set(window, "__golistCopied", copied);
      Object.defineProperty(window.navigator, "clipboard", {
        configurable: true,
        value: {
          writeText: async (text: string) => {
            copied.push(text);
          },
          readText: async () => copied[copied.length - 1] ?? "",
        },
      });
      Object.defineProperty(window.navigator, "share", { configurable: true, value: undefined });

      // SIMULATED keyboard: shrink visualViewport (what useKeyboardInset reads)
      // and paint a grey area where the keyboard would be. A real keyboard
      // behaves differently on iOS/Android; this only exercises the layout.
      const viewport = window.visualViewport;
      if (viewport) {
        let inset = 0;
        Object.defineProperty(viewport, "height", { configurable: true, get: () => window.innerHeight - inset });
        Object.defineProperty(viewport, "offsetTop", { configurable: true, get: () => 0 });
        Reflect.set(window, "__setKeyboardInset", (pixels: number) => {
          inset = pixels;
          let area = document.getElementById("harness-keyboard");
          if (!area && pixels > 0) {
            area = document.createElement("div");
            area.id = "harness-keyboard";
            area.style.cssText = `position:fixed;left:0;right:0;bottom:0;background:${keyboardColor};z-index:2147483647;pointer-events:none`;
            document.body.append(area);
          }
          if (area) {
            area.style.height = `${pixels}px`;
            area.style.display = pixels > 0 ? "block" : "none";
          }
          viewport.dispatchEvent(new Event("resize"));
          viewport.dispatchEvent(new Event("scroll"));
          window.dispatchEvent(new Event("resize"));
        });
      }
    },
    { suppressLanguageSuggestion: suppress, keyboardColor: "#8d9298" },
  );
  return { page, backend } satisfies AppPage;
};

export const simulateKeyboard = async (page: Page, pixels: number = keyboardHeight) => {
  await page.evaluate((value) => {
    const setter: unknown = Reflect.get(window, "__setKeyboardInset");
    if (typeof setter === "function") {
      setter(value);
    }
  }, pixels);
};

// Writes the sample data into IndexedDB / localStorage and reloads, so the
// app boots straight into it.
//
// The data is written twice: on the first boot the sync client pushes the
// lists to the backend, which hands back its own `createdAt` (the real wall
// clock, not the fixed test time). That would scramble the creation order the
// reference data relies on (todo order) and make history items look like
// "quick toggles" in the statistics. After the sync has settled, writing the
// original values again keeps them: the server already has the items with the
// same `updatedAt`, so nothing is replaced.
export const seedApp = async (page: Page, seed: SeedData, extra: { markDeviceOnItems?: string[] } = {}) => {
  await page.goto("/");
  const title = page.getByRole("button", { name: "Listenname bearbeiten" });
  await title.waitFor();
  for (const pass of [1, 2]) {
    await page.evaluate(
      async ({ lists, items, activeListId, listLastUsedAt, markDeviceOnItems }) => {
        const database = await new Promise<IDBDatabase>((resolveOpen, rejectOpen) => {
          const request = indexedDB.open("golist");
          request.onsuccess = () => resolveOpen(request.result);
          request.onerror = () => rejectOpen(request.error);
        });
        const deviceId = localStorage.getItem("golist.deviceId") ?? undefined;
        await new Promise<void>((resolveTx, rejectTx) => {
          const tx = database.transaction(["lists", "items"], "readwrite");
          tx.objectStore("lists").clear();
          tx.objectStore("items").clear();
          for (const list of lists) {
            tx.objectStore("lists").put(list);
          }
          for (const item of items) {
            const createdByDeviceId = markDeviceOnItems.includes(item.name) ? deviceId : undefined;
            tx.objectStore("items").put(createdByDeviceId ? { ...item, createdByDeviceId } : item);
          }
          tx.oncomplete = () => resolveTx();
          tx.onerror = () => rejectTx(tx.error);
        });
        database.close();
        localStorage.setItem("golist.selectedListId", activeListId);
        localStorage.setItem("golist.listLastUsedAt", JSON.stringify(listLastUsedAt));
      },
      { ...seed, markDeviceOnItems: extra.markDeviceOnItems ?? [] },
    );
    await page.reload();
    await title.waitFor();
    if (pass === 1) {
      await waitForFirstSync(page, seed);
    }
  }
};

// The first boot's sync is done once the server's `createdAt` values have
// replaced the seeded ones in IndexedDB and stopped changing. Polls the
// database instead of sleeping; a seed the sync does not touch (nothing to
// scramble) falls through after the cap.
const waitForFirstSync = async (page: Page, seed: SeedData) => {
  const seeded = Object.fromEntries([...seed.lists, ...seed.items].map((record) => [record.id, record.createdAt]));
  await page
    .waitForFunction(
      async ({ expected, state }) => {
        const database = await new Promise<IDBDatabase>((resolveOpen, rejectOpen) => {
          const request = indexedDB.open("golist");
          request.onsuccess = () => resolveOpen(request.result);
          request.onerror = () => rejectOpen(request.error);
        });
        const readAll = (store: string) =>
          new Promise<Array<{ id: string; createdAt: number }>>((resolveAll, rejectAll) => {
            const request = database.transaction(store, "readonly").objectStore(store).getAll();
            request.onsuccess = () => resolveAll(request.result);
            request.onerror = () => rejectAll(request.error);
          });
        const records = [...(await readAll("lists")), ...(await readAll("items"))];
        database.close();
        const snapshot = JSON.stringify(records.map((record) => [record.id, record.createdAt]).sort());
        const replaced = records.some((record) => expected[record.id] !== undefined && expected[record.id] !== record.createdAt);
        // Changed from the seed and identical on two consecutive polls.
        const stable = replaced && state.last === snapshot;
        state.last = snapshot;
        return stable;
      },
      { expected: seeded, state: { last: "" } },
      { polling: 250, timeout: 5000 },
    )
    .catch(() => undefined);
};

// Lets pending sync / animations finish so two runs produce the same pixels.
export const settle = async (page: Page) => {
  await waitForFonts(page);
  await page.waitForTimeout(500);
};

export const shootApp = async (page: Page, id: string) => {
  const path = imagePath("app", id);
  mkdirSync(dirname(path), { recursive: true });
  await page.screenshot({ path, animations: "disabled", caret: "hide" });
  return path;
};

// ---------------------------------------------------------------- reference side

export const shootReference = async (
  context: BrowserContext,
  viewIndex: number,
  id: string,
  options: { keyboard?: number } = {},
) => {
  const page = await context.newPage();
  await page.clock.setFixedTime(fixedNow);
  const url = new URL(pathToFileURL(referenceHtml).href);
  url.searchParams.set("view", String(viewIndex));
  url.searchParams.set("chrome", "0");
  if (options.keyboard) {
    url.searchParams.set("kb", String(options.keyboard));
  }
  await page.goto(url.href);
  await page.locator("html[data-ready='1']").waitFor({ state: "attached" });
  await page.addStyleTag({ content: ".caret{visibility:hidden}" });
  await waitForFonts(page);
  await page.waitForTimeout(150);
  const path = imagePath("ref", id);
  mkdirSync(dirname(path), { recursive: true });
  await page.screenshot({ path, animations: "disabled", caret: "hide" });
  await page.close();
  return path;
};

// ---------------------------------------------------------------- diff + results

export type DiffResult = {
  width: number;
  height: number;
  diffPixels: number;
  totalPixels: number;
  diffPercent: number;
};

export const diffScreenshots = (appPath: string, refPath: string, diffPath: string): DiffResult => {
  const app = PNG.sync.read(readFileSync(appPath));
  const ref = PNG.sync.read(readFileSync(refPath));
  if (app.width !== ref.width || app.height !== ref.height) {
    throw new Error(`screenshot sizes differ: app ${app.width}×${app.height}, reference ${ref.width}×${ref.height}`);
  }
  const output = new PNG({ width: app.width, height: app.height });
  const diffPixels = pixelmatch(app.data, ref.data, output.data, app.width, app.height, { threshold: 0.1 });
  writeFileEnsuringDir(diffPath, PNG.sync.write(output));
  const totalPixels = app.width * app.height;
  return {
    width: app.width,
    height: app.height,
    diffPixels,
    totalPixels,
    diffPercent: Math.round((diffPixels / totalPixels) * 10_000) / 100,
  };
};

export type Measurements = {
  // Elements reaching outside the viewport horizontally (px beyond the edge).
  horizontalOverflow: Array<{ element: string; overflowPx: number }>;
  documentScrollWidth: number;
  viewportWidth: number;
  // Item names / quantities that do not fit completely (clamped to 2 lines / 1 line).
  clippedItemNames: string[];
  clippedItemQuantities: string[];
  // Dialog geometry (only measured when a dialog is open).
  dialog?: {
    top: number;
    bottom: number;
    visibleBottom: number;
    inputRect: { top: number; bottom: number } | null;
    inputVisible: boolean | null;
    scrollContainers: number;
    lastCardReachable: boolean | null;
    cards: number;
  };
};

// Layout facts that are not visible in a pixel diff: overflow, clipped text,
// where the dialog sits relative to the (simulated) keyboard.
export const measureApp = async (page: Page, keyboard = 0): Promise<Measurements> =>
  page.evaluate((keyboardPixels) => {
    const viewportWidth = window.innerWidth;
    const describe = (element: Element) => {
      const className = typeof element.className === "string" ? element.className.trim().split(/\s+/).slice(0, 2).join(".") : "";
      return `${element.tagName.toLowerCase()}${className ? `.${className}` : ""}`;
    };
    const horizontalOverflow: Array<{ element: string; overflowPx: number }> = [];
    for (const element of document.querySelectorAll("body *")) {
      if (element.closest("[aria-hidden='true']") || element.closest(".drawer-overlay:not(.drawer-overlay--open)")) {
        continue;
      }
      const style = getComputedStyle(element);
      if (style.display === "none" || style.visibility === "hidden" || style.position === "fixed") {
        continue;
      }
      const rect = element.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) {
        continue;
      }
      const overflowPx = Math.round(Math.max(rect.right - viewportWidth, -rect.left));
      if (overflowPx > 1) {
        horizontalOverflow.push({ element: describe(element), overflowPx });
      }
    }
    horizontalOverflow.sort((a, b) => b.overflowPx - a.overflowPx);

    const clippedItemNames = [...document.querySelectorAll(".item-name")]
      .filter((element) => element.scrollHeight > element.clientHeight + 1)
      .map((element) => element.textContent ?? "");
    const clippedItemQuantities = [...document.querySelectorAll(".item-quantity")]
      .filter((element) => element.scrollWidth > element.clientWidth + 1)
      .map((element) => element.textContent ?? "");

    const modal = document.querySelector("[role='dialog'] .modal");
    let dialog: Measurements["dialog"];
    if (modal) {
      const modalRect = modal.getBoundingClientRect();
      const visibleBottom = window.innerHeight - keyboardPixels;
      const input = modal.querySelector("input, textarea");
      const inputRect = input ? input.getBoundingClientRect() : null;
      const scrollContainers = [modal, ...modal.querySelectorAll("*")].filter((element) => {
        const overflowY = getComputedStyle(element).overflowY;
        return (overflowY === "auto" || overflowY === "scroll") && element.scrollHeight > element.clientHeight + 1;
      });
      const cards = [...modal.querySelectorAll(".item-card--dialog")];
      let lastCardReachable: boolean | null = null;
      if (cards.length > 0) {
        const scrollPositions = scrollContainers.map((container) => container.scrollTop);
        for (const container of scrollContainers) {
          container.scrollTop = container.scrollHeight;
        }
        const last = cards[cards.length - 1]?.getBoundingClientRect();
        lastCardReachable = last ? last.top >= 0 && last.bottom <= visibleBottom + 1 : null;
        scrollContainers.forEach((container, index) => {
          container.scrollTop = scrollPositions[index] ?? 0;
        });
      }
      dialog = {
        top: Math.round(modalRect.top),
        bottom: Math.round(modalRect.bottom),
        visibleBottom,
        inputRect: inputRect ? { top: Math.round(inputRect.top), bottom: Math.round(inputRect.bottom) } : null,
        inputVisible: inputRect ? inputRect.top >= 0 && inputRect.bottom <= visibleBottom : null,
        scrollContainers: scrollContainers.length,
        lastCardReachable,
        cards: cards.length,
      };
    }

    return {
      horizontalOverflow: horizontalOverflow.slice(0, 6),
      documentScrollWidth: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
      viewportWidth,
      clippedItemNames,
      clippedItemQuantities,
      dialog,
    };
  }, keyboard);

export type CaseResult = {
  id: string;
  view: number;
  slug: string;
  name: string;
  viewport: ViewportId;
  status: "compared" | "setup-failed" | "skipped";
  note?: string;
  error?: string;
  diff?: DiffResult;
  measurements?: Measurements;
};

export const writeCaseResult = (result: CaseResult) => {
  writeFileEnsuringDir(resolve(dataDir, `${result.id}.json`), `${JSON.stringify(result, null, 2)}\n`);
};

// Drops the result of an earlier run, so a case that breaks halfway never keeps a stale diff in the report.
export const clearCaseResult = (id: string) => {
  rmSync(resolve(dataDir, `${id}.json`), { force: true });
};
