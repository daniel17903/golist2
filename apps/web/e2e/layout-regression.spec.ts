import type { Page } from "@playwright/test";
import { expect, test } from "./support/layoutFixtures";
import type { GoListApp } from "./support/goListApp";
import {
  berlinMidnight,
  documentOverflow,
  intersectionArea,
  isInside,
  measureRoots,
  measureTiles,
  seedItems,
  viewportCases,
  waitForAnimationsToFinish,
  weeklyRecurrence,
  type PartMeasure,
  type SeedItem,
  type ViewportCase,
} from "./support/layout";
import { baselineFor, recordBaseline, updatingBaseline, type BaselineEntry } from "./support/textBaseline";

// Design-agnostic layout regression tests. They run against the CURRENT design
// and must stay valid through the whole redesign, so they only look at
// roles/texts, computed font sizes and bounding boxes (no pixels, colours or
// class names other than `.item-card`, `.item-name`, `.item-quantity`,
// `.item-icon` and the todo row hooks the page object already uses).
//
// Rules covered (see docs/design/brise/baseline-text-keyboard.md for the
// measured current values):
//   - no horizontal page overflow, tiles stay inside the viewport
//   - item name 15px / up to 2 lines, quantity 13px / exactly 1 line,
//     icon 56px (viewport <= 420px) or 64px
//   - name, quantity and icon never overlap and stay inside their tile;
//     tiles never overlap each other
//   - "at least the text that is visible today stays visible": painted
//     characters per name, quantity and viewport must not drop below
//     the recorded baseline (fixtures/text-visibility-baseline.json)
//
// Text metrics use a bundled Inter subset (see support/layout.ts), so values
// are the same on every machine. The UI language is English; item names are
// plain data in de/en/es.

// Viewports that currently violate a rule. They get their own test marked
// `test.fail()` so the other viewports stay strict; when the redesign fixes the
// issue the test starts "unexpectedly passing" and the marker must go.
type KnownIssue = { issue: number; reason: string };
type KnownIssues = Partial<Record<string, KnownIssue>>;

const knownOverflow: KnownIssues = {
  "320x568": { issue: 400, reason: "the 3-column item grid needs 352px, the third column is cut off" },
};
const knownTiles: KnownIssues = {
  "320x568": { issue: 401, reason: "110px tiles squeeze the name box (icon + 2-line name + quantity do not fit)" },
  "360x780": { issue: 401, reason: "110px tiles squeeze the name box (icon + 2-line name + quantity do not fit)" },
};
const knownSuggestions: KnownIssues = {};
const knownTodo: KnownIssues = {};

const setViewport = async (page: Page, viewport: ViewportCase) => {
  await page.setViewportSize({ width: viewport.width, height: viewport.height });
  await waitForAnimationsToFinish(page);
};

// "regular": strict checks; a concern with a known issue is skipped for the viewports in `known`.
// "known": runs only that concern, in a `test.fail()` test for one such viewport.
type Phase = "regular" | "known";

// Registers one test that walks all viewports (strict, minus the known concern) plus one
// `test.fail()` test per viewport with a known issue that checks just that concern. The
// looping tests are long, hence `test.slow()`.
const viewportTests = (
  title: string,
  known: KnownIssues,
  prepare: (app: GoListApp) => Promise<void>,
  check: (app: GoListApp, viewport: ViewportCase, phase: Phase) => Promise<void>,
) => {
  test(`${title} (all viewports)`, async ({ app }) => {
    test.slow();
    await prepare(app);
    for (const viewport of viewportCases) {
      await setViewport(app.page, viewport);
      await check(app, viewport, "regular");
    }
  });
  for (const viewport of viewportCases) {
    const issue = known[viewport.key];
    if (!issue) {
      continue;
    }
    test(`${title} @ ${viewport.key} [known issue #${issue.issue}]`, async ({ app }) => {
      // pre-existing, behoben im Redesign, Issue #${issue.issue}: ${issue.reason}
      test.fail(true, `pre-existing, fixed by the redesign, issue #${issue.issue}: ${issue.reason}`);
      await prepare(app);
      await setViewport(app.page, viewport);
      await check(app, viewport, "known");
    });
  }
};

// ---------- test data ----------

type Case = { name: string; quantity?: string };

// Short, medium and long names (compounds!) in de / en / es.
const nameCases: Case[] = [
  // de
  { name: "Milch" },
  { name: "Mayonnaise" },
  { name: "Kartoffelpüree" },
  { name: "Toilettenpapier" },
  { name: "Frühstücksflocken" },
  { name: "Desinfektionsmittel" },
  { name: "Spülmaschinentabs" },
  { name: "Rindfleischsuppeneinlage" },
  { name: "Schokoladenpuddingpulver" },
  // en
  { name: "Butter" },
  { name: "Strawberries" },
  { name: "Toothpaste" },
  { name: "Washing-up liquid" },
  // es
  { name: "Pan" },
  { name: "Desodorante" },
  { name: "Espinacas congeladas" },
  { name: "Mantequilla de cacahuete" },
];

// Quantities on a short name, and the worst combinations (long name + quantity).
const quantityCases: Case[] = [
  { name: "Reis", quantity: "2 Packungen" },
  { name: "Reis", quantity: "500 g" },
  { name: "Reis", quantity: "3 große Flaschen" },
  { name: "Reis", quantity: "1,5 kg festkochend" },
  { name: "Schokoladenpuddingpulver", quantity: "2 Packungen" },
  { name: "Desinfektionsmittel", quantity: "3 große Flaschen" },
  { name: "Rindfleischsuppeneinlage", quantity: "500 g" },
  { name: "Washing-up liquid", quantity: "500 g" },
  { name: "Mantequilla de cacahuete", quantity: "1,5 kg festkochend" },
];

const shoppingCases = [...nameCases, ...quantityCases];
const caseKey = ({ name, quantity }: Case) => `${name}|${quantity ?? ""}`;

const prepareShopping = (app: GoListApp) =>
  seedItems(app, shoppingCases.map(({ name, quantity }) => ({ name, quantityOrUnit: quantity })));

const expectedIconSize = (viewport: ViewportCase) => (viewport.width <= 420 ? 56 : 64);

// Compares painted text with the recorded baseline (or records it).
const checkBaseline = (
  section: string,
  viewport: ViewportCase,
  measured: Record<string, BaselineEntry>,
) => {
  if (updatingBaseline) {
    recordBaseline(section, viewport.key, measured);
    return;
  }
  const baseline = baselineFor(section, viewport.key);
  expect(baseline, `no ${section} baseline for ${viewport.key}; run UPDATE_TEXT_BASELINE=1`).toBeDefined();
  for (const key of Object.keys(baseline ?? {})) {
    expect.soft(measured[key], `[${viewport.key}] "${key}" from the baseline is no longer rendered`).toBeDefined();
  }
  for (const [key, entry] of Object.entries(measured)) {
    const base = baseline?.[key];
    expect.soft(base, `[${viewport.key}] no baseline for "${key}"`).toBeDefined();
    if (!base) {
      continue;
    }
    const where = `[${viewport.key}] "${key}"`;
    // Only characters are compared: fewer lines can simply mean the text now fits on one.
    expect.soft(entry.chars, `${where}: painted name characters (baseline ${base.chars})`).toBeGreaterThanOrEqual(base.chars);
    if (base.quantityChars !== undefined) {
      expect
        .soft(entry.quantityChars ?? 0, `${where}: painted quantity characters (baseline ${base.quantityChars})`)
        .toBeGreaterThanOrEqual(base.quantityChars);
    }
  }
};

const toEntry = (name: PartMeasure, quantity: PartMeasure | null | undefined): BaselineEntry => ({
  chars: name.visibleChars,
  lines: name.visibleLines,
  ...(quantity ? { quantityChars: quantity.visibleChars } : {}),
});

// Typography + geometry rules shared by the grid tiles and the suggestion tiles.
// `minIcon` replaces the exact 56/64px rule for tiles whose icon size differs on purpose.
// `squeeze` selects the "name box is tall enough for its lines" rule (issue #401): "only" runs just
// that rule, "skip" runs everything else.
const expectTileRules = async (
  page: Page,
  viewport: ViewportCase,
  rootSelector: string,
  label: string,
  { minIcon, squeeze = "include" }: { minIcon?: number; squeeze?: "include" | "only" | "skip" } = {},
) => {
  const tiles = await measureTiles(page, rootSelector);
  expect(tiles.length, `[${viewport.key}] ${label}: tiles rendered`).toBeGreaterThan(0);
  const icon = expectedIconSize(viewport);

  for (const tile of tiles) {
    const { name, quantity, icon: img } = tile.parts;
    const where = `[${viewport.key}] ${label} "${name?.text}${quantity ? ` / ${quantity.text}` : ""}"`;
    expect(name, `${where}: has a name`).toBeTruthy();
    expect(img, `${where}: has an icon (.item-icon img)`).toBeTruthy();
    if (!name || !img) {
      continue;
    }
    expect(name.totalChars, `${where}: name text is measurable`).toBe(name.text.replace(/\s/g, "").length);

    // The name box must be tall enough for the lines it shows (not squeezed by siblings).
    if (squeeze !== "skip") {
      expect
        .soft(name.boxLines, `${where}: name box height in lines`)
        .toBeGreaterThanOrEqual(Math.min(name.totalLines, 2) - 0.1);
    }
    // A quantity squeezed to a fraction of its line is the same symptom (#401) as a squeezed name.
    if (quantity && squeeze !== "skip") {
      expect.soft(quantity.boxLines, `${where}: quantity box height in lines`).toBeGreaterThanOrEqual(0.9);
    }
    if (squeeze === "only") {
      continue;
    }

    expect.soft(name.fontSize, `${where}: name font size`).toBe("15px");
    // A name that fits into two lines is never cut; a longer one shows two lines.
    expect.soft(name.visibleLines, `${where}: name lines painted (needs ${name.totalLines})`).toBe(Math.min(name.totalLines, 2));
    if (name.totalLines <= 2) {
      expect.soft(name.visibleChars, `${where}: name characters painted`).toBe(name.totalChars);
    }
    if (quantity) {
      expect.soft(quantity.fontSize, `${where}: quantity font size`).toBe("13px");
      expect.soft(quantity.totalLines, `${where}: quantity is one line`).toBe(1);
      expect.soft(quantity.visibleLines, `${where}: quantity painted lines`).toBe(1);
      expect.soft(quantity.boxLines, `${where}: quantity box height in lines`).toBeLessThanOrEqual(1.1);
      expect.soft(quantity.visibleChars, `${where}: quantity not clipped`).toBeGreaterThan(0);
    }

    if (minIcon === undefined) {
      expect.soft(img.rect.width, `${where}: icon width`).toBeCloseTo(icon, 0);
      expect.soft(img.rect.height, `${where}: icon height`).toBeCloseTo(icon, 0);
    } else {
      expect.soft(img.rect.width, `${where}: icon width (at least ${minIcon})`).toBeGreaterThanOrEqual(minIcon - 0.5);
      expect.soft(img.rect.height, `${where}: icon height (at least ${minIcon})`).toBeGreaterThanOrEqual(minIcon - 0.5);
    }

    const parts = [
      ["name", name],
      ["quantity", quantity],
      ["icon", img],
    ] as const;
    for (const [partName, part] of parts) {
      if (part) {
        expect.soft(isInside(part.rect, tile.rect), `${where}: ${partName} lies inside its tile`).toBe(true);
      }
    }
    for (let a = 0; a < parts.length; a += 1) {
      for (let b = a + 1; b < parts.length; b += 1) {
        const first = parts[a][1];
        const second = parts[b][1];
        if (first && second) {
          expect
            .soft(intersectionArea(first.rect, second.rect), `${where}: ${parts[a][0]} and ${parts[b][0]} do not overlap`)
            .toBeLessThanOrEqual(1);
        }
      }
    }
  }

  // Tiles never overlap each other.
  for (let a = 0; a < tiles.length; a += 1) {
    for (let b = a + 1; b < tiles.length; b += 1) {
      const overlap = intersectionArea(tiles[a].rect, tiles[b].rect);
      if (overlap > 1) {
        expect.soft(overlap, `[${viewport.key}] ${label}: tiles ${a} and ${b} overlap`).toBeLessThanOrEqual(1);
      }
    }
  }
  return tiles;
};

// ---------- shopping list ----------

test.describe("shopping list layout", () => {
  viewportTests("no horizontal overflow", knownOverflow, prepareShopping, async (app, viewport, phase) => {
    // The whole check is the known issue (#400) at the viewports that have one.
    if ((phase === "regular") === Boolean(knownOverflow[viewport.key])) {
      return;
    }
    const overflow = await documentOverflow(app.page);
    const where = `[${viewport.key}]`;
    expect.soft(overflow.htmlScrollWidth, `${where} document scroll width`).toBeLessThanOrEqual(overflow.htmlClientWidth);
    expect.soft(overflow.bodyScrollWidth, `${where} body scroll width`).toBeLessThanOrEqual(overflow.innerWidth);
    const tiles = await measureTiles(app.page, "main .item-card");
    const rightmost = Math.max(...tiles.map((tile) => tile.rect.right));
    const leftmost = Math.min(...tiles.map((tile) => tile.rect.left));
    expect.soft(rightmost, `${where} rightmost tile edge`).toBeLessThanOrEqual(overflow.innerWidth + 0.5);
    expect.soft(leftmost, `${where} leftmost tile edge`).toBeGreaterThanOrEqual(-0.5);
  });

  viewportTests("tile typography and geometry", knownTiles, prepareShopping, async (app, viewport, phase) => {
    let squeeze: "include" | "only" | "skip" = knownTiles[viewport.key] ? "skip" : "include";
    if (phase === "known") {
      squeeze = "only";
    }
    await expectTileRules(app.page, viewport, "main .item-card", "tile", { squeeze });
  });

  viewportTests("tiles show at least the text shown today", {}, prepareShopping, async (app, viewport) => {
    const tiles = await measureTiles(app.page, "main .item-card");
    expect(tiles).toHaveLength(shoppingCases.length);
    const measured: Record<string, BaselineEntry> = {};
    for (const tile of tiles) {
      const { name, quantity } = tile.parts;
      if (name) {
        measured[`${name.text}|${quantity?.text ?? ""}`] = toEntry(name, quantity);
      }
    }
    expect(Object.keys(measured).sort()).toEqual(shoppingCases.map(caseKey).sort());
    checkBaseline("tiles", viewport, measured);
  });
});

// ---------- suggestions in the add dialog ----------

test.describe("add dialog suggestion tiles", () => {
  // The dialog lists at most 12 suggestions: the longest names, as past items.
  const suggestionNames = [
    "Rindfleischsuppeneinlage",
    "Schokoladenpuddingpulver",
    "Desinfektionsmittel",
    "Spülmaschinentabs",
    "Frühstücksflocken",
    "Strawberries",
    "Washing-up liquid",
    "Mantequilla de cacahuete",
    "Espinacas congeladas",
    "Kartoffelpüree",
    "Toilettenpapier",
    "Mayonnaise",
  ];
  // Typing "name amount unit" shows a preview tile with a parsed quantity (the
  // parser only knows the units of the UI language, English here).
  const typedCases = ["Tea 2 packs", "Tea 500 g", "Tea 3 bottles", "Tea 1.5 kg", "Potatoes 1.5 kg waxy"];

  const prepareSuggestions = async (app: GoListApp) => {
    const history: SeedItem[] = suggestionNames.map((name) => ({ name, deleted: true }));
    await seedItems(app, history);
    await app.page.getByRole("button", { name: "Add item" }).click();
    await expect(app.page.getByRole("textbox", { name: "Item name" })).toBeVisible();
    await expect(app.page.getByRole("dialog").locator(".item-card")).toHaveCount(suggestionNames.length);
  };

  const dialogTiles = "[role=dialog] .item-card:has(.item-name)";

  viewportTests("suggestion tile typography and geometry", knownSuggestions, prepareSuggestions, async (app, viewport) => {
    // Suggestion icons are clamp(42px, 16vw, 60px) today (not the 56/64px of the list tiles). Coordinator
    // decision 4 for the redesign: suggestion icons must not get smaller than today, so this lower bound
    // is deliberate (the Brise spec, #407 section 9 point 9, is corrected accordingly).
    const minIcon = Math.min(60, Math.max(42, viewport.width * 0.16));
    const tiles = await expectTileRules(app.page, viewport, dialogTiles, "suggestion", { minIcon });
    expect(tiles).toHaveLength(suggestionNames.length);
  });

  viewportTests("suggestion tiles show at least the text shown today", {}, prepareSuggestions, async (app, viewport) => {
    const input = app.page.getByRole("textbox", { name: "Item name" });
    const measured: Record<string, BaselineEntry> = {};
    const measureDialog = async (prefix: string) => {
      await waitForAnimationsToFinish(app.page);
      for (const tile of await measureTiles(app.page, dialogTiles)) {
        const { name, quantity } = tile.parts;
        if (name) {
          measured[`${prefix}|${name.text}|${quantity?.text ?? ""}`] = toEntry(name, quantity);
        }
      }
    };

    await input.fill("");
    await measureDialog("suggested");
    for (const typed of typedCases) {
      await input.fill(typed);
      await expect(app.page.getByRole("dialog").locator(".item-card .item-name").first()).toBeVisible();
      await measureDialog(`typed ${typed}`);
    }
    await input.fill("");
    expect(Object.keys(measured).filter((key) => key.startsWith("suggested|"))).toHaveLength(suggestionNames.length);
    checkBaseline("suggestions", viewport, measured);
  });
});

// ---------- todo list ----------

test.describe("todo list layout", () => {
  type TodoCase = { title: string; dueOffset?: number; assignedTo?: string; recurring?: boolean };

  // Long titles in de / en / es next to short ones, with and without meta.
  const todoCases: TodoCase[] = [
    { title: "Müll", dueOffset: -2 },
    { title: "Kinderzimmer aufräumen, Spielzeug sortieren und danach gründlich Staubsaugen", dueOffset: 0, assignedTo: "Alexandra-Maria", recurring: true },
    { title: "Schedule the dentist appointment for the whole family for next quarter", dueOffset: 1, assignedTo: "Daniel" },
    { title: "Llamar al fontanero para reparar el grifo de la cocina antes del viernes", dueOffset: 10, assignedTo: "Sofía", recurring: true },
    { title: "Rindfleischsuppeneinlage und Schokoladenpuddingpulver besorgen" },
    { title: "Water the plants", assignedTo: "Jo" },
    { title: "Comprar desinfectante", dueOffset: 0, recurring: true },
  ];

  const prepareTodos = async (app: GoListApp) => {
    await app.createList("Chores", { listType: "todo" });
    await seedItems(
      app,
      todoCases.map((entry) => ({
        name: entry.title,
        ...(entry.dueOffset !== undefined ? { dueDate: berlinMidnight(entry.dueOffset) } : {}),
        ...(entry.assignedTo ? { assignedTo: entry.assignedTo } : {}),
        ...(entry.recurring ? { recurrence: weeklyRecurrence } : {}),
      })),
    );
    await expect(app.todoRows).toHaveCount(todoCases.length);
  };

  const rowParts = {
    checkbox: ".todo-item__checkbox",
    title: ".todo-item__title",
    due: ".todo-item__due-date",
    assigned: ".todo-item__assigned-to",
    recurrence: ".todo-item__recurrence",
  } as const;

  viewportTests("todo rows: no overflow, no overlap, title and meta visible", knownTodo, prepareTodos, async (app, viewport) => {
    const where = `[${viewport.key}]`;
    const overflow = await documentOverflow(app.page);
    expect.soft(overflow.htmlScrollWidth, `${where} document scroll width`).toBeLessThanOrEqual(overflow.htmlClientWidth);
    expect.soft(overflow.bodyScrollWidth, `${where} body scroll width`).toBeLessThanOrEqual(overflow.innerWidth);

    const rows = await measureRoots(app.page, "main.todo-list .todo-item", rowParts);
    expect(rows).toHaveLength(todoCases.length);
    const rowOverflow = await app.page.evaluate(() =>
      Array.from(document.querySelectorAll("main.todo-list .todo-item")).map((el) => el.scrollWidth - el.clientWidth),
    );
    const measured: Record<string, BaselineEntry> = {};

    rows.forEach((row, index) => {
      const { title } = row.parts;
      expect(title, `${where} row ${index} has a title`).not.toBeNull();
      if (!title) {
        return;
      }
      const rowWhere = `${where} "${title.text}"`;
      expect.soft(row.rect.right, `${rowWhere}: row right edge`).toBeLessThanOrEqual(overflow.innerWidth + 0.5);
      expect.soft(row.rect.left, `${rowWhere}: row left edge`).toBeGreaterThanOrEqual(-0.5);
      expect.soft(rowOverflow[index], `${rowWhere}: row content overflows its box`).toBeLessThanOrEqual(1);
      expect.soft(title.visibleChars, `${rowWhere}: title painted`).toBeGreaterThan(0);

      const parts = Object.entries(row.parts).flatMap(([key, part]) => (part ? [[key, part] as const] : []));
      for (const [key, part] of parts) {
        expect.soft(isInside(part.rect, row.rect), `${rowWhere}: ${key} lies inside its row`).toBe(true);
        if ((key === "due" || key === "assigned" || key === "recurrence") && part.totalChars > 0) {
          expect.soft(part.visibleChars, `${rowWhere}: ${key} fully visible`).toBe(part.totalChars);
        }
      }
      for (let a = 0; a < parts.length; a += 1) {
        for (let b = a + 1; b < parts.length; b += 1) {
          expect
            .soft(intersectionArea(parts[a][1].rect, parts[b][1].rect), `${rowWhere}: ${parts[a][0]} and ${parts[b][0]} do not overlap`)
            .toBeLessThanOrEqual(1);
        }
      }
      measured[title.text] = { chars: title.visibleChars, lines: title.visibleLines };
    });

    for (let a = 0; a < rows.length; a += 1) {
      for (let b = a + 1; b < rows.length; b += 1) {
        expect.soft(intersectionArea(rows[a].rect, rows[b].rect), `${where} rows ${a} and ${b} overlap`).toBeLessThanOrEqual(1);
      }
    }

    checkBaseline("todoTitles", viewport, measured);
  });
});
