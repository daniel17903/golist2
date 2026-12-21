import { berlinDateOf, calendarDaysBetween } from "@golist/shared/domain/berlin-time";
import type { Item } from "@golist/shared/domain/types";

// Open todos shown under due-date headings. "Today", "tomorrow" and
// "overdue" are Berlin calendar days (berlin-time.ts), the same on every device.

export type TodoGroupId = "overdue" | "today" | "tomorrow" | "later" | "none";

/** Display order of the groups. */
export const TODO_GROUP_ORDER: readonly TodoGroupId[] = ["overdue", "today", "tomorrow", "later", "none"];

export type TodoGroup = { id: TodoGroupId; items: Item[] };

/** The group a todo with this due date belongs to at the instant `now`. */
export const todoGroupOf = (dueDate: number | undefined, now = Date.now()): TodoGroupId => {
  if (dueDate === undefined) {
    return "none";
  }
  const diffDays = calendarDaysBetween(berlinDateOf(now), berlinDateOf(dueDate));
  if (diffDays < 0) { return "overdue"; }
  if (diffDays === 0) { return "today"; }
  if (diffDays === 1) { return "tomorrow"; }
  return "later";
};

/**
 * Splits todos into their due-date groups. Order inside a group is the order
 * of `items` (pass them through `sortTodoItems` first); empty groups are left out.
 */
export const groupTodos = (items: readonly Item[], now = Date.now()): TodoGroup[] => {
  const byGroup = new Map<TodoGroupId, Item[]>();
  for (const item of items) {
    const id = todoGroupOf(item.dueDate, now);
    const bucket = byGroup.get(id);
    if (bucket) {
      bucket.push(item);
    } else {
      byGroup.set(id, [item]);
    }
  }
  return TODO_GROUP_ORDER.flatMap((id) => {
    const groupItems = byGroup.get(id);
    return groupItems ? [{ id, items: groupItems }] : [];
  });
};

/**
 * Only "overdue" and "later" rows show their date: the heading of "today" and
 * "tomorrow" already says it, and "none" has no date.
 */
export const groupShowsDueDate = (id: TodoGroupId): boolean => id === "overdue" || id === "later";
