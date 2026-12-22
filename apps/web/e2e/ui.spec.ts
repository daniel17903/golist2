import { expect, test } from "./fixtures";
import type { GoListApp } from "./support/goListApp";

test.describe("settings and i18n", () => {
  test("switching the language in settings translates the UI and persists", async ({ app }) => {
    await app.openDrawer();
    await app.drawer.getByRole("button", { name: "Settings" }).click();
    const dialog = app.page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: "Settings" })).toBeVisible();
    await dialog.getByRole("radio", { name: "German" }).check();

    await expect(dialog.getByRole("heading", { name: "Einstellungen" })).toBeVisible();
    await dialog.getByRole("button", { name: "Schließen" }).click();
    await expect(app.page.getByRole("button", { name: "Eintrag hinzufügen" })).toBeVisible();
    await expect(app.page.locator("html")).toHaveAttribute("lang", "de");

    await app.page.reload();
    await expect(app.page.getByRole("button", { name: "Eintrag hinzufügen" })).toBeVisible();
  });

  test("the language segments work with the keyboard like a radio group", async ({ app }) => {
    await app.openDrawer();
    await app.drawer.getByRole("button", { name: "Settings" }).click();
    const dialog = app.page.getByRole("dialog");
    const group = dialog.getByRole("radiogroup", { name: "Language" });
    await expect(group.getByRole("radio", { name: "English" })).toBeChecked();
    await group.getByRole("radio", { name: "English" }).focus();
    // Segments are ordered German, English, Spanish: the arrow keys move the selection.
    await app.page.keyboard.press("ArrowLeft");
    await expect(dialog.getByRole("heading", { name: "Einstellungen" })).toBeVisible();
    await expect(dialog.getByRole("radio", { name: "Deutsch" })).toBeChecked();
    await expect(dialog.getByRole("radio", { name: "Deutsch" })).toBeFocused();
  });

  test.describe("with a German browser", () => {
    test.use({ locale: "de-DE" });

    test("detects the browser language and names the default list accordingly", async ({ page }) => {
      await page.goto("/");
      await expect(page.getByRole("button", { name: "Listenname bearbeiten" })).toHaveText("Einkaufsliste");
      await expect(page.locator("html")).toHaveAttribute("lang", "de");
    });

    test("maps German item names to categories and icons", async ({ page }) => {
      await page.goto("/");
      await page.getByRole("button", { name: "Eintrag hinzufügen" }).click();
      const input = page.getByRole("textbox", { name: "Eintragsname" });
      await input.fill("Milch 1 Liter");
      await input.press("Enter");
      const card = page.locator("main.list-grid .item-card", { hasText: "Milch" });
      await expect(card.locator(".item-quantity")).toHaveText("1 Liter");
      await expect(card.locator(".item-icon img")).not.toHaveAttribute("src", "/icons/default.svg");
    });
  });

  test("the ?lang= URL parameter selects the language", async ({ page }) => {
    await page.goto("/?lang=es");
    await expect(page.getByRole("button", { name: "Editar nombre de lista" })).toHaveText("Lista de compras");
  });
});

test.describe("language suggestion", () => {
  test.use({ initOptions: { suppressLanguageSuggestion: false } });

  test("offers to switch when recent items match another language and recategorizes them", async ({ app }) => {
    await app.addItem("Brot");
    await expect(app.itemCard("Brot").locator(".item-icon img")).toHaveAttribute("src", "/icons/default.svg");
    await app.addItem("Milch");

    const dialog = app.page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: "Switch app language?" })).toBeVisible();
    await expect(dialog).toContainText("German");
    await dialog.getByRole("button", { name: "Switch language" }).click();

    await expect(app.page.getByRole("button", { name: "Eintrag hinzufügen" })).toBeVisible();
    await expect(app.page.locator("main.list-grid .item-card", { hasText: "Brot" }).locator(".item-icon img"))
      .not.toHaveAttribute("src", "/icons/default.svg");
    // Recategorized: bread sorts before milk products.
    expect(await app.itemNames()).toEqual(["Brot", "Milch"]);
  });

  test("is not offered again after being dismissed", async ({ app }) => {
    await app.addItem("Brot");
    await app.addItem("Milch");
    const dialog = app.page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Keep current language" }).click();
    await expect(dialog).toHaveCount(0);

    await app.reload();
    await app.addItem("Käse");
    await expect(app.page.getByRole("dialog")).toHaveCount(0);
    await expect(app.page.getByRole("button", { name: "Add item" })).toBeVisible();
  });
});

test.describe("list statistics", () => {
  test("shows totals and the most added items", async ({ app }) => {
    await app.addItem("milk");
    await app.addItem("bread");
    await app.addItem("milk 2L");

    await app.page.getByRole("button", { name: "Open list statistics" }).click();
    const dialog = app.page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: "List stats" })).toBeVisible();
    const summary = dialog.getByRole("list", { name: "List statistics summary" });
    await expect(summary.getByRole("listitem").filter({ hasText: "Items ever added" })).toContainText("3");
    await expect(summary.getByRole("listitem").filter({ hasText: "Open items" })).toContainText("3");
    await expect(dialog.locator(".list-stats-modal__top-items li").first()).toContainText("milk");
    await expect(dialog.locator(".list-stats-modal__top-items li").first()).toContainText("2x");

    await dialog.getByRole("button", { name: "Close" }).click();
    await expect(dialog).toHaveCount(0);
  });

  test("an empty list shows placeholders", async ({ app }) => {
    await app.page.getByRole("button", { name: "Open list statistics" }).click();
    const dialog = app.page.getByRole("dialog");
    await expect(dialog.getByText("No data yet")).toHaveCount(2);
  });
});

test.describe("legal pages", () => {
  for (const [label, heading] of [["Imprint", "Contact"], ["Privacy policy", /Privacy/]] as const) {
    test(`opens the ${label} from the drawer`, async ({ app }) => {
      await app.openDrawer();
      await app.drawer.getByRole("button", { name: label }).click();
      const dialog = app.page.getByRole("dialog");
      await expect(dialog.getByRole("heading", { name: heading }).first()).toBeVisible();
      await expect(app.page.locator(".drawer.drawer--open")).toHaveCount(0);
      await dialog.getByRole("button", { name: "Close" }).click();
      await expect(dialog).toHaveCount(0);
    });
  }
});

test.describe("popups and back gesture", () => {
  test("the drawer closes via its backdrop", async ({ app }) => {
    await app.openDrawer();
    await app.page.locator(".drawer-backdrop").click({ position: { x: 370, y: 400 } });
    await expect(app.page.locator(".drawer.drawer--open")).toHaveCount(0);
  });

  test("back closes the topmost popup instead of leaving the app", async ({ app }) => {
    const appUrl = app.page.url();
    await app.openDrawer();
    await app.drawer.getByRole("button", { name: "Settings" }).click();
    await expect(app.page.getByRole("dialog")).toBeVisible();

    await app.page.goBack();
    await expect(app.page.getByRole("dialog")).toHaveCount(0);
    expect(app.page.url()).toBe(appUrl);

    await app.openDrawer();
    await app.page.goBack();
    await expect(app.page.locator(".drawer.drawer--open")).toHaveCount(0);

    await app.openAddDialog();
    await app.page.goBack();
    await expect(app.addItemInput).toBeHidden();

    // With nothing open, back stays in the app.
    await app.page.goBack();
    await expect(app.listTitle).toBeVisible();
    expect(app.page.url()).toBe(appUrl);
  });

  test("back peels stacked popups off one at a time", async ({ app }) => {
    await app.addItem("milk");
    await app.openDrawer();
    await app.drawer.getByRole("button", { name: "Create new list" }).click();
    await expect(app.page.getByRole("heading", { name: "Create new list" })).toBeVisible();
    await app.page.goBack();
    await expect(app.page.getByRole("dialog")).toHaveCount(0);
    await expect(app.listTitle).toHaveText("Shopping list");
  });
});

test.describe("joining failures", () => {
  test("joining with an unknown token tells the user it failed", async ({ app }) => {
    await app.waitForRealtimeSync();
    await app.joinList("0b6f2c1e-4b8a-4f3e-9c2d-7a1b2c3d4e5f");
    await expect(app.page.getByText(/Shared list could not be loaded/)).toBeVisible();
    await expect(app.listTitle).toHaveText("Shopping list");
  });

  // Issue #427: a note must never sit on top of a sheet's buttons, whatever the screen size.
  test("the failure note does not cover the controls of the open join dialog", async ({ app }) => {
    await app.waitForRealtimeSync();
    for (const [width, height] of [[320, 568], [390, 844], [430, 932], [844, 390]]) {
      await app.page.setViewportSize({ width, height });
      await app.joinList("0b6f2c1e-4b8a-4f3e-9c2d-7a1b2c3d4e5f");
      const note = app.page.getByRole("status").filter({ hasText: /Shared list could not be loaded/ });
      await expect(note).toBeVisible();
      const covered = await app.page.getByRole("dialog").evaluate((dialog) =>
        Array.from(dialog.querySelectorAll<HTMLElement>("input, textarea, select, button"))
          // The sheet's round close button is aria-hidden (a pointer shortcut) but must stay uncovered too.
          .filter((control) => (!control.closest("[aria-hidden=true]") || control.classList.contains("modal__close")) && control.getBoundingClientRect().width >= 8)
          .filter((control) => {
            control.scrollIntoView({ block: "nearest" });
            const box = control.getBoundingClientRect();
            const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
            // The note lives outside the dialog: a hit target outside means it covers the control.
            return !hit || !dialog.contains(hit);
          })
          .map((control) => control.textContent?.trim() || control.getAttribute("aria-label") || control.tagName),
      );
      expect(covered, `${width}x${height}: controls hidden behind the note`).toEqual([]);
      await app.page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
      await expect(note).toHaveCount(0, { timeout: 8000 });
    }
  });

  test("an unknown share token in the URL tells the user it failed and keeps the app usable", async ({ app }) => {
    await app.page.goto("/?shareToken=0b6f2c1e-4b8a-4f3e-9c2d-7a1b2c3d4e5f");
    await expect(app.page.getByText(/Shared list could not be loaded/)).toBeVisible();
    await expect(app.listTitle).toHaveText("Shopping list");
    await expect.poll(() => app.page.url()).not.toContain("shareToken");
  });
});

test.describe("drawer edge swipe on a touch device", () => {
  test.use({ hasTouch: true });

  // Returns a function that lifts the finger (for swipes left in progress).
  const edgeSwipe = async (app: GoListApp, toX: number, options: { release: boolean }) => {
    const cdp = await app.page.context().newCDPSession(app.page);
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", x?: number) =>
      cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: x === undefined ? [] : [{ x, y: 400 }],
      });
    await touch("touchStart", 5);
    for (let x = 25; x <= toX; x += 20) {
      await touch("touchMove", x);
    }
    if (options.release) {
      await touch("touchEnd");
    }
    return () => touch("touchEnd");
  };

  test("the drawer and backdrop follow the finger while swiping it open", async ({ app }) => {
    const finishSwipe = await edgeSwipe(app, 165, { release: false });

    // Half-way in: the drawer is on screen and the backdrop half faded in.
    await expect(app.drawer).toBeVisible();
    const drawerBox = await app.drawer.boundingBox();
    if (!drawerBox) {
      throw new Error("drawer has no bounding box");
    }
    expect(drawerBox.x).toBeGreaterThan(-drawerBox.width);
    expect(drawerBox.x).toBeLessThan(0);
    const backdropOpacity = Number(
      await app.page.locator(".drawer-backdrop").evaluate((element) => getComputedStyle(element).opacity),
    );
    expect(backdropOpacity).toBeGreaterThan(0.2);
    expect(backdropOpacity).toBeLessThan(0.8);
    await expect(app.page.locator(".drawer.drawer--open")).toHaveCount(0);
    await finishSwipe();
  });

  test("releasing past the threshold opens the drawer", async ({ app }) => {
    await edgeSwipe(app, 305, { release: true });
    await expect(app.page.locator(".drawer.drawer--open")).toBeVisible();
    await expect(app.drawerListNames()).toHaveText(["Shopping list"]);
  });

  test("releasing early lets the drawer slide back closed", async ({ app }) => {
    await edgeSwipe(app, 65, { release: true });
    await expect(app.drawer).toBeHidden();
    await expect(app.page.locator(".drawer.drawer--open")).toHaveCount(0);
  });
});

test.describe("sheets next to the permanent lists column (desktop)", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("settings, AI assistants and legal texts open from the column and lie over the whole window", async ({ app }) => {
    const dialog = app.page.getByRole("dialog");
    const expectSheetOverColumn = async (where: string) => {
      const panel = await dialog.locator("> *").first().boundingBox();
      expect(panel, `${where}: sheet rendered`).not.toBeNull();
      // Centred in the window (not in the page next to the column) and above the column.
      expect(panel!.x + panel!.width / 2, `${where}: sheet centred in the window`).toBeCloseTo(640, 0);
      const hit = await app.page.evaluate(() => document.elementFromPoint(100, 400)?.closest("[role=dialog]") !== null);
      expect(hit, `${where}: the column is covered by the sheet's backdrop`).toBe(true);
    };

    await app.drawer.getByRole("button", { name: "Settings" }).click();
    await expect(dialog.getByRole("heading", { name: "Settings" })).toBeVisible();
    await expectSheetOverColumn("settings");
    await dialog.getByRole("button", { name: "Connect an AI assistant" }).click();
    await expect(dialog.getByRole("heading", { name: "AI assistants" })).toBeVisible();
    await expectSheetOverColumn("AI assistants");
    await dialog.getByRole("button", { name: "Close" }).click();
    await dialog.getByRole("button", { name: "Close" }).click();
    await expect(dialog).toHaveCount(0);

    await app.drawer.getByRole("button", { name: "Privacy policy" }).click();
    await expect(dialog).toBeVisible();
    await expectSheetOverColumn("privacy policy");
    await dialog.getByRole("button", { name: "Close" }).click();
    await expect(dialog).toHaveCount(0);
    // The column is usable again.
    await app.drawer.getByRole("button", { name: "Imprint" }).click();
    await expect(dialog.getByRole("heading", { name: "Contact" })).toBeVisible();
  });
});
