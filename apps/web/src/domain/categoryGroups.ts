import { categoryOrderById } from "./categories";
import type { Item } from "@golist/shared/domain/types";

export type CategoryGroup = {
  categoryId: string;
  items: Item[];
};

const fallbackCategoryId = "other";

// The category the list is sorted by is the item's stored `category` field
// (see domain/sort.ts). Anything the order table doesn't know sorts after
// every known category and is shown under "other".
export const resolveCategoryId = (category: string | undefined): string =>
  category !== undefined && Object.hasOwn(categoryOrderById, category) ? category : fallbackCategoryId;

// Splits an already sorted item list (sortItemsForList) into one group per
// category, for the section headings of the shopping list. Items keep their
// order, so flattening the groups gives the input back; categories without
// items produce no group. Unknown categories fall into the trailing "other"
// run, which they follow in the sort order anyway.
export const groupItemsByCategory = (sortedItems: readonly Item[]): CategoryGroup[] => {
  const groups: CategoryGroup[] = [];
  for (const item of sortedItems) {
    const categoryId = resolveCategoryId(item.category);
    const last = groups[groups.length - 1];
    if (last?.categoryId === categoryId) {
      last.items.push(item);
    } else {
      groups.push({ categoryId, items: [item] });
    }
  }
  return groups;
};
