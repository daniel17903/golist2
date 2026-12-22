import { expect, test } from "./fixtures";
import type { GoListApp } from "./support/goListApp";

// Every dialog must offer a way out for keyboard and screen reader users that neither saves nor deletes:
// a button named "Cancel" or "Close" in the accessibility tree that really closes the dialog.

const leaveWithoutSaving = async (app: GoListApp) => {
  const dialog = app.page.getByRole("dialog");
  const way = dialog.getByRole("button", { name: /^(Cancel|Close)$/ });
  await expect(way, "exactly one accessible way out").toHaveCount(1);
  await way.focus();
  await app.page.keyboard.press("Enter");
  await expect(dialog).toHaveCount(0);
};

test.describe("dialogs can be left without saving or deleting", () => {
  test("shopping list dialogs", async ({ app }) => {
    await app.addItem("Apples");

    await app.openAddDialog();
    await leaveWithoutSaving(app);

    await app.longPress("Apples");
    await expect(app.page.getByRole("dialog").getByRole("heading", { name: "Edit item" })).toBeVisible();
    await leaveWithoutSaving(app);

    await app.page.getByRole("button", { name: "Open list statistics" }).click();
    await expect(app.page.getByRole("dialog").getByRole("heading", { name: "List stats" })).toBeVisible();
    await leaveWithoutSaving(app);

    await app.openDrawer();
    await app.drawer.getByRole("button", { name: "Create new list" }).click();
    await expect(app.page.getByRole("dialog").getByRole("heading", { name: "Create new list" })).toBeVisible();
    await leaveWithoutSaving(app);

    await app.openDrawer();
    await app.drawer.getByRole("button", { name: "Join list" }).click();
    await expect(app.page.getByRole("dialog").getByRole("heading", { name: "Join shared list" })).toBeVisible();
    await leaveWithoutSaving(app);
  });

  test("todo list dialogs", async ({ app }) => {
    await app.createList("Chores", { listType: "todo" });
    await app.addTodo({ title: "Call landlord" });

    await app.page.getByRole("button", { name: "Add item" }).click();
    await expect(app.page.getByRole("dialog").getByRole("heading", { name: "Add todo" })).toBeVisible();
    await leaveWithoutSaving(app);

    await app.openTodo("Call landlord");
    await expect(app.page.getByRole("dialog").getByRole("heading", { name: "Edit todo" })).toBeVisible();
    await leaveWithoutSaving(app);
    await expect(app.todoRows).toHaveCount(1);

    await app.page.getByRole("button", { name: "Open list statistics" }).click();
    await expect(app.page.getByRole("dialog").getByRole("heading", { name: "List statistics" })).toBeVisible();
    await leaveWithoutSaving(app);
  });

  test("settings, AI assistant and legal dialogs", async ({ app }) => {
    const dialog = app.page.getByRole("dialog");
    const openSettings = async () => {
      await app.openDrawer();
      await app.drawer.getByRole("button", { name: "Settings" }).click();
      await expect(dialog.getByRole("heading", { name: "Settings" })).toBeVisible();
    };

    await openSettings();
    await leaveWithoutSaving(app);

    await openSettings();
    await dialog.getByRole("button", { name: "Connect an AI assistant" }).click();
    await expect(dialog.getByRole("heading", { name: "AI assistants" })).toBeVisible();
    // The AI sheet opens on top of the settings: leaving it shows them again.
    await dialog.getByRole("button", { name: "Close" }).focus();
    await app.page.keyboard.press("Enter");
    await expect(dialog.getByRole("heading", { name: "Settings" })).toBeVisible();
    await leaveWithoutSaving(app);

    // The form's way out is "Cancel" (back to the list); the URL view closes through the sheet's close button.
    await openSettings();
    await dialog.getByRole("button", { name: "Connect an AI assistant" }).click();
    await dialog.getByRole("button", { name: "Add", exact: true }).click();
    await expect(dialog.getByRole("heading", { name: "Connect an AI assistant" })).toBeVisible();
    await expect(dialog.getByRole("button", { name: /^(Cancel|Close)$/ })).toHaveCount(1);
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog.getByRole("heading", { name: "AI assistants" })).toBeVisible();
    await dialog.getByRole("button", { name: "Add", exact: true }).click();
    await dialog.getByRole("button", { name: "Create URL" }).click();
    await expect(dialog.getByLabel("Connector URL")).toBeVisible();
    await dialog.getByRole("button", { name: "Close" }).focus();
    await app.page.keyboard.press("Enter");
    await expect(dialog.getByRole("heading", { name: "Settings" })).toBeVisible();
    await leaveWithoutSaving(app);

    for (const label of ["Imprint", "Privacy policy"]) {
      await app.openDrawer();
      await app.drawer.getByRole("button", { name: label }).click();
      await expect(dialog).toBeVisible();
      await leaveWithoutSaving(app);
    }
  });
});
