import { describe, expect, it } from "vitest";
import { getCategoryIdForItem, getItemIcon, getItemIconName, getListItemIcon } from "./categories";

describe("categories helpers", () => {
  it("returns the category for known items regardless of case", () => {
    expect(getCategoryIdForItem("  ApPlE  ", "en")).toBe("fruitsVegetables");
  });

  it("matches category and icon when the item name contains a matching word", () => {
    expect(getCategoryIdForItem("fresh apple slices", "en")).toBe("fruitsVegetables");
    expect(getItemIconName("fresh apple slices", "en")).toBe("apple");
  });

  it("prefers a match at the end when multiple words match", () => {
    expect(getCategoryIdForItem("apple bread", "en")).toBe("bread");
    expect(getItemIconName("apple bread", "en")).toBe("bread");
  });

  it("prefers the longest non-ending match when there are multiple matches and none at the end", () => {
    expect(getCategoryIdForItem("rosemary bread mix", "en")).toBe("spicesCanned");
    expect(getItemIconName("rosemary bread mix", "en")).toBe("herbs");
  });

  it("prefers the longest ending match when multiple endings match", () => {
    expect(getCategoryIdForItem("Reis", "de")).toBe("cereals");
    expect(getItemIconName("Reis", "de")).toBe("rice");
  });

  it("matches category and icon when matching names are concatenated", () => {
    expect(getCategoryIdForItem("applebread", "en")).toBe("bread");
    expect(getItemIconName("applebread", "en")).toBe("bread");
  });

  it("returns locale-aware icon names and categories", () => {
    expect(getItemIconName("apfel", "de")).toBe("apple");
    expect(getItemIcon("apfel", "de")).toBe("/icons/apple.svg");
    expect(getCategoryIdForItem("apfel", "de")).toBe("fruitsVegetables");
    expect(getCategoryIdForItem("apfel", "en")).toBeUndefined();
  });

  it("uses translated locale entries for spanish", () => {
    expect(getCategoryIdForItem("manzana", "es")).toBe("fruitsVegetables");
    expect(getItemIconName("manzana", "es")).toBe("apple");
    expect(getItemIcon("manzana", "es")).toBe("/icons/apple.svg");
  });


  it("maps lime terms to the same icon and category as lemon across locales", () => {
    expect(getCategoryIdForItem("zitrone", "de")).toBe("fruitsVegetables");
    expect(getItemIconName("zitrone", "de")).toBe("lemon");
    expect(getCategoryIdForItem("limette", "de")).toBe("fruitsVegetables");
    expect(getItemIconName("limette", "de")).toBe("lemon");
    expect(getCategoryIdForItem("limetten", "de")).toBe("fruitsVegetables");
    expect(getItemIconName("limetten", "de")).toBe("lemon");

    expect(getCategoryIdForItem("lemon", "en")).toBe("fruitsVegetables");
    expect(getItemIconName("lemon", "en")).toBe("lemon");
    expect(getCategoryIdForItem("lime", "en")).toBe("fruitsVegetables");
    expect(getItemIconName("lime", "en")).toBe("lemon");
    expect(getCategoryIdForItem("limes", "en")).toBe("fruitsVegetables");
    expect(getItemIconName("limes", "en")).toBe("lemon");

    expect(getCategoryIdForItem("limón", "es")).toBe("fruitsVegetables");
    expect(getItemIconName("limón", "es")).toBe("lemon");
    expect(getCategoryIdForItem("lima", "es")).toBe("fruitsVegetables");
    expect(getItemIconName("lima", "es")).toBe("lemon");
    expect(getCategoryIdForItem("limas", "es")).toBe("fruitsVegetables");
    expect(getItemIconName("limas", "es")).toBe("lemon");
  });

  it("maps rosemary to the same icon and category as herbs across locales", () => {
    expect(getCategoryIdForItem("kräuter", "de")).toBe("spicesCanned");
    expect(getItemIconName("kräuter", "de")).toBe("herbs");
    expect(getCategoryIdForItem("rosmarin", "de")).toBe("spicesCanned");
    expect(getItemIconName("rosmarin", "de")).toBe("herbs");
    expect(getCategoryIdForItem("thymian", "de")).toBe("spicesCanned");
    expect(getItemIconName("thymian", "de")).toBe("herbs");

    expect(getCategoryIdForItem("herbs", "en")).toBe("spicesCanned");
    expect(getItemIconName("herbs", "en")).toBe("herbs");
    expect(getCategoryIdForItem("rosemary", "en")).toBe("spicesCanned");
    expect(getItemIconName("rosemary", "en")).toBe("herbs");
    expect(getCategoryIdForItem("thyme", "en")).toBe("spicesCanned");
    expect(getItemIconName("thyme", "en")).toBe("herbs");

    expect(getCategoryIdForItem("hierbas", "es")).toBe("spicesCanned");
    expect(getItemIconName("hierbas", "es")).toBe("herbs");
    expect(getCategoryIdForItem("romero", "es")).toBe("spicesCanned");
    expect(getItemIconName("romero", "es")).toBe("herbs");
    expect(getCategoryIdForItem("tomillo", "es")).toBe("spicesCanned");
    expect(getItemIconName("tomillo", "es")).toBe("herbs");
  });

  it("maps granola to the box icon and household category across locales", () => {
    expect(getCategoryIdForItem("granola", "de")).toBe("household");
    expect(getItemIconName("granola", "de")).toBe("box");

    expect(getCategoryIdForItem("granola", "en")).toBe("household");
    expect(getItemIconName("granola", "en")).toBe("box");

    expect(getCategoryIdForItem("granola", "es")).toBe("household");
    expect(getItemIconName("granola", "es")).toBe("box");
  });

  it("renders list icons from stored icon names", () => {
    expect(getListItemIcon("banana")).toBe("/icons/banana.svg");
    expect(getListItemIcon("cream")).toBe("/icons/cream.svg");
  });

  it("falls back to the default icon when no match exists", () => {
    expect(getItemIcon("mystery item", "en")).toBe("/icons/default.svg");
    expect(getListItemIcon()).toBe("/icons/default.svg");
  });
});

describe("drinks", () => {
  it.each([
    ["de", ["Milch", "Hafermilch", "Apfelsaft", "Eistee", "Kakao", "Trinkjoghurt", "Joghurt-Drink", "Champagner"]],
    ["en", ["Milk", "Oat milk", "Orange juice", "Cocoa", "Drinking yogurt", "Champagne"]],
    ["es", ["Leche", "Leche de avena", "Zumo", "Cacao", "Batido"]],
  ] as const)("are categorized as beverages, not dairy (%s)", (language, names) => {
    for (const name of names) {
      expect(getCategoryIdForItem(name, language), name).toBe("beverages");
    }
  });
});

describe("non-drinks containing a drink name", () => {
  it.each([
    ["de", "Insektenspray", "household"],
    ["de", "Käsespezialität", "milkCheese"],
    ["de", "Milchschnitte", "sweetsSnacks"],
    ["en", "Milky Way", "sweetsSnacks"],
    ["es", "Batidora", "household"],
    ["es", "Dulce de leche", "milkCheese"],
  ] as const)("keeps %s %s out of beverages", (language, name, category) => {
    expect(getCategoryIdForItem(name, language)).toBe(category);
  });
});
