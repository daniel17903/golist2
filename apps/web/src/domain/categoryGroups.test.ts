import { describe, expect, it } from "vitest";
import { categoryOrderById } from "./categories";
import { groupItemsByCategory, resolveCategoryId } from "./categoryGroups";
import { sortItemsForList } from "./sort";
import type { Item } from "@golist/shared/domain/types";

const makeItem = (id: string, name: string, category: string, createdAt = 1): Item => ({
  id,
  listId: "list",
  name,
  iconName: "default",
  category,
  deleted: false,
  createdAt,
  updatedAt: createdAt,
});

describe("resolveCategoryId", () => {
  it("keeps every known category", () => {
    for (const categoryId of Object.keys(categoryOrderById)) {
      expect(resolveCategoryId(categoryId)).toBe(categoryId);
    }
  });

  it("maps unknown, empty and inherited property names to other", () => {
    expect(resolveCategoryId("fruits-and-more")).toBe("other");
    expect(resolveCategoryId("")).toBe("other");
    expect(resolveCategoryId(undefined)).toBe("other");
    expect(resolveCategoryId("constructor")).toBe("other");
  });
});

describe("groupItemsByCategory", () => {
  it("returns no groups for an empty list", () => {
    expect(groupItemsByCategory([])).toEqual([]);
  });

  it("creates one group per category in sort order and omits empty categories", () => {
    const sorted = sortItemsForList([
      makeItem("1", "Milch", "milkCheese"),
      makeItem("2", "Apfel", "fruitsVegetables"),
      makeItem("3", "Käse", "milkCheese"),
      makeItem("4", "Spülmittel", "household"),
      makeItem("5", "Banane", "fruitsVegetables"),
    ]);

    const groups = groupItemsByCategory(sorted);

    expect(groups.map((group) => group.categoryId)).toEqual(["fruitsVegetables", "milkCheese", "household"]);
    expect(groups.map((group) => group.items.map((item) => item.name))).toEqual([
      ["Apfel", "Banane"],
      ["Käse", "Milch"],
      ["Spülmittel"],
    ]);
  });

  it("preserves the item order: flattening the groups gives the sorted list back", () => {
    const sorted = sortItemsForList([
      makeItem("1", "b", "beverages", 3),
      makeItem("2", "a", "beverages", 2),
      makeItem("3", "x", "unknown-category", 1),
      makeItem("4", "c", "other", 4),
      makeItem("5", "d", "bread", 5),
    ]);

    const flattened = groupItemsByCategory(sorted).flatMap((group) => group.items);

    expect(flattened.map((item) => item.id)).toEqual(sorted.map((item) => item.id));
  });

  it("puts items with an unknown category under other, together with real other items", () => {
    const sorted = sortItemsForList([
      makeItem("1", "Zeitschrift", "mystery"),
      makeItem("2", "Sonstiges", "other"),
      makeItem("3", "Brot", "bread"),
      makeItem("4", "Agar", "another-mystery"),
    ]);

    const groups = groupItemsByCategory(sorted);

    expect(groups.map((group) => group.categoryId)).toEqual(["bread", "other"]);
    expect(groups[1].items.map((item) => item.id)).toEqual(["2", "4", "1"]);
  });

  it("keeps inherited property names in one other group after sorting", () => {
    const groups = groupItemsByCategory(
      sortItemsForList([
        makeItem("1", "a", "constructor"),
        makeItem("2", "b", "bread"),
        makeItem("3", "c", "toString"),
        makeItem("4", "d", "other"),
      ]),
    );

    expect(groups.map((group) => group.categoryId)).toEqual(["bread", "other"]);
    expect(groups[1].items).toHaveLength(3);
  });

  it("uses a single other group when only unknown categories exist", () => {
    const groups = groupItemsByCategory(sortItemsForList([makeItem("1", "a", "x"), makeItem("2", "b", "y")]));

    expect(groups).toHaveLength(1);
    expect(groups[0].categoryId).toBe("other");
    expect(groups[0].items).toHaveLength(2);
  });

  it("does not mutate its input", () => {
    const sorted = [makeItem("1", "a", "bread"), makeItem("2", "b", "bread")];
    const copy = [...sorted];
    groupItemsByCategory(sorted);
    expect(sorted).toEqual(copy);
  });
});
