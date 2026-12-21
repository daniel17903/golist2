import { expect, test } from "./fixtures";
import type { GoListApp } from "./support/goListApp";
import { shareAcross } from "./support/multiDevice";

// `yyyy-mm-dd` of today + `offset` days in Europe/Berlin, the time zone the
// app computes all due dates in.
const dayInput = (offset: number) => {
  const berlinToday = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(new Date());
  const [year, month, day] = berlinToday.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + offset)).toISOString().slice(0, 10);
};

test.describe("todo lists", () => {
  // A device far from Berlin: due dates and labels must still follow Berlin days.
  test.use({ timezoneId: "America/New_York" });

  test("creates a todo list and stores todos with their details on the backend", async ({ app, backend }) => {
    await app.createList("Chores", { listType: "todo" });
    await expect(app.page.getByText("Nothing to do. Add a todo with +.")).toBeVisible();

    await app.addTodo({ title: "Take out trash", dueDate: dayInput(1), assignedTo: "Alex", points: 3, description: "Both bins" });
    await app.addTodo({ title: "Water plants" });

    // The "Tomorrow" heading says the date, so the row itself shows none.
    const trash = app.todoGroup("Tomorrow").locator(".todo-item", { hasText: "Take out trash" });
    await expect(trash).toHaveCount(1);
    await expect(trash.locator(".todo-item__due-date")).toHaveCount(0);
    await expect(trash.locator(".todo-item__assigned-to")).toHaveText("Alex");
    await expect(trash.locator(".todo-item__points")).toHaveText("3 pts");
    // Todos with a due date come first.
    expect(await app.todoTitles()).toEqual(["Take out trash", "Water plants"]);
    expect(await app.todoGroupHeadings()).toEqual(["Tomorrow", "No due date"]);
    await expect(app.itemCards).toHaveCount(0);

    const deviceId = await app.deviceId();
    const listId = await app.activeListId();
    await expect
      .poll(async () => {
        const remote = (await backend.getList(deviceId, listId)).body;
        const item = remote?.items.find((entry) => entry.name === "Take out trash");
        return { listType: remote?.listType, assignedTo: item?.assignedTo, points: item?.points, description: item?.description, hasDue: Boolean(item?.dueDate) };
      })
      .toEqual({ listType: "todo", assignedTo: "Alex", points: 3, description: "Both bins", hasDue: true });

    await app.reload();
    await expect(app.listTitle).toHaveText("Chores");
    expect(await app.todoTitles()).toEqual(["Take out trash", "Water plants"]);
  });

  test("completing a todo hides it, and undo brings it back", async ({ app, backend }) => {
    await app.createList("Chores", { listType: "todo" });
    await app.addTodo({ title: "Vacuum" });
    await app.completeTodo("Vacuum");

    const deviceId = await app.deviceId();
    const listId = await app.activeListId();
    await expect
      .poll(async () => {
        const item = (await backend.getList(deviceId, listId)).body?.items.find((entry) => entry.name === "Vacuum");
        return { completed: Boolean(item?.completedAt), deleted: item?.deleted };
      })
      .toEqual({ completed: true, deleted: false });

    await app.undoToast('"Vacuum" completed.').getByRole("button", { name: "Undo" }).click();
    await expect(app.todoRow("Vacuum")).toHaveCount(1);
    await expect
      .poll(async () => Boolean((await backend.getList(deviceId, listId)).body?.items.find((entry) => entry.name === "Vacuum")?.completedAt))
      .toBe(false);
  });

  test("completing a recurring todo creates its next occurrence; undo removes it again", async ({ app }) => {
    await app.createList("Chores", { listType: "todo" });
    await app.addTodo({ title: "Mop floor", dueDate: dayInput(0), repeatEveryWeek: true });
    await expect(app.todoGroup("Today").locator(".todo-item__recurrence")).toHaveText("↻ Every week");
    await expect(app.todoRow("Mop floor").locator(".todo-item__recurrence")).toHaveAccessibleName("Recurring: Every week");

    await app.todoRow("Mop floor").click();
    // The completed instance slides out, the next one (due in a week) stays in "Later", with its date.
    await expect(app.todoRows).toHaveCount(1);
    await expect(app.todoGroup("Today")).toHaveCount(0);
    await expect(app.todoGroup("Later").locator(".todo-item__due-date")).toHaveText(/^[A-Z][a-z]{2} \d{1,2}$/);

    await app.undoToast('"Mop floor" completed.').getByRole("button", { name: "Undo" }).click();
    await expect(app.todoRows).toHaveCount(1);
    await expect(app.todoGroup("Later")).toHaveCount(0);
    await expect(app.todoGroup("Today").locator(".todo-item", { hasText: "Mop floor" })).toHaveCount(1);
    await expect(app.todoRow("Mop floor").locator(".todo-item__due-date")).toHaveCount(0);
  });

  test("the exit animation of a tall (wrapped) todo starts at the row's full height", async ({ app }) => {
    await app.createList("Chores", { listType: "todo" });
    const title = "Wash the very long list of dishes after the big family dinner on Sunday evening please";
    await app.addTodo({ title, assignedTo: "Alex", points: 3 });
    const row = app.todoRow(title);
    const height = (await row.boundingBox())?.height ?? 0;
    // Three wrapped title lines plus the meta line: clearly taller than the old 80px start value.
    expect(height).toBeGreaterThan(100);

    await app.page.evaluate(() => {
      document.addEventListener(
        "animationstart",
        (event) => {
          const target = event.target;
          if (target instanceof HTMLElement && target.classList.contains("todo-item")) {
            Reflect.set(window, "__todoExitStart", {
              measured: target.style.getPropertyValue("--todo-exit-height"),
              maxHeight: getComputedStyle(target).maxHeight,
              height: target.getBoundingClientRect().height,
            });
          }
        },
        { once: true },
      );
    });
    await row.click();
    await expect(row).toHaveCount(0);

    const start = await app.page.evaluate(() => Reflect.get(window, "__todoExitStart"));
    // The measured start height is exactly the row's height ...
    expect(parseFloat(start.measured)).toBeCloseTo(height, 0);
    // ... and the first frame is not clamped (the old fixed 80px start): `animationstart` may
    // already be a few percent into the 220 ms animation on a busy machine, hence the tolerance.
    expect(parseFloat(start.maxHeight)).toBeGreaterThan(height * 0.9);
    expect(start.height).toBeGreaterThan(height * 0.9);
  });

  test("todos can be completed and the list type switched with the keyboard", async ({ app }) => {
    await app.createList("Chores", { listType: "todo" });
    await app.addTodo({ title: "Dust shelves" });

    await app.todoRow("Dust shelves").focus();
    await app.page.keyboard.press("Enter");
    await expect(app.todoRow("Dust shelves")).toHaveCount(0);
    await expect(app.undoToast('"Dust shelves" completed.')).toBeVisible();

    // Tabbing from the name input over the Save button to the type toggle keeps the edit mode open.
    await app.listTitle.click();
    await app.page.keyboard.press("Tab");
    await app.page.keyboard.press("Tab");
    await app.page.keyboard.press("Tab");
    await expect(app.page.getByRole("radio", { name: "Shopping list" })).toBeVisible();
    await app.page.keyboard.press("Shift+Tab");
    await app.page.keyboard.press("Enter");
    await expect(app.page.getByRole("radio", { name: "Shopping list" })).toHaveAttribute("aria-checked", "true");
  });

  test("edits and deletes a todo from the long-press dialog", async ({ app }) => {
    await app.createList("Chores", { listType: "todo" });
    await app.addTodo({ title: "Call landlord" });
    await app.editTodo("Call landlord", { title: "Call landlord about heating", assignedTo: "Sam" });
    await expect(app.todoRow("Call landlord about heating").locator(".todo-item__assigned-to")).toHaveText("Sam");

    await app.openTodo("Call landlord about heating");
    await app.page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
    await expect(app.todoRows).toHaveCount(0);
    await app.undoToast('"Call landlord about heating" deleted.').getByRole("button", { name: "Undo" }).click();
    await expect(app.todoRows).toHaveCount(1);
  });

  test("the stats button shows points per person for todo lists", async ({ app }) => {
    await app.createList("Chores", { listType: "todo" });
    await app.addTodo({ title: "Clean bathroom", dueDate: dayInput(0), assignedTo: "Alex", points: 5 });
    await app.completeTodo("Clean bathroom");

    await app.page.getByRole("button", { name: "Open list statistics" }).click();
    const dialog = app.page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: "List statistics" })).toBeVisible();
    const card = dialog.locator(".stats-card", { hasText: "Alex" });
    await expect(card.locator(".stats-row--overall .stats-row__value")).toHaveText("5");
    await expect(card.locator(".stats-row--this-week .stats-row__value")).toHaveText("5 / 5");
  });

  test("the lists drawer shows each list's type with its own icon", async ({ app }) => {
    await app.createList("Chores", { listType: "todo" });

    const drawerRow = (name: string) =>
      app.drawer.locator(".drawer__item-button", {
        has: app.page.locator(".drawer__item-label", { hasText: new RegExp(`^${name}$`) }),
      });
    await app.openDrawer();
    await expect(drawerRow("Chores")).toHaveAccessibleName(/Chores\s*Todo list/);
    await expect(drawerRow("Chores").locator(".drawer__item-icon")).toHaveAttribute("data-list-type", "todo");
    const otherList = app.drawer.locator(".drawer__item-button", { hasNotText: "Chores" }).first();
    await expect(otherList).toHaveAccessibleName(/Shopping list/);
    await expect(otherList.locator(".drawer__item-icon")).toHaveAttribute("data-list-type", "shopping");
    await drawerRow("Chores").click();
    await expect(app.page.locator(".drawer.drawer--open")).toHaveCount(0);

    await app.setActiveListType("shopping");
    await app.openDrawer();
    await expect(drawerRow("Chores")).toHaveAccessibleName(/Chores\s*Shopping list/);
    await expect(drawerRow("Chores").locator(".drawer__item-icon")).toHaveAttribute("data-list-type", "shopping");
  });

  test("switching a list's type keeps its open entries", async ({ app, backend }) => {
    await app.addItem("milk");
    await app.addItem("bread");
    await app.checkOff("bread");

    await app.setActiveListType("todo");
    expect(await app.todoTitles()).toEqual(["milk"]);
    await app.addTodo({ title: "Buy flowers" });
    await app.completeTodo("milk");

    await app.setActiveListType("shopping");
    // Completed todos stay hidden in the grid too.
    expect((await app.itemNames()).sort()).toEqual(["Buy flowers"]);

    const deviceId = await app.deviceId();
    const listId = await app.activeListId();
    await expect.poll(async () => (await backend.getList(deviceId, listId)).body?.listType).toBe("shopping");
  });

  test("a shared todo list syncs its type, todos and completions to other devices", async ({ app, newDevice }) => {
    await app.createList("Flat chores", { listType: "todo" });
    await app.addTodo({ title: "Buy toilet paper", assignedTo: "Kim" });
    const [, other] = await shareAcross(app, newDevice, 1);

    await expect(other.todoRow("Buy toilet paper").locator(".todo-item__assigned-to")).toHaveText("Kim");
    await other.addTodo({ title: "Descale kettle", dueDate: dayInput(2) });
    await expect(app.todoRow("Descale kettle")).toHaveCount(1);

    await app.completeTodo("Buy toilet paper");
    await expect(other.todoRow("Buy toilet paper")).toHaveCount(0);

    await other.setActiveListType("shopping");
    await expect(app.itemCard("Descale kettle")).toHaveCount(1);
    await expect(app.todoRows).toHaveCount(0);
  });
});

// "Today" is pinned: Sunday 2026-12-20, 23:30 in Berlin (22:30 UTC). The device sits on
// Pacific/Kiritimati (UTC+14), where it is already the 21st, so the groups only come out
// right when they follow the Berlin day.
test.describe("todo groups by due date", () => {
  test.use({ timezoneId: "Pacific/Kiritimati" });
  // Seeding six todos through the dialog takes a while on a loaded machine.
  test.beforeEach(() => {
    test.slow();
  });

  const seedGroups = async (app: GoListApp) => {
    await app.page.clock.setFixedTime(new Date("2026-12-20T22:30:00Z"));
    await app.createList("Chores", { listType: "todo" });
    // Created in a scrambled order on purpose; the app sorts by due date, then creation.
    await app.addTodo({ title: "Water plants" });
    await app.addTodo({ title: "Book flights", dueDate: "2026-12-30" });
    await app.addTodo({ title: "Call mom", dueDate: "2026-12-21" });
    await app.addTodo({ title: "Mop floor", dueDate: "2026-12-20", repeatEveryWeek: true, points: 3, assignedTo: "Sam" });
    await app.addTodo({ title: "Pay rent", dueDate: "2026-12-18", assignedTo: "Alex" });
    await app.addTodo({ title: "Renew pass", dueDate: "2026-12-19" });
  };

  test("lists overdue, today, tomorrow, later and undated todos under headings with their meta line", async ({ app }) => {
    await seedGroups(app);

    expect(await app.todoGroupHeadings()).toEqual(["Overdue", "Today", "Tomorrow", "Later", "No due date"]);
    expect(await app.todoTitles()).toEqual(["Pay rent", "Renew pass", "Mop floor", "Call mom", "Book flights", "Water plants"]);
    await expect(app.page.getByRole("heading", { level: 3 })).toHaveCount(5);

    const metaOf = (title: string) => app.todoRow(title).locator(".todo-item__meta");
    // Date only in "Overdue" and "Later".
    await expect(metaOf("Pay rent")).toHaveText("Last Friday · Alex");
    await expect(metaOf("Renew pass")).toHaveText("Yesterday");
    await expect(metaOf("Mop floor")).toHaveText("Sam · ↻ Every week");
    await expect(metaOf("Call mom")).toHaveCount(0);
    await expect(metaOf("Book flights")).toHaveText("Dec 30");
    await expect(metaOf("Water plants")).toHaveCount(0);

    // Points only where set, on the right of the row.
    await expect(app.todoRow("Mop floor").locator(".todo-item__points")).toHaveText("3 pts");
    await expect(app.todoRows.locator(".todo-item__points")).toHaveCount(1);

    const color = (heading: string) =>
      app.todoGroup(heading).getByRole("heading").evaluate((element) => getComputedStyle(element).color);
    expect(await color("Overdue")).toBe("rgb(255, 183, 178)");
    expect(await color("Today")).toBe("rgb(176, 253, 255)");
    expect(await color("Tomorrow")).toBe("rgb(249, 254, 146)");
    expect(await color("Later")).toBe("rgb(255, 255, 255)");
    expect(await color("No due date")).toBe("rgb(255, 255, 255)");
  });

  test("completing the last todo of a group removes its heading and undo brings both back in place", async ({ app }) => {
    await seedGroups(app);

    await app.completeTodo("Call mom");
    await expect(app.todoGroup("Tomorrow")).toHaveCount(0);
    expect(await app.todoGroupHeadings()).toEqual(["Overdue", "Today", "Later", "No due date"]);

    await app.undoToast('"Call mom" completed.').getByRole("button", { name: "Undo" }).click();
    await expect(app.todoGroup("Tomorrow").locator(".todo-item")).toHaveCount(1);
    expect(await app.todoGroupHeadings()).toEqual(["Overdue", "Today", "Tomorrow", "Later", "No due date"]);
    expect(await app.todoTitles()).toEqual(["Pay rent", "Renew pass", "Mop floor", "Call mom", "Book flights", "Water plants"]);

    // A group with several todos keeps its heading while one of them leaves.
    await app.completeTodo("Pay rent");
    await expect(app.todoGroup("Overdue").locator(".todo-item")).toHaveCount(1);
  });

  test("completing the only todo shows the empty state without any heading", async ({ app }) => {
    await app.page.clock.setFixedTime(new Date("2026-12-20T22:30:00Z"));
    await app.createList("Chores", { listType: "todo" });
    await app.addTodo({ title: "Water plants" });
    await app.completeTodo("Water plants");
    await expect(app.page.getByText("Nothing to do. Add a todo with +.")).toBeVisible();
    await expect(app.page.getByRole("heading", { level: 3 })).toHaveCount(0);
  });

  test("regroups the todos when the Berlin day rolls over while the app stays open", async ({ app }) => {
    // 23:59:00 Berlin on the 20th.
    await app.page.clock.install({ time: new Date("2026-12-20T22:59:00Z") });
    await app.createList("Chores", { listType: "todo" });
    await app.addTodo({ title: "Pay rent", dueDate: "2026-12-20" });
    await app.addTodo({ title: "Call mom", dueDate: "2026-12-21" });
    expect(await app.todoGroupHeadings()).toEqual(["Today", "Tomorrow"]);

    await app.page.clock.fastForward("02:00");
    await expect.poll(() => app.todoGroupHeadings()).toEqual(["Overdue", "Today"]);
    await expect(app.todoGroup("Overdue").locator(".todo-item__meta")).toHaveText("Yesterday");
    await expect(app.todoGroup("Today").locator(".todo-item")).toContainText("Call mom");
  });

  for (const [lang, expectedHeadings, expectedMeta, expectedPoints] of [
    ["de", ["Überfällig", "Heute", "Morgen", "Später", "Ohne Fälligkeit"], "Sam · ↻ Jede Woche", "3 P."],
    ["es", ["Vencidas", "Hoy", "Mañana", "Más adelante", "Sin fecha límite"], "Sam · ↻ Cada semana", "3 pts"],
  ] as const) {
    test(`shows the group headings, repeat text and points in ${lang}`, async ({ app }) => {
      await seedGroups(app);
      await app.page.goto(`/?lang=${lang}`);
      await expect(app.page.locator("main.todo-list")).toBeVisible();

      expect(await app.todoGroupHeadings()).toEqual(expectedHeadings);
      const mop = app.todoRow("Mop floor");
      await expect(mop.locator(".todo-item__meta")).toHaveText(expectedMeta);
      await expect(mop.locator(".todo-item__points")).toHaveText(expectedPoints);
    });
  }
});
