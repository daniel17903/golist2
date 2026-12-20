import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/layoutFixtures";
import type { GoListApp } from "./support/goListApp";
import {
  berlinMidnight,
  seedItems,
  viewportCases,
  waitForAnimationsToFinish,
  weeklyRecurrence,
  type ViewportCase,
} from "./support/layout";
import {
  closeKeyboard,
  keyboardInsetVar,
  openKeyboard,
  scrollableAreas,
  visibleArea,
  type VisibleArea,
} from "./support/simulatedKeyboard";

// Mobile keyboard behaviour of the add / edit dialogs, with a SIMULATED
// keyboard: headless Chromium has no soft keyboard, so `window.visualViewport`
// is replaced by a controllable fake (support/simulatedKeyboard.ts) that shrinks
// `height` and sets `offsetTop` like iOS Safari / Android Chrome do while the
// keyboard is open. These tests therefore prove how the app reacts to that
// signal (`useKeyboardInset` -> `--keyboard-inset`, dialog sizing, focus, scroll
// areas), not how a real keyboard behaves; real devices still need a manual check.
//
// The tests are design-agnostic: roles, accessible names, bounding boxes and
// computed overflow only.

test.use({ simulateKeyboard: true });

// ---------- cases ----------

type KeyboardCase = {
  viewport: ViewportCase;
  /** Keyboard height in CSS px. */
  height: number;
  /** offsetTop of the visual viewport when the browser has scrolled it (> 0). */
  scrolledOffsetTop: number;
};

const byKey = (key: string) => viewportCases.find((viewport) => viewport.key === key)!;

const keyboardCases: KeyboardCase[] = [
  { viewport: byKey("320x568"), height: 260, scrolledOffsetTop: 80 },
  { viewport: byKey("375x667"), height: 300, scrolledOffsetTop: 90 },
  { viewport: byKey("390x844"), height: 336, scrolledOffsetTop: 120 },
  { viewport: byKey("430x932"), height: 336, scrolledOffsetTop: 120 },
  { viewport: byKey("844x390 landscape"), height: 200, scrolledOffsetTop: 60 },
];

type Variant = { label: string; offsetTop: (kb: KeyboardCase) => number };
const variants: Variant[] = [
  { label: "offsetTop 0", offsetTop: () => 0 },
  { label: "offsetTop > 0", offsetTop: (kb) => kb.scrolledOffsetTop },
];

// Check groups. Groups with a known issue are excluded from the regular test and
// run alone in a `test.fail()` test (per viewport/variant), so every other check
// stays strict. When the redesign fixes an issue its `test.fail()` test starts
// passing unexpectedly: delete the rule below.
type KnownIssue = { issue: number; reason: string; groups: string[] };

const PANEL_OVERSHOOT: Omit<KnownIssue, "groups"> = {
  issue: 402,
  reason: "dialog panel ends 12px below the visible area (max-height ignores the 60px top padding)",
};
const OFFSET_TOP: Omit<KnownIssue, "groups"> = {
  issue: 403,
  reason: "dialog is anchored to the layout viewport, so the input can sit above visualViewport.offsetTop",
};
const LANDSCAPE_TILE: Omit<KnownIssue, "groups"> = {
  issue: 404,
  reason: "156px suggestion tiles are taller than the ~100px scroll area in landscape",
};

const knownIssuesFor = (title: string, kb: KeyboardCase, offsetTop: number): KnownIssue[] => {
  const key = kb.viewport.key;
  const known: KnownIssue[] = [];
  if (title === "add item dialog") {
    if (!(key === "430x932" && offsetTop === 0)) {
      known.push({ ...PANEL_OVERSHOOT, groups: ["panel-visible"] });
    }
    if (offsetTop > 0 && !key.includes("landscape")) {
      known.push({ ...OFFSET_TOP, groups: ["input-visible"] });
    }
    if (key.includes("landscape")) {
      known.push({ ...LANDSCAPE_TILE, groups: ["last-suggestion"] });
    }
  }
  if (title === "todo dialogs" && offsetTop > 0 && (key === "390x844" || key === "430x932")) {
    known.push({ ...OFFSET_TOP, groups: ["title-visible"] });
  }
  return known;
};

type Checks = { enabled: (group: string) => boolean };

// One test per viewport: the page is prepared once, then each keyboard variant
// runs in turn. Known issues get one extra `test.fail()` test per variant that
// runs only their check groups.
const registerKeyboardTests = (
  title: string,
  prepare: (app: GoListApp) => Promise<void>,
  scenario: (app: GoListApp, kb: KeyboardCase, offsetTop: number, checks: Checks) => Promise<void>,
) => {
  for (const kb of keyboardCases) {
    const label = `${title} @ ${kb.viewport.key}, keyboard ${kb.height}px`;
    const forVariant = (variant: Variant) => {
      const offsetTop = variant.offsetTop(kb);
      return { offsetTop, known: knownIssuesFor(title, kb, offsetTop) };
    };

    test(label, async ({ app }) => {
      await app.page.setViewportSize({ width: kb.viewport.width, height: kb.viewport.height });
      await prepare(app);
      for (const variant of variants) {
        const { offsetTop, known } = forVariant(variant);
        const knownGroups = new Set(known.flatMap((entry) => entry.groups));
        await scenario(app, kb, offsetTop, { enabled: (group) => !knownGroups.has(group) });
      }
    });

    for (const variant of variants) {
      const { offsetTop, known } = forVariant(variant);
      if (known.length === 0) {
        continue;
      }
      const knownGroups = new Set(known.flatMap((entry) => entry.groups));
      test(`${label}, ${variant.label} [known issue ${known.map((entry) => `#${entry.issue}`).join(", ")}]`, async ({ app }) => {
        // pre-existing, behoben im Redesign, Issues ${known.map((entry) => `#${entry.issue}`).join(", ")}
        test.fail(true, `pre-existing, fixed by the redesign: ${known.map((entry) => `#${entry.issue} ${entry.reason}`).join("; ")}`);
        await app.page.setViewportSize({ width: kb.viewport.width, height: kb.viewport.height });
        await prepare(app);
        await scenario(app, kb, offsetTop, { enabled: (group) => knownGroups.has(group) });
      });
    }
  }
};

// ---------- helpers ----------

// Double rAF so CSS transitions started by the keyboard signal exist, then wait for them.
const settle = async (page: Page) => {
  await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  await waitForAnimationsToFinish(page);
};

type Rect = { top: number; bottom: number; left: number; right: number };

const insideVisibleArea = (rect: { top: number; bottom: number } | null, area: VisibleArea) =>
  rect !== null && rect.top >= area.top - 0.5 && rect.bottom <= area.bottom + 0.5;

const rectOf = async (locator: Locator): Promise<Rect | null> => {
  const box = await locator.boundingBox();
  return box ? { top: box.y, bottom: box.y + box.height, left: box.x, right: box.x + box.width } : null;
};

// iOS only opens the keyboard when the focus happens synchronously inside the
// tap, so the app mounts the dialog with `flushSync` in the click handler and
// focuses the input right away (handleOpenAddDialog in App.tsx; do not replace
// it with an effect or `autoFocus`-only focus there). A real `click()` runs
// the handler synchronously, so the active element can be read in the very same
// task, before any effect, timer or animation frame.
const clickAddAndReadFocus = (page: Page) =>
  page.getByRole("button", { name: "Add item" }).evaluate((button: HTMLElement) => {
    button.click();
    const active = document.activeElement;
    return {
      tag: active?.tagName ?? null,
      insideDialog: Boolean(active?.closest("[role=dialog]")),
    };
  });

// Scrolls `locator` into view inside the dialog's scroll area and reports whether
// it is completely inside the visible area and not clipped by any scroll port.
const reach = (locator: Locator) =>
  locator.evaluate((el) => {
    el.scrollIntoView({ block: "nearest", inline: "nearest" });
    const rect = el.getBoundingClientRect();
    let clipped = false;
    for (let node = el.parentElement; node && node !== document.documentElement; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.overflowX !== "visible" || style.overflowY !== "visible") {
        const port = node.getBoundingClientRect();
        if (rect.top < port.top - 1 || rect.bottom > port.bottom + 1) {
          clipped = true;
        }
      }
    }
    const vv = window.visualViewport!;
    return {
      rect: { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right },
      clipped,
      area: { top: vv.offsetTop, bottom: vv.offsetTop + vv.height, height: vv.height },
    };
  });

const expectInsetVar = async (page: Page, where: string, kb: KeyboardCase, offsetTop: number) => {
  // useKeyboardInset: innerHeight - visualViewport.height - offsetTop, never negative.
  expect.soft(await keyboardInsetVar(page), `${where}: --keyboard-inset`).toBe(`${Math.max(0, kb.height - offsetTop)}px`);
};

// The page behind a dialog must not scroll. The app's scroll container is `body`
// (`position: fixed; overflow-y: scroll`), so wheel over the backdrop's right padding
// (never covered by the dialog) and expect `body` and the window to stay put. The specs
// seed enough items that the page is taller than the screen, otherwise this proves nothing.
const expectPageLocked = async (page: Page, where: string) => {
  const viewport = page.viewportSize();
  await page.mouse.move((viewport?.width ?? 300) - 2, (viewport?.height ?? 600) / 2);
  await page.mouse.wheel(0, 400);
  await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  const scroll = await page.evaluate(() => ({
    body: document.body.scrollTop,
    bodyScrollable: document.body.scrollHeight > document.body.clientHeight,
    window: window.scrollY,
  }));
  expect.soft(scroll.bodyScrollable, `${where}: test data makes the page taller than the screen`).toBe(true);
  expect.soft(scroll.body + scroll.window, `${where}: page behind the dialog did not scroll (${JSON.stringify(scroll)})`).toBe(0);
};

const dialogPanel = (page: Page) => page.getByRole("dialog").locator("> *").first();

// ---------- shopping list: add item ----------

const historyNames = Array.from({ length: 40 }, (_, index) => `Zutat Nummer ${index + 1}`);

registerKeyboardTests(
  "add item dialog",
  // 40 earlier items -> the dialog suggests the 12 most recent (more than fit next to the keyboard).
  // Plus enough visible items that the page behind the dialog is taller than the screen,
  // so a missing scroll lock would show.
  (app) =>
    seedItems(app, [
      ...historyNames.map((name) => ({ name, deleted: true })),
      ...Array.from({ length: 45 }, (_, index) => ({ name: `Vorrat ${index + 1}` })),
    ]),
  async (app, kb, offsetTop, checks) => {
  const page = app.page;
  const where = `[${kb.viewport.key}, kb ${kb.height}, offsetTop ${offsetTop}]`;

  const focus = await clickAddAndReadFocus(page);
  const dialog = page.getByRole("dialog");
  const input = app.addItemInput;
  await expect(input).toBeVisible();
  await expect(dialog.locator(".item-card")).toHaveCount(12);
  await settle(page);
  const panelBefore = await rectOf(dialogPanel(page));

  if (checks.enabled("focus")) {
    expect.soft(focus, `${where}: focus is set synchronously within the tap`).toEqual({ tag: "INPUT", insideDialog: true });
  }

  await openKeyboard(page, { height: kb.height, offsetTop });
  await settle(page);
  const area = await visibleArea(page);

  if (checks.enabled("focus")) {
    await expectInsetVar(page, where, kb, offsetTop);
    await expect.soft(input, `${where}: input still focused with keyboard`).toBeFocused();
  }
  if (checks.enabled("input-visible")) {
    expect.soft(insideVisibleArea(await rectOf(input), area), `${where}: input inside visible area ${JSON.stringify(area)}`).toBe(true);
  }
  if (checks.enabled("panel-visible")) {
    const panel = await rectOf(dialogPanel(page));
    expect.soft(insideVisibleArea(panel, area), `${where}: dialog panel ${JSON.stringify(panel)} inside visible area ${JSON.stringify(area)}`).toBe(true);
  }
  if (checks.enabled("one-scroller")) {
    expect.soft(await scrollableAreas(dialog), `${where}: exactly one scroll area in the dialog`).toHaveLength(1);
    await expectPageLocked(page, where);
  }
  if (checks.enabled("last-suggestion")) {
    const last = await reach(dialog.locator(".item-card").last());
    expect.soft(last.clipped, `${where}: last suggestion not clipped by a scroll port`).toBe(false);
    expect.soft(insideVisibleArea(last.rect, last.area), `${where}: last suggestion ${JSON.stringify(last.rect)} inside visible area ${JSON.stringify(last.area)}`).toBe(true);
    // And the first one is still reachable again.
    const first = await reach(dialog.locator(".item-card").first());
    expect.soft(first.clipped, `${where}: first suggestion not clipped`).toBe(false);
  }

  await closeKeyboard(page);
  await settle(page);
  if (checks.enabled("restore")) {
    expect.soft(await keyboardInsetVar(page), `${where}: --keyboard-inset after closing`).toBe("0px");
    const panelAfter = await rectOf(dialogPanel(page));
    expect.soft(panelAfter, `${where}: dialog is back at its size and position without keyboard`).not.toBeNull();
    if (panelBefore && panelAfter) {
      expect.soft(panelAfter.top, `${where}: dialog top after closing keyboard`).toBeCloseTo(panelBefore.top, 0);
      expect.soft(panelAfter.bottom, `${where}: dialog bottom after closing keyboard`).toBeCloseTo(panelBefore.bottom, 0);
    }
  }

  // Close the dialog (tap on the backdrop) so the next variant starts clean.
  await dialog.click({ position: { x: 4, y: 4 } });
  await expect(dialog).toHaveCount(0);
  },
);

// ---------- todo list: add and edit ----------

registerKeyboardTests(
  "todo dialogs",
  async (app) => {
    await app.createList("Chores", { listType: "todo" });
    await seedItems(app, [
      ...Array.from({ length: 30 }, (_, index) => ({ name: `Aufgabe ${index + 1}` })),
      {
        name: "Plan the weekly family meeting",
        dueDate: berlinMidnight(1),
        assignedTo: "Daniel",
        recurrence: weeklyRecurrence,
        description: "Agenda, snacks and who brings the projector",
        points: 3,
      },
    ]);
  },
  async (app, kb, offsetTop, checks) => {
  const page = app.page;
  const where = `[${kb.viewport.key}, kb ${kb.height}, offsetTop ${offsetTop}]`;
  const dialog = page.getByRole("dialog");

  const checkForm = async (name: string, submit: string) => {
    await openKeyboard(page, { height: kb.height, offsetTop });
    await settle(page);
    const area = await visibleArea(page);
    const title = dialog.getByLabel("Title");

    if (checks.enabled("focus")) {
      await expectInsetVar(page, `${where} ${name}`, kb, offsetTop);
      await expect.soft(title, `${where} ${name}: title input focused`).toBeFocused();
    }
    if (checks.enabled("title-visible")) {
      expect.soft(insideVisibleArea(await rectOf(title), area), `${where} ${name}: title input inside visible area ${JSON.stringify(area)}`).toBe(true);
    }
    if (checks.enabled("one-scroller")) {
      expect.soft((await scrollableAreas(dialog)).length, `${where} ${name}: at most one scroll area`).toBeLessThanOrEqual(1);
      await expectPageLocked(page, `${where} ${name}`);
    }
    if (checks.enabled("fields-reachable")) {
      // One round trip: scroll every visible control into view in turn and record where it ends up.
      const reached = await dialog.evaluate((root) => {
        const vv = window.visualViewport!;
        const area = { top: vv.offsetTop, bottom: vv.offsetTop + vv.height, height: vv.height };
        return Array.from(root.querySelectorAll<HTMLElement>("input, textarea, select, button"))
          .filter((el) => {
            const box = el.getBoundingClientRect();
            return box.width >= 8 && box.height >= 8 && getComputedStyle(el).visibility !== "hidden";
          })
          .map((el) => {
            el.scrollIntoView({ block: "nearest", inline: "nearest" });
            const rect = el.getBoundingClientRect();
            let clipped = false;
            for (let node = el.parentElement; node && node !== document.documentElement; node = node.parentElement) {
              const style = getComputedStyle(node);
              if (style.overflowX !== "visible" || style.overflowY !== "visible") {
                const port = node.getBoundingClientRect();
                clipped ||= rect.top < port.top - 1 || rect.bottom > port.bottom + 1;
              }
            }
            return {
              id: el.id || el.getAttribute("aria-label") || el.textContent?.trim() || el.tagName.toLowerCase(),
              top: rect.top,
              bottom: rect.bottom,
              clipped,
              area,
            };
          });
      });
      expect(reached.length, `${where} ${name}: form controls found`).toBeGreaterThanOrEqual(6);
      for (const control of reached) {
        // The title is covered by the "title-visible" group.
        if (control.id === "todo-title") {
          continue;
        }
        const label = `${where} ${name}: "${control.id}"`;
        expect.soft(control.clipped, `${label} not clipped by a scroll port`).toBe(false);
        expect.soft(insideVisibleArea(control, control.area), `${label} [${control.top}, ${control.bottom}] inside visible area ${JSON.stringify(control.area)}`).toBe(true);
      }
      const submitButton = dialog.getByRole("button", { name: submit, exact: true });
      const reachedSubmit = await reach(submitButton);
      expect.soft(insideVisibleArea(reachedSubmit.rect, reachedSubmit.area), `${where} ${name}: "${submit}" button reachable`).toBe(true);
    }
    await closeKeyboard(page);
    await settle(page);
  };

  // Add: focus must happen inside the tap (see clickAddAndReadFocus).
  const focus = await clickAddAndReadFocus(page);
  await expect(dialog.getByRole("heading", { name: "Add todo" })).toBeVisible();
  if (checks.enabled("focus")) {
    expect.soft(focus, `${where}: add todo: focus is set synchronously within the tap`).toEqual({ tag: "INPUT", insideDialog: true });
  }
  await checkForm("add todo", "Add");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toHaveCount(0);

  // Edit (due date + recurrence set, so the recurrence controls are expanded).
  await app.openTodo("Plan the weekly family meeting");
  await expect(dialog.getByLabel("Title")).toHaveValue("Plan the weekly family meeting");
  await settle(page);
  await checkForm("edit todo (recurrence expanded)", "Save");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toHaveCount(0);
  },
);
