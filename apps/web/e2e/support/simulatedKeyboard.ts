import type { Locator, Page } from "@playwright/test";

// SIMULATED mobile keyboard.
//
// Headless Chromium has no soft keyboard, so these specs fake the one signal
// the app reads: `window.visualViewport`. `installSimulatedVisualViewport`
// replaces it (before any app code runs) with a controllable EventTarget that
// mirrors what iOS Safari / Android Chrome report while the keyboard is open:
//
//   - `window.innerHeight` (the layout viewport) does NOT change,
//   - `visualViewport.height` shrinks by the keyboard height,
//   - `visualViewport.offsetTop` / `pageTop` is how far the browser scrolled the
//     visual viewport inside the layout viewport (0 .. keyboard height),
//   - `resize` and `scroll` events fire on the visualViewport.
//
// The visible area in layout-viewport coordinates is therefore
// [offsetTop, offsetTop + height]. `useKeyboardInset` turns the difference to
// `window.innerHeight` into the `--keyboard-inset` CSS variable.
//
// This verifies the app's reaction to the signal, not real keyboard behaviour
// (real iOS/Android devices still need a manual check).

declare global {
  interface Window {
    __simulatedKeyboard?: { set: (keyboardHeight: number, offsetTop: number) => void };
  }
}

export type KeyboardState = {
  /** Height of the (simulated) keyboard in CSS px. */
  height: number;
  /** How far the visual viewport is scrolled down inside the layout viewport. */
  offsetTop: number;
};

export type VisibleArea = { top: number; bottom: number; height: number };

export const installSimulatedVisualViewport = async (page: Page) => {
  await page.addInitScript(() => {
    const state = { height: window.innerHeight, offsetTop: 0, scale: 1 };
    const viewport = new EventTarget();
    Object.defineProperties(viewport, {
      width: { get: () => window.innerWidth },
      height: { get: () => state.height },
      offsetTop: { get: () => state.offsetTop },
      offsetLeft: { get: () => 0 },
      pageTop: { get: () => state.offsetTop + window.scrollY },
      pageLeft: { get: () => window.scrollX },
      scale: { get: () => state.scale },
    });
    Object.defineProperty(window, "visualViewport", { configurable: true, value: viewport });
    window.__simulatedKeyboard = {
      set(keyboardHeight, offsetTop) {
        state.height = window.innerHeight - keyboardHeight;
        state.offsetTop = offsetTop;
        viewport.dispatchEvent(new Event("resize"));
        viewport.dispatchEvent(new Event("scroll"));
      },
    };
  });
};

export const openKeyboard = async (page: Page, { height, offsetTop = 0 }: KeyboardState) => {
  await page.evaluate(
    ({ height, offsetTop }) => {
      window.__simulatedKeyboard?.set(height, offsetTop);
    },
    { height, offsetTop },
  );
};

export const closeKeyboard = async (page: Page) => {
  await openKeyboard(page, { height: 0, offsetTop: 0 });
};

export const visibleArea = (page: Page): Promise<VisibleArea> =>
  page.evaluate(() => {
    const vv = window.visualViewport!;
    return { top: vv.offsetTop, bottom: vv.offsetTop + vv.height, height: vv.height };
  });

export const keyboardInsetVar = (page: Page) =>
  page.evaluate(() => document.documentElement.style.getPropertyValue("--keyboard-inset").trim());

// Elements inside `root` that really scroll: overflow auto/scroll AND content
// taller than the box. Includes `root` itself.
export const scrollableAreas = (root: Locator): Promise<string[]> =>
  root.evaluate((rootEl) => {
    const describe = (el: Element) => `${el.tagName.toLowerCase()}${el.className ? `.${String(el.className).trim().split(/\s+/).join(".")}` : ""}`;
    return [rootEl, ...Array.from(rootEl.querySelectorAll("*"))]
      .filter((el) => {
        const style = getComputedStyle(el);
        const scrolls = style.overflowY === "auto" || style.overflowY === "scroll";
        return scrolls && el.scrollHeight > el.clientHeight + 1;
      })
      .map(describe);
  });

// body/html must never scroll while a dialog is open.
export const pageScroll = (page: Page) =>
  page.evaluate(() => {
    const el = document.scrollingElement ?? document.documentElement;
    return { scrollY: window.scrollY, overflow: el.scrollHeight - el.clientHeight };
  });
