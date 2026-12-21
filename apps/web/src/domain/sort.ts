import { categoryOrderById } from "./categories";
import type { Item } from "@golist/shared/domain/types";

// Own properties only, so a synced category like "constructor" sorts as unknown
// (like domain/categoryGroups.ts treats it) instead of producing a NaN order.
const categoryOrder = (category: string): number =>
  Object.hasOwn(categoryOrderById, category) ? categoryOrderById[category] : Number.POSITIVE_INFINITY;

export const sortItemsForList = (items: Item[]): Item[] => {
  return [...items].sort((a, b) => {
    const orderA = categoryOrder(a.category);
    const orderB = categoryOrder(b.category);

    if (orderA !== orderB) {
      return orderA - orderB;
    }

    const nameOrder = a.name.localeCompare(b.name, undefined, { sensitivity: "base" });

    if (nameOrder !== 0) {
      return nameOrder;
    }

    return a.createdAt - b.createdAt;
  });
};
