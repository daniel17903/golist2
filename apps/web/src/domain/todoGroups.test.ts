import { describe, expect, it } from "vitest";
import { berlinMidnight } from "@golist/shared/domain/berlin-time";
import type { Item } from "@golist/shared/domain/types";
import { describeRecurrence } from "./recurrenceLabel";
import { groupShowsDueDate, groupTodos, todoGroupOf } from "./todoGroups";
import { sortTodoItems } from "./todoSort";

// These tests must pass in any device time zone; run them also with e.g.
// TZ=America/Los_Angeles and TZ=Pacific/Kiritimati. Instants are written as
// UTC ISO strings and due dates are Berlin midnights, never local-time Dates.
const at = (iso: string) => Date.parse(iso);
const due = (year: number, month: number, day: number) => berlinMidnight({ year, month, day });

const todo = (id: string, overrides: Partial<Item> = {}): Item => ({
  id,
  listId: "list-1",
  name: id,
  iconName: "default",
  category: "other",
  deleted: false,
  createdAt: 0,
  updatedAt: 0,
  ...overrides,
});

// Sunday 2026-12-20, 10:00 Berlin (winter time, UTC+1).
const now = at("2026-12-20T09:00:00Z");

describe("todoGroupOf", () => {
  it("sorts due dates into overdue, today, tomorrow and later by Berlin day", () => {
    expect(todoGroupOf(undefined, now)).toBe("none");
    expect(todoGroupOf(due(2026, 12, 19), now)).toBe("overdue");
    expect(todoGroupOf(due(2026, 12, 1), now)).toBe("overdue");
    expect(todoGroupOf(due(2026, 12, 20), now)).toBe("today");
    expect(todoGroupOf(due(2026, 12, 21), now)).toBe("tomorrow");
    expect(todoGroupOf(due(2026, 12, 22), now)).toBe("later");
    expect(todoGroupOf(due(2027, 3, 1), now)).toBe("later");
  });

  it("switches groups exactly at Berlin midnight, whatever the device time zone", () => {
    const dueToday = due(2026, 12, 20);
    // 23:59:59 Berlin on the 19th (22:59:59Z): the due day is tomorrow.
    expect(todoGroupOf(dueToday, at("2026-12-19T22:59:59Z"))).toBe("tomorrow");
    // 00:00:00 Berlin on the 20th (23:00:00Z): it is today.
    expect(todoGroupOf(dueToday, at("2026-12-19T23:00:00Z"))).toBe("today");
    // 23:59:59 Berlin on the 20th: still today; one second later: overdue.
    expect(todoGroupOf(dueToday, at("2026-12-20T22:59:59Z"))).toBe("today");
    expect(todoGroupOf(dueToday, at("2026-12-20T23:00:00Z"))).toBe("overdue");
  });

  it("uses the Berlin day, not the UTC day, in summer time (UTC+2)", () => {
    const dueToday = due(2026, 7, 15);
    // 01:00 Berlin on 15 July is 23:00Z on the 14th.
    expect(todoGroupOf(dueToday, at("2026-07-14T23:00:00Z"))).toBe("today");
    expect(todoGroupOf(dueToday, at("2026-07-14T21:59:59Z"))).toBe("tomorrow");
  });

  it("counts calendar days across the DST switches (23 and 25 hour days)", () => {
    // Berlin springs forward on 2026-03-29 (23-hour day).
    const beforeSwitch = at("2026-03-28T12:00:00Z");
    expect(todoGroupOf(due(2026, 3, 29), beforeSwitch)).toBe("tomorrow");
    expect(todoGroupOf(due(2026, 3, 30), beforeSwitch)).toBe("later");
    expect(todoGroupOf(due(2026, 3, 29), at("2026-03-29T10:00:00Z"))).toBe("today");
    expect(todoGroupOf(due(2026, 3, 29), at("2026-03-29T22:00:00Z"))).toBe("overdue");
    // Berlin falls back on 2026-10-25 (25-hour day): 23:30 Berlin is still the 25th.
    expect(todoGroupOf(due(2026, 10, 25), at("2026-10-25T22:30:00Z"))).toBe("today");
    expect(todoGroupOf(due(2026, 10, 25), at("2026-10-25T23:00:00Z"))).toBe("overdue");
    expect(todoGroupOf(due(2026, 10, 26), at("2026-10-23T22:00:00Z"))).toBe("later");
    expect(todoGroupOf(due(2026, 10, 26), at("2026-10-25T00:00:00Z"))).toBe("tomorrow");
  });

  it("treats a due date stored at another time of the day by its Berlin day", () => {
    expect(todoGroupOf(at("2026-12-20T20:00:00Z"), now)).toBe("today");
    expect(todoGroupOf(at("2026-12-19T23:30:00Z"), now)).toBe("today");
  });
});

describe("groupTodos", () => {
  it("returns the groups in display order, keeps the incoming order and drops empty groups", () => {
    const items = sortTodoItems([
      todo("none-b", { createdAt: 2 }),
      todo("later", { dueDate: due(2026, 12, 30) }),
      todo("today-b", { dueDate: due(2026, 12, 20), createdAt: 5 }),
      todo("overdue", { dueDate: due(2026, 12, 18) }),
      todo("none-a", { createdAt: 1 }),
      todo("today-a", { dueDate: due(2026, 12, 20), createdAt: 4 }),
    ]);
    expect(groupTodos(items, now).map((group) => [group.id, group.items.map((item) => item.id)])).toEqual([
      ["overdue", ["overdue"]],
      ["today", ["today-a", "today-b"]],
      ["later", ["later"]],
      ["none", ["none-a", "none-b"]],
    ]);
  });

  it("returns no groups without todos", () => {
    expect(groupTodos([], now)).toEqual([]);
  });

  it("puts a todo into the group of the new day when time passes midnight", () => {
    const items = [todo("a", { dueDate: due(2026, 12, 21) })];
    expect(groupTodos(items, at("2026-12-20T22:59:59Z"))[0]?.id).toBe("tomorrow");
    expect(groupTodos(items, at("2026-12-20T23:00:00Z"))[0]?.id).toBe("today");
  });
});

describe("groupShowsDueDate", () => {
  it("shows the date only in the overdue and later groups", () => {
    expect(groupShowsDueDate("overdue")).toBe(true);
    expect(groupShowsDueDate("later")).toBe(true);
    expect(groupShowsDueDate("today")).toBe(false);
    expect(groupShowsDueDate("tomorrow")).toBe(false);
    expect(groupShowsDueDate("none")).toBe(false);
  });
});

describe("describeRecurrence", () => {
  const t = (key: string, values?: Record<string, string | number>) =>
    values ? `${key}(${Object.values(values).join(",")})` : key;

  it("uses the singular key for every 1 and passes the count otherwise", () => {
    expect(describeRecurrence({ every: 1, unit: "week", anchor: "from_due_date" }, t)).toBe("todo.repeat.week.one");
    expect(describeRecurrence({ every: 1, unit: "day", anchor: "from_completion" }, t)).toBe("todo.repeat.day.one");
    expect(describeRecurrence({ every: 2, unit: "week", anchor: "from_due_date" }, t)).toBe("todo.repeat.week.many(2)");
    expect(describeRecurrence({ every: 3, unit: "month", weekday: "mon", anchor: "from_due_date" }, t)).toBe(
      "todo.repeat.month.many(3)",
    );
  });
});
