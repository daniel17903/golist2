import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, type Page } from "@playwright/test";
import {
  addCalendarDays,
  berlinDateOf,
  berlinMidnight as berlinMidnightOf,
} from "@golist/shared/domain/berlin-time";
import type { GoListApp } from "./goListApp";

// Shared helpers of the design-agnostic layout / keyboard regression specs
// (layout-regression.spec.ts, keyboard.spec.ts). Everything here measures the
// rendered DOM (computed styles, bounding boxes, Range rects) and never looks
// at pixels, colours or class names other than the ones the redesign keeps:
// `.item-card`, `.item-name`, `.item-quantity`, `.item-icon`.

export type ViewportCase = { key: string; width: number; height: number };

export const viewportCases: ViewportCase[] = [
  { key: "320x568", width: 320, height: 568 },
  { key: "360x780", width: 360, height: 780 },
  { key: "375x667", width: 375, height: 667 },
  { key: "390x844", width: 390, height: 844 },
  { key: "412x915", width: 412, height: 915 },
  { key: "430x932", width: 430, height: 932 },
  { key: "844x390 landscape", width: 844, height: 390 },
  { key: "820x1180 tablet", width: 820, height: 1180 },
  { key: "1280x800 desktop", width: 1280, height: 800 },
];

// ---------- deterministic font ----------

const fontDataUrl = (() => {
  const file = resolve(import.meta.dirname, "../fixtures/Inter-subset.woff2");
  return `data:font/woff2;base64,${readFileSync(file).toString("base64")}`;
})();

// The app's font stack starts with "Inter" but never ships it, so the text
// metrics would depend on the fonts of the machine running the test. Defining
// the family from a bundled subset makes every measurement reproducible.
export const installTestFont = async (page: Page) => {
  await page.addInitScript((url) => {
    const add = () => {
      const style = document.createElement("style");
      style.dataset.e2eFont = "";
      style.textContent = `@font-face { font-family: "Inter"; font-weight: 100 900; font-style: normal; src: url("${url}") format("woff2"); }`;
      document.head.appendChild(style);
    };
    if (document.head) {
      add();
    } else {
      document.addEventListener("DOMContentLoaded", add, { once: true });
    }
  }, fontDataUrl);
};

export const waitForTestFont = async (page: Page) => {
  await expect
    .poll(() => page.evaluate(async () => {
      await document.fonts.load('500 15px "Inter"');
      return document.fonts.check('500 15px "Inter"') && document.fonts.status === "loaded";
    }))
    .toBe(true);
};

// ---------- seeding ----------

export type SeedItem = {
  name: string;
  quantityOrUnit?: string;
  /** Deleted items are not shown but feed the add dialog's suggestions. */
  deleted?: boolean;
  dueDate?: number;
  assignedTo?: string;
  recurrence?: string;
  description?: string;
  points?: number;
};

// Writes items straight into the app's IndexedDB (one tab == one device) and
// reloads, so layout tests do not pay for adding dozens of items through the UI.
export const seedItems = async (app: GoListApp, items: SeedItem[]) => {
  const listId = await app.activeListId();
  await app.page.evaluate(
    async ({ listId, items }) => {
      const open = new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open("golist");
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const idb = await open;
      const base = Date.now() - items.length * 1000;
      await new Promise<void>((resolve, reject) => {
        const tx = idb.transaction("items", "readwrite");
        const store = tx.objectStore("items");
        items.forEach((item, index) => {
          const at = base + index * 1000;
          store.put({
            id: crypto.randomUUID(),
            listId,
            name: item.name,
            quantityOrUnit: item.quantityOrUnit,
            iconName: "default",
            category: "other",
            deleted: item.deleted ?? false,
            createdAt: at,
            updatedAt: at,
            ...(item.dueDate !== undefined ? { dueDate: item.dueDate } : {}),
            ...(item.assignedTo ? { assignedTo: item.assignedTo } : {}),
            ...(item.recurrence ? { recurrence: item.recurrence } : {}),
            ...(item.description ? { description: item.description } : {}),
            ...(item.points !== undefined ? { points: item.points } : {}),
          });
        });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      idb.close();
    },
    { listId, items },
  );
  await app.reload();
};

// Berlin midnight of today + `offsetDays` (the app stores due dates that way).
export const berlinMidnight = (offsetDays: number) =>
  berlinMidnightOf(addCalendarDays(berlinDateOf(Date.now()), offsetDays));

export const weeklyRecurrence = JSON.stringify({ every: 1, unit: "week", anchor: "from_due_date" });

// ---------- measurements (run inside the page) ----------

export type Box = { left: number; top: number; right: number; bottom: number };

export type PartMeasure = {
  rect: Box & { width: number; height: number };
  text: string;
  /** Characters (without whitespace) that are actually painted, i.e. not clipped, not replaced by an ellipsis. */
  visibleChars: number;
  totalChars: number;
  /** Lines of text that are at least partly painted / lines the text needs at this width. */
  visibleLines: number;
  totalLines: number;
  fontSize: string;
  lineHeightPx: number;
  /** Height of the element's content box in lines (content height / line height). */
  boxLines: number;
};

export type RootMeasure = {
  rect: Box & { width: number; height: number };
  /** `null` when the root has no such part (e.g. a tile without quantity). */
  parts: Record<string, PartMeasure | null | undefined>;
};

// Measures every element matching `rootSelector` and, inside each, the first
// element matching each selector in `parts`. For text parts it reports how many
// characters are really painted (see PartMeasure). The function body is
// serialised into the page, so it must stay self-contained.
export const measureRoots = (
  page: Page,
  rootSelector: string,
  parts: Record<string, string>,
): Promise<RootMeasure[]> =>
  page.evaluate(
    ({ rootSelector, parts }) => {
      const round = (value: number) => Math.round(value * 100) / 100;
      const toRect = (r: DOMRect) => ({
        left: round(r.left),
        top: round(r.top),
        right: round(r.right),
        bottom: round(r.bottom),
        width: round(r.width),
        height: round(r.height),
      });

      // Painted area of `el`: its box intersected with every overflow:hidden/clip
      // ancestor. Scroll containers (overflow auto/scroll) just scroll content out
      // of view, which is not "text cut off".
      const clipRectOf = (el: Element) => {
        const own = el.getBoundingClientRect();
        let left = own.left, top = own.top, right = own.right, bottom = own.bottom;
        const clips = (value: string) => value === "hidden" || value === "clip";
        for (let node: Element | null = el; node && node !== document.documentElement; node = node.parentElement) {
          const style = getComputedStyle(node);
          if (node === el || clips(style.overflowX) || clips(style.overflowY)) {
            const r = node.getBoundingClientRect();
            if (node === el) {
              // Text is clipped at the content box of its own element (padding/border excluded).
              const px = (value: string) => parseFloat(value) || 0;
              left = Math.max(left, r.left + px(style.borderLeftWidth) + px(style.paddingLeft));
              top = Math.max(top, r.top + px(style.borderTopWidth) + px(style.paddingTop));
              right = Math.min(right, r.right - px(style.borderRightWidth) - px(style.paddingRight));
              bottom = Math.min(bottom, r.bottom - px(style.borderBottomWidth) - px(style.paddingBottom));
              continue;
            }
            left = Math.max(left, r.left);
            top = Math.max(top, r.top);
            right = Math.min(right, r.right);
            bottom = Math.min(bottom, r.bottom);
          }
        }
        return { left, top, right, bottom };
      };

      const ellipsisWidth = (el: Element) => {
        const probe = document.createElement("span");
        probe.textContent = "…";
        probe.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap;";
        el.appendChild(probe);
        const width = probe.getBoundingClientRect().width;
        probe.remove();
        return width;
      };

      const measurePart = (el: HTMLElement) => {
        const style = getComputedStyle(el);
        const lineHeightPx = style.lineHeight === "normal" ? parseFloat(style.fontSize) * 1.2 : parseFloat(style.lineHeight);
        const box = el.getBoundingClientRect();
        const clip = clipRectOf(el);
        const chars: { right: number; cy: number; visible: boolean }[] = [];
        const range = document.createRange();
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          const text = node.textContent ?? "";
          for (let i = 0; i < text.length; i += 1) {
            if (/\s/.test(text[i])) {
              continue;
            }
            range.setStart(node, i);
            range.setEnd(node, i + 1);
            const r = range.getClientRects()[0];
            if (!r) {
              continue;
            }
            const cx = (r.left + r.right) / 2;
            const cy = (r.top + r.bottom) / 2;
            chars.push({
              right: r.right,
              cy,
              visible: cx >= clip.left && cx <= clip.right && cy >= clip.top && cy <= clip.bottom,
            });
          }
        }
        // Group characters into lines by their vertical centre.
        const lineCentres: number[] = [];
        const lineOf = chars.map((c) => {
          let index = lineCentres.findIndex((centre) => Math.abs(centre - c.cy) < lineHeightPx / 3);
          if (index === -1) {
            lineCentres.push(c.cy);
            index = lineCentres.length - 1;
          }
          return index;
        });
        const visibleLineIndexes = new Set(chars.flatMap((c, i) => (c.visible ? [lineOf[i]] : [])));
        let visibleChars = chars.filter((c) => c.visible).length;
        if (chars.some((c) => !c.visible) && visibleChars > 0) {
          // The browser paints "…" in place of the end of the last visible line.
          const lastLine = Math.max(...visibleLineIndexes);
          const limit = clip.right - ellipsisWidth(el);
          visibleChars -= chars.filter((c, i) => c.visible && lineOf[i] === lastLine && c.right > limit).length;
        }
        return {
          rect: toRect(box),
          text: el.textContent ?? "",
          visibleChars,
          totalChars: chars.length,
          visibleLines: visibleLineIndexes.size,
          totalLines: lineCentres.length,
          fontSize: style.fontSize,
          lineHeightPx: round(lineHeightPx),
          // Content height (without padding/border) in lines.
          boxLines: round(
            (box.height -
              parseFloat(style.paddingTop) -
              parseFloat(style.paddingBottom) -
              parseFloat(style.borderTopWidth) -
              parseFloat(style.borderBottomWidth)) /
              lineHeightPx,
          ),
        };
      };

      return Array.from(document.querySelectorAll<HTMLElement>(rootSelector)).map((root) => ({
        rect: toRect(root.getBoundingClientRect()),
        parts: Object.fromEntries(
          Object.entries(parts).map(([key, selector]) => {
            const el = root.querySelector<HTMLElement>(selector);
            return [key, el ? measurePart(el) : null];
          }),
        ),
      }));
    },
    { rootSelector, parts },
  );

export const tileParts = { name: ".item-name", quantity: ".item-quantity", icon: ".item-icon img" };

export const measureTiles = (page: Page, rootSelector: string) => measureRoots(page, rootSelector, tileParts);

export const intersectionArea = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
  Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

export const isInside = (inner: Box, outer: Box, tolerance = 0.75) =>
  inner.left >= outer.left - tolerance &&
  inner.top >= outer.top - tolerance &&
  inner.right <= outer.right + tolerance &&
  inner.bottom <= outer.bottom + tolerance;

const nextFrames = (page: Page) =>
  page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));

// Waits until no CSS/Web animation (grid FLIP, pop-in, dialog transitions) is
// running, so bounding boxes are final. Animations start a frame or two after the
// layout change that triggers them (resize, keyboard signal, new tiles), so the
// check runs after two frames and again after two more frames.
export const waitForAnimationsToFinish = async (page: Page) => {
  for (let round = 0; round < 2; round += 1) {
    await nextFrames(page);
    await expect
      .poll(
        () =>
          page.evaluate(
            () =>
              document.getAnimations().filter((a) => a.playState === "running" && a.effect?.getTiming().iterations !== Infinity)
                .length,
          ),
        { message: "animations should finish" },
      )
      .toBe(0);
  }
};

export const documentOverflow = (page: Page) =>
  page.evaluate(() => ({
    htmlScrollWidth: document.documentElement.scrollWidth,
    htmlClientWidth: document.documentElement.clientWidth,
    bodyScrollWidth: document.body.scrollWidth,
    innerWidth: window.innerWidth,
  }));
