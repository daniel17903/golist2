import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import type { GoListApp } from "./support/goListApp";
import { seedItems } from "./support/layout";

// Lists drawer in Brise (overlay on phones/tablets), the permanent lists column
// from 1024px and the wide layouts (docs/design/brise/brise-reference.md §4, §5).
// Values come from computed styles and bounding boxes of the real DOM.

const rgb = (hex: string) => {
  const value = Number.parseInt(hex.slice(1), 16);
  return `rgb(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255})`;
};

const style = (locator: Locator, props: string[]) =>
  locator.evaluate(
    (element, names) => {
      const computed = getComputedStyle(element);
      return Object.fromEntries(names.map((name) => [name, computed.getPropertyValue(name)]));
    },
    props,
  );

const box = async (locator: Locator) => {
  const rect = await locator.boundingBox();
  if (!rect) {
    throw new Error("element has no bounding box");
  }
  return rect;
};

const drawerRow = (app: GoListApp, name: string) =>
  app.drawer.locator(".drawer__item", {
    has: app.page.locator(".drawer__item-label", { hasText: new RegExp(`^${name}$`) }),
  });

const menuButton = (page: Page) => page.getByRole("button", { name: "Open list menu" });

// Opens the drawer and waits for its slide-in transition to finish, so that positions measured
// with boundingBox() (one protocol call each) are not taken at different moments of the animation.
const openSettledDrawer = async (app: GoListApp) => {
  await app.openDrawer();
  await app.drawer.evaluate(async (element) => {
    await Promise.all(element.getAnimations().map((animation) => animation.finished.catch(() => undefined)));
  });
};

test.describe("lists drawer overlay (phone)", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("is a Brise sheet: 85% wide, rounded on the right, title with close circle", async ({ app }) => {
    await openSettledDrawer(app);
    await expect(app.page.locator(".drawer.drawer--open")).toBeVisible();
    const drawer = await box(app.drawer);
    expect(drawer.width).toBeCloseTo(390 * 0.85, 0);
    expect(await style(app.drawer, ["background-color", "border-top-left-radius", "border-top-right-radius"])).toMatchObject({
      "background-color": rgb("#284e6c"),
      "border-top-left-radius": "0px",
      "border-top-right-radius": "23px",
    });
    expect(await style(app.drawer.getByRole("heading", { name: "My lists" }), ["font-size", "font-weight"])).toMatchObject({
      "font-size": "21px",
      "font-weight": "700",
    });
    const close = app.drawer.getByRole("button", { name: "Close" });
    expect(await style(close, ["width", "height", "border-top-left-radius"])).toMatchObject({
      width: "32px",
      height: "32px",
    });
    // The backdrop darkens with --overlay and blurs the page.
    expect(await style(app.page.locator(".drawer-backdrop"), ["backdrop-filter"])).toMatchObject({ "backdrop-filter": "blur(3px)" });

    await close.click();
    await expect(app.page.locator(".drawer.drawer--open")).toHaveCount(0);
  });

  test("list entries are tile boxes with a type icon; the active one is --active with a coral edge", async ({ app }) => {
    await app.createList("Chores", { listType: "todo" });
    await openSettledDrawer(app);

    const active = drawerRow(app, "Chores");
    const other = drawerRow(app, "Shopping list");
    expect(await style(active, ["background-color", "box-shadow", "border-top-left-radius", "padding-left"])).toMatchObject({
      "background-color": rgb("#467191"),
      "border-top-left-radius": "15px",
      "padding-left": "13px",
    });
    expect((await style(active, ["box-shadow"]))["box-shadow"]).toContain(rgb("#ff8888"));
    expect((await style(active, ["box-shadow"]))["box-shadow"]).toContain("inset");
    expect(await style(other, ["background-color", "box-shadow"])).toMatchObject({
      "background-color": rgb("#3c6382"),
      "box-shadow": "none",
    });
    expect(await style(active.locator(".drawer__item-label"), ["font-weight"])).toMatchObject({ "font-weight": "700" });
    expect(await style(other.locator(".drawer__item-label"), ["font-weight"])).toMatchObject({ "font-weight": "400" });
    expect(await style(other.locator(".drawer__item-meta"), ["font-size"])).toMatchObject({ "font-size": "12px" });
    // Type icons are 20px line icons, each with its own drawing.
    // Computed style, not boundingBox: the open drawer is still sliding in and Chromium reports 20.0000019 mid-transition.
    expect(await style(active.locator(".drawer__item-icon svg"), ["width", "height"])).toMatchObject({ width: "20px", height: "20px" });
    const iconPath = (row: Locator) => row.locator(".drawer__item-icon path").getAttribute("d");
    expect(await iconPath(active)).not.toBe(await iconPath(other));
  });

  test("the delete confirmation turns the trash --danger and shows the hint in --danger", async ({ app }) => {
    await app.createList("Old list");
    await openSettledDrawer(app);
    const trash = app.drawer.getByRole("button", { name: "Delete: Old list" });
    expect((await style(trash, ["color"])).color).toBe(rgb("#ffffff"));
    await trash.click();

    const confirm = app.drawer.getByRole("button", { name: "Confirm delete: Old list" });
    expect((await style(confirm, ["color"])).color).toBe(rgb("#ffaaa6"));
    const hint = app.drawer.getByText('Tap again to delete "Old list".');
    await expect(hint).toBeVisible();
    expect((await style(hint, ["color"])).color).toBe(rgb("#ffaaa6"));
  });

  test("the armed trash stays legible on the active row and the hint is a status message", async ({ app }) => {
    await app.createList("Old list");
    await openSettledDrawer(app);
    await app.drawer.getByRole("button", { name: "Delete: Old list" }).click();
    const confirm = app.drawer.getByRole("button", { name: "Confirm delete: Old list" });
    // Old list is the active row (--active): the trash gets a --sheet chip (--danger on --active alone is 2.87:1).
    expect((await style(confirm, ["background-color"]))["background-color"]).toBe(rgb("#284e6c"));
    await expect(app.drawer.getByRole("status")).toHaveText('Tap again to delete "Old list".');
    // Other rows keep the plain look: pick "Shopping list" (active now), then arm "Old list".
    await drawerRow(app, "Shopping list").locator(".drawer__item-button").click();
    await openSettledDrawer(app);
    await app.drawer.getByRole("button", { name: "Delete: Old list" }).click();
    const plain = app.drawer.getByRole("button", { name: "Confirm delete: Old list" });
    expect((await style(plain, ["background-color"]))["background-color"]).toBe("rgba(0, 0, 0, 0)");
  });

  test("a delete confirmation does not survive closing the drawer", async ({ app }) => {
    await app.createList("Old list");
    await openSettledDrawer(app);
    await app.drawer.getByRole("button", { name: "Delete: Shopping list" }).click();
    await expect(app.drawer.getByRole("button", { name: "Confirm delete: Shopping list" })).toBeVisible();
    await app.drawer.getByRole("button", { name: "Close" }).click();
    await expect(app.page.locator(".drawer.drawer--open")).toHaveCount(0);
    await openSettledDrawer(app);
    await expect(app.drawer.getByRole("button", { name: "Delete: Shopping list" })).toBeVisible();
    await expect(app.drawer.getByRole("button", { name: /^Confirm delete/ })).toHaveCount(0);
    await expect(app.drawer.getByRole("status")).toHaveCount(0);
  });

  test("create is primary (coral), join is secondary, settings has a chevron, legal links sit side by side", async ({ app }) => {
    await openSettledDrawer(app);
    const create = app.drawer.getByRole("button", { name: "Create new list" });
    const join = app.drawer.getByRole("button", { name: "Join list" });
    expect(await style(create, ["background-color", "color", "border-top-left-radius", "font-weight"])).toMatchObject({
      "background-color": rgb("#ff8888"),
      color: rgb("#0e2234"),
      "border-top-left-radius": "14px",
      "font-weight": "700",
    });
    expect(await style(join, ["background-color", "color"])).toMatchObject({
      "background-color": rgb("#3c6382"),
      color: rgb("#ffffff"),
    });

    const settings = app.drawer.getByRole("button", { name: "Settings" });
    await expect(settings.locator(".drawer__settings-chevron")).toHaveText("›");

    const imprint = app.drawer.getByRole("button", { name: "Imprint" });
    const privacy = app.drawer.getByRole("button", { name: "Privacy policy" });
    const [imprintBox, privacyBox, drawerBox, settingsBox, joinBox] = await Promise.all([
      box(imprint),
      box(privacy),
      box(app.drawer),
      box(settings),
      box(join),
    ]);
    // Same row, half of the sheet each, 11px --legal text, below settings (which is below the buttons).
    expect(Math.abs(imprintBox.y - privacyBox.y)).toBeLessThan(1);
    expect(privacyBox.x).toBeGreaterThan(imprintBox.x + imprintBox.width - 1);
    expect(imprintBox.width).toBeCloseTo(privacyBox.width, 0);
    expect(imprintBox.width * 2).toBeCloseTo(drawerBox.width - 36, 0);
    expect(await style(imprint, ["font-size", "color"])).toMatchObject({ "font-size": "11px", color: rgb("#bdd0df") });
    expect(settingsBox.y).toBeGreaterThan(joinBox.y + joinBox.height);
    expect(imprintBox.y).toBeGreaterThan(settingsBox.y + settingsBox.height - 1);
    // The flexible gap pushes settings and the legal links to the bottom edge.
    expect(drawerBox.y + drawerBox.height - (imprintBox.y + imprintBox.height)).toBeLessThan(40);
    expect(settingsBox.y - (joinBox.y + joinBox.height)).toBeGreaterThan(100);
  });

  test("a very long list name wraps inside its box without overflowing the drawer", async ({ app }) => {
    const longName = "Wochenendeinkauf für die große Familienfeier im Garten mit allen Nachbarn";
    await app.createList(longName);
    await openSettledDrawer(app);
    const row = app.drawer.locator(".drawer__item--active");
    const label = row.locator(".drawer__item-label");
    await expect(label).toHaveText(longName);
    const [rowBox, labelBox, drawerBox, trashBox] = await Promise.all([
      box(row),
      box(label),
      box(app.drawer),
      box(row.getByRole("button", { name: /^Delete:/ })),
    ]);
    // At most two lines (15px*1.35 each at 14px), clipped inside the box, trash still inside the drawer.
    expect(labelBox.height).toBeLessThanOrEqual(2 * 14 * 1.35 + 1);
    expect(rowBox.x + rowBox.width).toBeLessThanOrEqual(drawerBox.x + drawerBox.width);
    expect(trashBox.x + trashBox.width).toBeLessThanOrEqual(rowBox.x + rowBox.width + 6);
    expect(await app.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
});

test.describe("permanent lists column (desktop)", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("is a 282px column without close button, menu button, backdrop or swipe zone", async ({ app }) => {
    const column = app.page.locator("aside.drawer--permanent");
    await expect(column).toBeVisible();
    expect(await box(column)).toMatchObject({ x: 0, y: 0, width: 282, height: 800 });
    expect(await style(column, ["background-color", "border-top-right-radius", "position"])).toMatchObject({
      "background-color": rgb("#284e6c"),
      "border-top-right-radius": "0px",
      position: "fixed",
    });
    await expect(column.getByRole("heading", { name: "My lists" })).toBeVisible();
    await expect(column.getByRole("button", { name: "Close" })).toHaveCount(0);
    await expect(menuButton(app.page)).toHaveCount(0);
    await expect(app.page.locator(".drawer-backdrop, .drawer-overlay, .drawer-edge-swipe-zone")).toHaveCount(0);

    // The page fills the rest: bar and FAB are centred on the content area, not on the window.
    const bar = await box(app.page.locator(".bottom-bar"));
    expect(bar.x).toBe(282);
    expect(bar.width).toBe(1280 - 282);
    const fab = await box(app.page.getByRole("button", { name: "Add item" }));
    expect(fab.x + fab.width / 2).toBeCloseTo(282 + (1280 - 282) / 2, 0);
    const title = await box(app.listTitle);
    expect(title.x).toBeGreaterThanOrEqual(282 + 30);
  });

  test("switches, creates, renames and deletes lists straight from the column", async ({ app }) => {
    await app.createList("Hardware store");
    await expect(app.page.locator(".drawer--permanent")).toBeVisible();
    await expect(app.drawerListNames()).toHaveText(["Hardware store", "Shopping list"]);

    // Picking a list in the column switches to it, and the column stays.
    await app.selectList("Shopping list");
    await expect(app.page.locator(".drawer--permanent")).toBeVisible();
    await expect(drawerRow(app, "Shopping list")).toHaveClass(/drawer__item--active/);
    await expect(drawerRow(app, "Hardware store")).not.toHaveClass(/drawer__item--active/);

    // The inline rename shows up in the column.
    await app.renameActiveList("Groceries");
    await expect(drawerRow(app, "Groceries")).toBeVisible();

    // Two taps delete, the confirmation hint is shown in the column.
    await app.drawer.getByRole("button", { name: "Delete: Hardware store" }).click();
    await expect(app.drawer.getByText('Tap again to delete "Hardware store".')).toBeVisible();
    await app.drawer.getByRole("button", { name: "Confirm delete: Hardware store" }).click();
    await expect(app.drawerListNames()).toHaveText(["Groceries"]);
  });

  test("settings, imprint, privacy and join open their dialogs from the column", async ({ app }) => {
    await app.drawer.getByRole("button", { name: "Settings" }).click();
    await expect(app.page.getByRole("dialog")).toBeVisible();
    await app.page.goBack();
    await expect(app.page.getByRole("dialog")).toHaveCount(0);

    await app.drawer.getByRole("button", { name: "Imprint" }).click();
    await expect(app.page.getByRole("dialog")).toBeVisible();
    await app.page.goBack();
    await expect(app.page.getByRole("dialog")).toHaveCount(0);

    await app.drawer.getByRole("button", { name: "Privacy policy" }).click();
    await expect(app.page.getByRole("dialog")).toBeVisible();
    await app.page.goBack();
    await expect(app.page.getByRole("dialog")).toHaveCount(0);

    await app.drawer.getByRole("button", { name: "Join list" }).click();
    await expect(app.page.getByRole("dialog").getByRole("heading", { name: "Join shared list" })).toBeVisible();
    await app.page.goBack();
    await expect(app.page.getByRole("dialog")).toHaveCount(0);
    // The column was never part of the popup stack: it is still there.
    await expect(app.page.locator("aside.drawer--permanent")).toBeVisible();
  });

  test("dialogs overlay the column: backdrop over the whole window, sheet at most 560px and centred", async ({ app }) => {
    await app.drawer.getByRole("button", { name: "Create new list" }).click();
    const dialog = app.page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: "Create new list" })).toBeVisible();
    const backdrop = app.page.locator(".modal-backdrop");
    expect(await box(backdrop)).toMatchObject({ x: 0, y: 0, width: 1280, height: 800 });
    // The backdrop (and so the dialog) is on top of the column: a click at the column's position hits it.
    expect(await app.page.evaluate(() => document.elementFromPoint(100, 400)?.classList.contains("modal-backdrop"))).toBe(true);
    const sheet = await box(app.page.locator(".modal"));
    expect(sheet.width).toBeLessThanOrEqual(560);
    expect(sheet.x + sheet.width / 2).toBeCloseTo(640, 0);
    expect(sheet.y + sheet.height).toBeCloseTo(800, 0);
    // Closing the dialog leaves the column as it was.
    await dialog.getByRole("button", { name: /^(Cancel|Close)$/ }).click();
    await expect(dialog).toHaveCount(0);
    await expect(app.page.locator("aside.drawer--permanent")).toBeVisible();
  });

  test("the back gesture never closes the column (it is not a popup)", async ({ app }) => {
    const appUrl = app.page.url();
    // A dialog opened from the column is the topmost popup: back closes only that.
    await app.drawer.getByRole("button", { name: "Settings" }).click();
    await expect(app.page.getByRole("dialog")).toBeVisible();
    await app.page.goBack();
    await expect(app.page.getByRole("dialog")).toHaveCount(0);
    await expect(app.page.locator("aside.drawer--permanent")).toBeVisible();
    expect(app.page.url()).toBe(appUrl);

    // With no popup open, back stays in the app and the column stays too.
    await app.page.goBack();
    await expect(app.listTitle).toBeVisible();
    await expect(app.page.locator("aside.drawer--permanent")).toBeVisible();
    expect(app.page.url()).toBe(appUrl);
  });

  test("changing the window width 1280 -> 800 -> 1280 swaps column and overlay drawer cleanly", async ({ app }) => {
    const { page } = app;
    await expect(page.locator("aside.drawer--permanent")).toBeVisible();

    // Narrow: no column, the menu button is back, the overlay drawer is closed.
    await page.setViewportSize({ width: 800, height: 800 });
    await expect(page.locator("aside.drawer--permanent")).toHaveCount(0);
    await expect(menuButton(page)).toBeVisible();
    await expect(page.locator(".drawer.drawer--open")).toHaveCount(0);
    expect((await box(page.locator(".bottom-bar"))).x).toBe(0);

    // An open overlay drawer is closed (not carried over) when the window grows past 1024px ...
    await openSettledDrawer(app);
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(page.locator("aside.drawer--permanent")).toBeVisible();
    await expect(page.locator(".drawer-overlay, .drawer-backdrop")).toHaveCount(0);
    await expect(menuButton(page)).toHaveCount(0);

    // ... and it does not come back when the window shrinks again (the popup stack was emptied).
    await page.setViewportSize({ width: 800, height: 800 });
    await expect(menuButton(page)).toBeVisible();
    await expect(page.locator(".drawer.drawer--open")).toHaveCount(0);
    await expect(page.locator(".drawer-overlay--open")).toHaveCount(0);

    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(page.locator("aside.drawer--permanent")).toBeVisible();
  });

  test("picking a list does not reshuffle the column; adding a list refreshes its order", async ({ app }) => {
    const { page } = app;
    await app.createList("Party");
    await app.createList("Hardware store");
    await expect(app.drawerListNames()).toHaveText(["Hardware store", "Party", "Shopping list"]);

    // Clicking the third entry switches to it but leaves the order alone ...
    await drawerRow(app, "Shopping list").locator(".drawer__item-button").click();
    await expect(app.listTitle).toHaveText("Shopping list");
    await expect(drawerRow(app, "Shopping list")).toHaveClass(/drawer__item--active/);
    await expect(app.drawerListNames()).toHaveText(["Hardware store", "Party", "Shopping list"]);
    await drawerRow(app, "Party").locator(".drawer__item-button").click();
    await expect(app.listTitle).toHaveText("Party");
    await expect(app.drawerListNames()).toHaveText(["Hardware store", "Party", "Shopping list"]);

    // ... but the pick is still recorded: the overlay drawer (narrow window) shows the new recency.
    await page.setViewportSize({ width: 800, height: 800 });
    await expect(page.locator("aside.drawer--permanent")).toHaveCount(0);
    await openSettledDrawer(app);
    await expect(app.drawerListNames()).toHaveText(["Party", "Shopping list", "Hardware store"]);
    await page.keyboard.press("Escape");
    await page.setViewportSize({ width: 1280, height: 800 });
    // The column takes a fresh snapshot when it appears.
    await expect(app.drawerListNames()).toHaveText(["Party", "Shopping list", "Hardware store"]);

    // A new list appears where the recency rule puts it (top) and the rest follows the recency.
    await drawerRow(app, "Hardware store").locator(".drawer__item-button").click();
    await expect(app.drawerListNames()).toHaveText(["Party", "Shopping list", "Hardware store"]);
    await app.createList("Garden");
    await expect(app.drawerListNames()).toHaveText(["Garden", "Hardware store", "Party", "Shopping list"]);
  });

  test("the delete confirmation of the column falls back by itself and when another list is picked", async ({ app }) => {
    await app.createList("Old list");
    await app.page.clock.install();
    const trash = app.drawer.getByRole("button", { name: "Delete: Shopping list" });
    await trash.click();
    await expect(app.drawer.getByText('Tap again to delete "Shopping list".')).toBeVisible();
    await app.page.clock.fastForward(9_000);
    await expect(app.drawer.getByText(/Tap again to delete/)).toHaveCount(0);
    await expect(trash).toBeVisible();

    // Picking a list disarms the confirmation as well.
    await trash.click();
    await expect(app.drawer.getByRole("button", { name: "Confirm delete: Shopping list" })).toBeVisible();
    await drawerRow(app, "Old list").locator(".drawer__item-button").click();
    await expect(app.drawer.getByText(/Tap again to delete/)).toHaveCount(0);
  });

  test("toasts centre on the content area next to the column", async ({ app }) => {
    await app.addItem("Milk");
    await app.checkOff("Milk");
    const toast = app.page.locator(".undo-toast").first();
    await expect(toast).toBeVisible();
    const toastBox = await box(toast);
    expect(toastBox.x + toastBox.width / 2).toBeCloseTo(282 + (1280 - 282) / 2, 0);
  });

  test("an armed delete confirmation does not carry over from the column to the overlay drawer", async ({ app }) => {
    const { page } = app;
    await app.createList("Old list");
    await app.drawer.getByRole("button", { name: "Delete: Shopping list" }).click();
    await expect(app.drawer.getByRole("button", { name: "Confirm delete: Shopping list" })).toBeVisible();

    await page.setViewportSize({ width: 800, height: 800 });
    await expect(page.locator("aside.drawer--permanent")).toHaveCount(0);
    await openSettledDrawer(app);
    await expect(app.drawer.getByRole("button", { name: "Delete: Shopping list" })).toBeVisible();
    await expect(app.drawer.getByRole("button", { name: /^Confirm delete/ })).toHaveCount(0);
    await expect(app.drawer.getByRole("status")).toHaveCount(0);
  });

  test("lists fill the content area with auto-fill columns and keep the 24px margin", async ({ app }) => {
    await seedItems(app, Array.from({ length: 18 }, (_, index) => ({ name: `Item ${index + 1}` })));
    await app.reload();
    const grid = app.page.locator("main.list-grid");
    await expect(app.itemCards).toHaveCount(18);
    expect(await style(grid, ["padding-left", "padding-right"])).toMatchObject({ "padding-left": "24px", "padding-right": "24px" });
    const columns = (await style(grid, ["grid-template-columns"]))["grid-template-columns"].split(" ").length;
    // (1280 - 282 - 48 + 10) / 130 = 7.4
    expect(columns).toBe(7);
    // The first tile starts right of the column plus the margin.
    const first = await box(app.itemCards.first());
    expect(first.x).toBeGreaterThanOrEqual(282 + 24);
    expect(first.x).toBeLessThan(282 + 24 + 6);
  });
});

test.describe("tablet (820px)", () => {
  test.use({ viewport: { width: 820, height: 1180 } });

  test("has a wider grid (6 columns), 24px list margin, 30px header and 34px bar margins, and no column", async ({ app }) => {
    await seedItems(app, Array.from({ length: 14 }, (_, index) => ({ name: `Item ${index + 1}` })));
    await app.reload();
    await expect(app.itemCards).toHaveCount(14);

    const grid = app.page.locator("main.list-grid");
    const gridStyle = await style(grid, ["grid-template-columns", "padding-left", "padding-right", "column-gap"]);
    expect(gridStyle["grid-template-columns"].split(" ")).toHaveLength(6);
    expect(gridStyle).toMatchObject({ "padding-left": "24px", "padding-right": "24px", "column-gap": "10px" });
    expect((await style(app.page.locator(".app__header"), ["padding-left"]))["padding-left"]).toBe("30px");
    expect(await style(app.page.locator(".bottom-bar"), ["padding-left", "padding-right"])).toMatchObject({
      "padding-left": "34px",
      "padding-right": "34px",
    });

    // The drawer stays an overlay: no column, the menu button works, the sheet is capped.
    await expect(app.page.locator("aside.drawer--permanent")).toHaveCount(0);
    await menuButton(app.page).click();
    await expect(app.page.locator(".drawer.drawer--open")).toBeVisible();
    expect((await box(app.drawer)).width).toBeLessThanOrEqual(380.5);
  });

  test("todo rows are at most 740px wide", async ({ app }) => {
    await app.createList("Chores", { listType: "todo" });
    await app.addTodo({ title: "Take out trash", points: 2 });
    const row = app.todoRows.first();
    await expect(row).toBeVisible();
    const rowBox = await box(row);
    expect(rowBox.width).toBeLessThanOrEqual(740);
    expect(rowBox.width).toBeGreaterThan(700);
    expect(rowBox.x).toBeGreaterThanOrEqual(24);
  });
});

test.describe("phone in landscape (844x390)", () => {
  test.use({ viewport: { width: 844, height: 390 } });

  test("keeps the phone margins, fills the width with columns and scrolls the drawer inside", async ({ app }) => {
    test.slow(); // creates four lists through the UI
    await seedItems(app, Array.from({ length: 14 }, (_, index) => ({ name: `Item ${index + 1}` })));
    await app.reload();
    await expect(app.itemCards).toHaveCount(14);
    const grid = app.page.locator("main.list-grid");
    expect(await style(grid, ["padding-left"])).toMatchObject({ "padding-left": "10px" });
    expect((await style(grid, ["grid-template-columns"]))["grid-template-columns"].split(" ").length).toBeGreaterThanOrEqual(6);
    expect((await style(app.page.locator(".app__header"), ["padding-left"]))["padding-left"]).toBe("16px");
    await expect(app.page.locator("aside.drawer--permanent")).toHaveCount(0);

    // The drawer fits the short viewport: the list area scrolls inside, settings and the
    // legal links stay pinned on screen, and create/join are reachable by scrolling.
    for (const name of ["Errands", "Chores", "Holiday", "Garden"]) {
      await app.createList(name);
    }
    await openSettledDrawer(app);
    const section = app.drawer.locator(".drawer__section");
    const [drawerBox, privacyBox] = await Promise.all([box(app.drawer), box(app.drawer.getByRole("button", { name: "Privacy policy" }))]);
    expect(drawerBox.height).toBeLessThanOrEqual(390);
    expect(privacyBox.y + privacyBox.height).toBeLessThanOrEqual(390);
    expect(await section.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
    expect(await style(section, ["overflow-y"])).toMatchObject({ "overflow-y": "auto" });
    const create = app.drawer.getByRole("button", { name: "Create new list" });
    await create.scrollIntoViewIfNeeded();
    const [createBox, sectionBox] = await Promise.all([box(create), box(section)]);
    expect(createBox.y).toBeGreaterThanOrEqual(sectionBox.y - 1);
    expect(createBox.y + createBox.height).toBeLessThanOrEqual(sectionBox.y + sectionBox.height + 1);
    expect(await app.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

  test("arming a delete scrolls the hint into the visible list area", async ({ app }) => {
    test.slow(); // creates four lists through the UI
    for (const name of ["Errands", "Chores", "Holiday", "Garden"]) {
      await app.createList(name);
    }
    await openSettledDrawer(app);
    const section = app.drawer.locator(".drawer__section");
    await section.evaluate((element) => {
      element.scrollTop = 0;
    });
    await app.drawer.getByRole("button", { name: "Delete: Errands" }).click();
    const hint = app.drawer.getByRole("status");
    await expect(hint).toBeVisible();
    await expect
      .poll(async () => {
        const [hintBox, sectionBox] = await Promise.all([box(hint), box(section)]);
        return hintBox.y >= sectionBox.y - 1 && hintBox.y + hintBox.height <= sectionBox.y + sectionBox.height + 1;
      })
      .toBe(true);
  });

  test.describe("on a touch device", () => {
    test.use({ hasTouch: true });

    test("a vertical swipe scrolls the list area of the open drawer", async ({ app }) => {
      test.slow(); // creates four lists through the UI
      for (const name of ["Errands", "Chores", "Holiday", "Garden"]) {
        await app.createList(name);
      }
      await openSettledDrawer(app);
      const section = app.drawer.locator(".drawer__section");
      // Creating the lists scrolled the (still mounted) list area down: start from the top.
      await section.evaluate((element) => {
        element.scrollTop = 0;
      });
      expect(await section.evaluate((element) => element.scrollTop)).toBe(0);
      const sectionBox = await box(section);
      // Right of the middle: a cancelled touch reports clientX 0, which used to read as a long swipe to the left.
      const x = sectionBox.x + sectionBox.width - 30;
      const cdp = await app.page.context().newCDPSession(app.page);
      const touch = (type: "touchStart" | "touchMove" | "touchEnd", y?: number) =>
        cdp.send("Input.dispatchTouchEvent", { type, touchPoints: y === undefined ? [] : [{ x, y }] });
      const startY = sectionBox.y + sectionBox.height - 20;
      await touch("touchStart", startY);
      for (let step = 1; step <= 10; step += 1) {
        await touch("touchMove", startY - step * 12);
      }
      await touch("touchEnd");
      await expect.poll(() => section.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
      // Scrolling does not close the drawer (the browser cancels the touch when it starts to scroll).
      await expect(app.page.locator(".drawer.drawer--open")).toBeVisible();
    });
  });
});
