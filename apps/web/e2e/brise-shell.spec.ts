import { expect, test } from "./fixtures";

// Brise main view: tokens, header, bottom bar, tiles, empty state and the
// explicit "Save" button of the inline rename (docs/design/brise/brise-reference.md).

const rgb = (hex: string) => {
  const value = Number.parseInt(hex.slice(1), 16);
  return `rgb(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255})`;
};

test.describe("Brise main view", () => {
  test("defines the Brise tokens on :root and paints the app with --paper", async ({ app }) => {
    const tokens = await app.page.evaluate(() => {
      const style = getComputedStyle(document.documentElement);
      const names = [
        "--paper",
        "--tile",
        "--bar",
        "--pop",
        "--fab-ink",
        "--sheet",
        "--field",
        "--active",
        "--overlay",
        "--note",
        "--track",
        "--label",
        "--legal",
        "--aqua",
        "--yellow",
        "--green",
        "--danger",
        "--late",
        "--close",
      ];
      return {
        values: Object.fromEntries(names.map((name) => [name, style.getPropertyValue(name).trim()])),
        background: style.backgroundColor,
        backgroundImage: style.backgroundImage,
      };
    });
    expect(tokens.values).toMatchObject({
      "--paper": "#244661",
      "--tile": "#3c6382",
      "--bar": "#18354e",
      "--pop": "#ff8888",
      "--fab-ink": "#0e2234",
      "--sheet": "#284e6c",
      "--field": "#1b3e59",
      "--active": "#467191",
      "--overlay": "#102a40ad",
      "--note": "#12314a",
      "--track": "#264a63",
      "--label": "#d3e2ef",
      "--legal": "#bdd0df",
      "--aqua": "#b0fdff",
      "--yellow": "#f9fe92",
      "--green": "#d5feb5",
      "--danger": "#ffaaa6",
      "--late": "#ffb7b2",
      "--close": "#ffffff13",
    });
    expect(tokens.background).toBe(rgb("#244661"));
    expect(tokens.backgroundImage).toBe("none");
  });

  test("header, bottom bar, FAB and tiles use the Brise look", async ({ app }) => {
    await app.addItem("Milk");
    const style = (selector: string, props: string[]) =>
      app.page.locator(selector).first().evaluate(
        (element, names) => {
          const computed = getComputedStyle(element);
          return Object.fromEntries(names.map((name) => [name, computed.getPropertyValue(name)]));
        },
        props,
      );

    expect(await style(".title-button", ["font-size", "font-weight", "color"])).toMatchObject({
      "font-size": "25px",
      "font-weight": "720",
      color: rgb("#ffffff"),
    });
    expect(await style(".header-icon-button", ["width", "height", "background-color"])).toMatchObject({
      width: "40px",
      height: "40px",
      "background-color": rgb("#18354e"),
    });
    expect(await style(".fab", ["width", "height", "background-color", "color"])).toMatchObject({
      width: "68px",
      height: "68px",
      "background-color": rgb("#ff8888"),
      color: rgb("#0e2234"),
    });
    expect(await style(".item-card", ["background-color", "border-top-left-radius", "border-top-width", "box-shadow"]))
      .toMatchObject({
        "background-color": rgb("#3c6382"),
        "border-top-left-radius": "17px",
        "border-top-width": "0px",
        "box-shadow": "none",
      });

    // The FAB keeps its accessible name; the cart symbol has neither text nor a plus.
    const fab = app.page.getByRole("button", { name: "Add item" });
    await expect(fab).toBeVisible();
    await expect(fab).toHaveText("");
    await expect(fab.locator("svg")).toHaveAttribute("viewBox", "0 0 48 48");
    await expect(fab.locator("circle")).toHaveCount(2);

    // The bar is --bar with a round cut-out for the FAB.
    const bar = await app.page.locator(".bottom-bar").evaluate((element) => getComputedStyle(element).backgroundImage);
    expect(bar).toContain("radial-gradient");
    expect(bar).toContain(rgb("#18354e"));
  });

  test("the header stays on screen while the list scrolls", async ({ app }) => {
    await app.page.setViewportSize({ width: 390, height: 500 });
    for (const name of ["Apples", "Bread", "Cheese", "Dates", "Eggs", "Flour", "Grapes", "Honey", "Jam", "Kiwi"]) {
      await app.addItem(name);
    }
    await app.page.evaluate(() => {
      document.body.scrollTop = 10_000;
      window.scrollTo(0, 10_000);
    });
    await expect.poll(() => app.page.evaluate(() => document.body.scrollTop + window.scrollY)).toBeGreaterThan(0);
    const top = await app.page.locator(".app__header").evaluate((element) => element.getBoundingClientRect().top);
    expect(top).toBe(0);
  });

  test("an empty shopping list shows 'All done!', also after the last item is checked off", async ({ app }) => {
    const emptyState = app.page.locator(".empty-state");
    await expect(emptyState.getByRole("heading", { name: "All done!" })).toBeVisible();
    await expect(emptyState.locator("p")).toHaveCount(0);

    await app.addItem("Milk");
    await expect(emptyState).toHaveCount(0);
    await app.checkOff("Milk");
    await expect(emptyState.getByRole("heading", { name: "All done!" })).toBeVisible();
  });

  test("an empty todo list shows 'All done!' with the existing hint", async ({ app }) => {
    await app.setActiveListType("todo");
    const emptyState = app.page.locator(".empty-state");
    await expect(emptyState.getByRole("heading", { name: "All done!" })).toBeVisible();
    await expect(emptyState).toContainText("Nothing to do. Add a todo with +.");
  });

  test("a 320px phone shows three tiles per row and does not scroll sideways", async ({ app }) => {
    await app.page.setViewportSize({ width: 320, height: 568 });
    for (const name of ["Apples", "Bread", "Cheese", "Dates"]) {
      await app.addItem(name);
    }
    // Layout boxes (offset*), so a running pop-in animation cannot skew the numbers.
    const layout = await app.page.evaluate(() => {
      const tiles = [...document.querySelectorAll<HTMLElement>("main.list-grid .item-card")];
      return {
        scrollWidth: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth),
        rightmost: Math.max(...tiles.map((tile) => tile.offsetLeft + tile.offsetWidth)),
        firstRowTiles: tiles.filter((tile) => tile.offsetTop === tiles[0].offsetTop).length,
        gridGap: getComputedStyle(document.querySelector("main.list-grid")!).columnGap,
      };
    });
    expect(layout.scrollWidth).toBeLessThanOrEqual(320);
    expect(layout.rightmost).toBeLessThanOrEqual(320 - 10 + 0.5);
    expect(layout.firstRowTiles).toBe(3);
    expect(layout.gridGap).toBe("7px");
  });
});

test.describe("inline rename: Save button", () => {
  test("the Save button saves the new name like Enter", async ({ app }) => {
    await app.listTitle.click();
    const input = app.page.getByRole("textbox", { name: "List name" });
    await input.fill("Via save button");
    await app.page.getByRole("button", { name: "Save" }).click();
    await expect(app.listTitle).toHaveText("Via save button");
    await expect(app.page.getByRole("textbox", { name: "List name" })).toHaveCount(0);

    // Saving is announced once: exactly one undo toast.
    await expect(app.page.locator(".undo-toast")).toHaveCount(1);
  });

  test("the Save button keeps the edit mode open for an empty name", async ({ app }) => {
    await app.listTitle.click();
    const input = app.page.getByRole("textbox", { name: "List name" });
    await input.fill("   ");
    await app.page.getByRole("button", { name: "Save" }).click();
    await expect(input).toBeVisible();
    await expect(app.page.locator(".undo-toast")).toHaveCount(0);
  });

  test("the segment choice shows the active list type", async ({ app }) => {
    await app.listTitle.click();
    const active = app.page.getByRole("radio", { name: "Shopping list" });
    await expect(active).toHaveAttribute("aria-checked", "true");
    expect(await active.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe(rgb("#467191"));
    expect(await active.evaluate((element) => getComputedStyle(element).color)).toBe(rgb("#b0fdff"));
  });
});
