import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./support/layoutFixtures";
import type { GoListApp } from "./support/goListApp";
import { berlinMidnight, seedItems, viewportCases, waitForAnimationsToFinish, weeklyRecurrence } from "./support/layout";
import { scrollableAreas } from "./support/simulatedKeyboard";

// Without a keyboard every dialog (bottom sheet) must lie completely inside the viewport (issue #405: todo and
// stats dialogs used to start 3-4px above the screen on small phones), must not widen the page, must have at most one
// scroll area and its last control must be reachable. Design-agnostic: roles, bounding boxes, computed overflow.

type Opened = { dialog: Locator; submit?: string };

const longName = "Rindfleischsuppeneinlage und Schokoladenpuddingpulver";
// One unbreakable word at the 60 character limit of a connector name.
const longConnectorName = "Wochenend-Einkaufsassistent-mit-einem-wirklich-langen-Namen-x";

const openSettings = async (app: GoListApp) => {
  await app.openDrawer();
  await app.drawer.getByRole("button", { name: "Settings" }).click();
  await expect(app.page.getByRole("dialog").getByRole("heading", { name: "Settings" })).toBeVisible();
};

const openAiConnectors = async (app: GoListApp) => {
  await openSettings(app);
  await app.page.getByRole("dialog").getByRole("button", { name: "Connect an AI assistant" }).click();
  await expect(app.page.getByRole("dialog").getByRole("heading", { name: "AI assistants" })).toBeVisible();
};

const openLegal = async (app: GoListApp, label: string) => {
  await app.openDrawer();
  await app.drawer.getByRole("button", { name: label }).click();
  await expect(app.page.getByRole("dialog")).toBeVisible();
};

const expectSheetInsideViewport = async (page: Page, where: string, dialog: Locator, viewport: { width: number; height: number }) => {
  const panel = await dialog.locator("> *").first().boundingBox();
  expect.soft(panel, `${where}: dialog panel rendered`).not.toBeNull();
  if (!panel) {
    return;
  }
  expect.soft(panel.y, `${where}: panel top ${panel.y} on screen`).toBeGreaterThanOrEqual(-0.5);
  expect.soft(panel.y + panel.height, `${where}: panel bottom ${panel.y + panel.height} on screen`).toBeLessThanOrEqual(viewport.height + 0.5);
  expect.soft(panel.x, `${where}: panel left`).toBeGreaterThanOrEqual(-0.5);
  expect.soft(panel.x + panel.width, `${where}: panel right`).toBeLessThanOrEqual(viewport.width + 0.5);
  expect.soft((await scrollableAreas(dialog)).length, `${where}: at most one scroll area`).toBeLessThanOrEqual(1);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect.soft(overflow, `${where}: no horizontal page overflow`).toBeLessThanOrEqual(0);
  // The last control can be scrolled completely into the sheet.
  const reachable = await dialog.evaluate((root) => {
    const controls = Array.from(root.querySelectorAll<HTMLElement>("input, textarea, select, button")).filter((el) => {
      const box = el.getBoundingClientRect();
      return box.width >= 8 && box.height >= 8;
    });
    const last = controls[controls.length - 1];
    if (!last) {
      return true;
    }
    last.scrollIntoView({ block: "nearest" });
    const rect = last.getBoundingClientRect();
    return rect.top >= -0.5 && rect.bottom <= window.innerHeight + 0.5;
  });
  expect.soft(reachable, `${where}: last control reachable inside the viewport`).toBe(true);
};

// Tap the backdrop strip above the sheet (centred, away from the drawer's edge-swipe zone).
// Stacked sheets (AI assistants over the settings) close one by one: tap again until none is left.
const close = async (page: Page, dialog: Locator) => {
  for (let taps = 0; taps < 3 && (await dialog.count()) > 0; taps += 1) {
    await page.mouse.click((page.viewportSize()?.width ?? 320) / 2, 4);
    await page.waitForTimeout(300);
  }
  await expect(dialog).toHaveCount(0);
};

const shoppingDialogs: Array<[string, (app: GoListApp) => Promise<Opened>]> = [
  ["add item", async (app) => {
    await app.openAddDialog();
    return { dialog: app.page.getByRole("dialog") };
  }],
  ["edit item", async (app) => {
    await app.longPress("Äpfel");
    const dialog = app.page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: "Edit item" })).toBeVisible();
    return { dialog };
  }],
  ["list stats", async (app) => {
    await app.page.getByRole("button", { name: "Open list statistics" }).click();
    const dialog = app.page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: "List stats" })).toBeVisible();
    return { dialog };
  }],
  ["create list", async (app) => {
    await app.openDrawer();
    await app.drawer.getByRole("button", { name: "Create new list" }).click();
    const dialog = app.page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: "Create new list" })).toBeVisible();
    return { dialog };
  }],
  ["join list", async (app) => {
    await app.openDrawer();
    await app.drawer.getByRole("button", { name: "Join list" }).click();
    const dialog = app.page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: "Join shared list" })).toBeVisible();
    return { dialog };
  }],
  ["settings", async (app) => {
    await openSettings(app);
    return { dialog: app.page.getByRole("dialog") };
  }],
  ["AI assistants (list)", async (app) => {
    await openAiConnectors(app);
    return { dialog: app.page.getByRole("dialog") };
  }],
  ["AI assistants (form, picked lists)", async (app) => {
    await openAiConnectors(app);
    const dialog = app.page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Add", exact: true }).click();
    await dialog.getByRole("radio", { name: "Only these lists:" }).check();
    await expect(dialog.getByRole("checkbox", { name: "Shopping list" })).toBeVisible();
    return { dialog };
  }],
  ["AI assistants (connector URL)", async (app) => {
    await openAiConnectors(app);
    const dialog = app.page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Add", exact: true }).click();
    await dialog.getByRole("textbox", { name: "Name", exact: true }).fill(longConnectorName);
    await dialog.getByRole("button", { name: "Create URL" }).click();
    await expect(dialog.getByLabel("Connector URL")).toBeVisible();
    return { dialog };
  }],
  ["imprint", async (app) => {
    await openLegal(app, "Imprint");
    return { dialog: app.page.getByRole("dialog") };
  }],
  ["privacy policy", async (app) => {
    await openLegal(app, "Privacy policy");
    return { dialog: app.page.getByRole("dialog") };
  }],
];

const todoDialogs: Array<[string, (app: GoListApp) => Promise<Opened>]> = [
  ["add todo", async (app) => {
    await app.page.getByRole("button", { name: "Add item" }).click();
    const dialog = app.page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: "Add todo" })).toBeVisible();
    return { dialog };
  }],
  ["edit todo (recurrence expanded)", async (app) => {
    await app.openTodo(longName);
    const dialog = app.page.getByRole("dialog");
    await expect(dialog.getByLabel("Title")).toHaveValue(longName);
    return { dialog };
  }],
  ["todo stats", async (app) => {
    await app.page.getByRole("button", { name: "Open list statistics" }).click();
    const dialog = app.page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: "List statistics" })).toBeVisible();
    return { dialog };
  }],
];

const runAll = async (
  app: GoListApp,
  dialogs: Array<[string, (app: GoListApp) => Promise<Opened>]>,
) => {
  for (const viewport of viewportCases) {
    await app.page.setViewportSize({ width: viewport.width, height: viewport.height });
    await waitForAnimationsToFinish(app.page);
    for (const [name, open] of dialogs) {
      const { dialog } = await open(app);
      await waitForAnimationsToFinish(app.page);
      await expectSheetInsideViewport(app.page, `[${viewport.key}] ${name}`, dialog, viewport);
      await close(app.page, dialog);
    }
  }
};

test.describe("dialogs stay inside the viewport", () => {
  test("shopping list dialogs", async ({ app }) => {
    // Eleven dialogs at nine viewports, several of them reached through the settings.
    test.setTimeout(300_000);
    await seedItems(app, [
      ...Array.from({ length: 14 }, (_, index) => ({ name: `Zutat Nummer ${index + 1}`, deleted: true })),
      { name: "Äpfel", quantityOrUnit: "1 kg" },
      { name: "Milch" },
    ]);
    await runAll(app, shoppingDialogs);
  });

  test("todo list dialogs", async ({ app }) => {
    test.slow();
    await app.createList("Chores", { listType: "todo" });
    await seedItems(app, [
      {
        name: longName,
        dueDate: berlinMidnight(1),
        assignedTo: "Alexandra-Maria",
        recurrence: weeklyRecurrence,
        description: "Agenda, snacks and who brings the projector",
        points: 3,
      },
      { name: "Müll", dueDate: berlinMidnight(-2), assignedTo: "Daniel", points: 2 },
    ]);
    await runAll(app, todoDialogs);
  });
});
