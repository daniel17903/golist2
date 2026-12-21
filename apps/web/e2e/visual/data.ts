import { randomUUID } from "node:crypto";
import { addCalendarDays, berlinDateOf, berlinMidnight } from "@golist/shared/domain/berlin-time";
import { getCategoryAndIconForItemName } from "@golist/shared/domain/item-category-mapping";
import type { Item, List } from "@golist/shared/domain/types";

// The visual comparison renders the app with exactly the sample data of the
// Brise reference (docs/design/brise/brise-reference.html). "Now" is fixed to
// Sunday 2026-12-20, 10:00 Berlin time (the date shown in the reference) via
// page.clock.setFixedTime, so due dates and "updated 5 min ago" labels match.
export const fixedNow = Date.parse("2026-12-20T10:00:00+01:00");

const minute = 60_000;
const hour = 60 * minute;
const day = 24 * hour;

export const listNames = {
  shopping: "Einkaufsliste",
  todo: "Haushalt",
  market: "Wochenmarkt",
  vacation: "Urlaub",
} as const;

export type ListKey = keyof typeof listNames;

export type DataVariant = {
  // How many "bought before" names the add dialog suggests (reference: 6 in
  // views 8/10, 12 in the keyboard view 34).
  suggestions?: 6 | 12;
  // Wide layouts (iPad/desktop) show six more articles in the first category.
  wideExtras?: boolean;
  // Starts the shopping list empty ("Leere Einkaufsliste").
  emptyShopping?: boolean;
  // Starts the todo list without open todos ("Alles erledigt").
  emptyTodo?: boolean;
  // Adds completed todos / purchase history for the two statistics views.
  stats?: boolean;
  // Adds two English items (category "other") so the language suggestion appears.
  languageSuggestion?: boolean;
};

export type SeedData = {
  lists: List[];
  items: Item[];
  activeListId: string;
  // golist.listLastUsedAt: orders the lists drawer.
  listLastUsedAt: Record<string, number>;
  listIds: Record<ListKey, string>;
};

const dayOffset = (days: number) => berlinMidnight(addCalendarDays(berlinDateOf(fixedNow), days));

const shoppingRows: ReadonlyArray<readonly [name: string, quantity?: string]> = [
  ["Äpfel", "1 kg"],
  ["Bio-Bananen", "1 Bund"],
  ["Karotten", "500 g"],
  ["Milch", "2×"],
  ["Sahne", "200 ml"],
  ["Käse"],
  ["Brot"],
  ["Nudeln"],
  ["Kaffee", "2 Packungen"],
];

// The reference draws a bottle for Milch and a cream tub for Sahne; the icon mapping
// (item-category-mapping.ts) currently picks tetrapack / cup. The seed uses the
// reference's icons so the diff measures layout and colour, not this icon choice.
const referenceIcons: Record<string, string> = { Milch: "bottle", Sahne: "cream" };

const extraNames = ["Avocado", "Gurke", "Zitronen", "Zwiebeln", "Paprika", "Kartoffeln"] as const;
const moreSuggestionNames = ["Tomaten", "Joghurt", "Butter", "Eier", "Reis", "Salat"] as const;

const weekly = JSON.stringify({ every: 1, unit: "week", anchor: "from_due_date" });
const biweekly = JSON.stringify({ every: 2, unit: "week", anchor: "from_due_date" });

type TodoRow = {
  title: string;
  dueDays?: number;
  assignedTo: string;
  points: number;
  recurrence?: string;
  description?: string;
};

const todoRows: readonly TodoRow[] = [
  { title: "Altglas wegbringen", dueDays: -1, assignedTo: "Daniel", points: 2 },
  { title: "Pflanzen gießen", dueDays: 0, assignedTo: "Lea", points: 3, recurrence: weekly, description: "Auch die Kräuter auf dem Balkon" },
  { title: "Bad putzen", dueDays: 0, assignedTo: "Daniel", points: 5, recurrence: weekly },
  { title: "Paket abholen", dueDays: 1, assignedTo: "Lea", points: 2 },
  { title: "Bettwäsche wechseln", dueDays: 1, assignedTo: "Daniel", points: 4, recurrence: biweekly },
  { title: "Keller aufräumen", assignedTo: "Lea", points: 8 },
];

export const buildSeed = (variant: DataVariant = {}, active: "shopping" | "todo" = "shopping"): SeedData => {
  const listIds: Record<ListKey, string> = {
    shopping: randomUUID(),
    todo: randomUUID(),
    market: randomUUID(),
    vacation: randomUUID(),
  };
  // Age of each list's newest item = "Aktualisiert …" label in the drawer.
  const lastUpdate: Record<ListKey, number> = {
    shopping: fixedNow - 20_000,
    todo: fixedNow - 5 * minute,
    market: fixedNow - 2 * hour,
    vacation: fixedNow - 3 * day,
  };
  const lists: List[] = [
    { id: listIds.shopping, name: listNames.shopping, listType: "shopping", createdAt: fixedNow - 40 * day, updatedAt: lastUpdate.shopping },
    { id: listIds.todo, name: listNames.todo, listType: "todo", createdAt: fixedNow - 39 * day, updatedAt: lastUpdate.todo },
    { id: listIds.market, name: listNames.market, listType: "shopping", createdAt: fixedNow - 38 * day, updatedAt: lastUpdate.market },
    { id: listIds.vacation, name: listNames.vacation, listType: "todo", createdAt: fixedNow - 37 * day, updatedAt: lastUpdate.vacation },
  ];

  const items: Item[] = [];
  const shoppingItem = (name: string, createdAt: number, updatedAt: number, extra: Partial<Item> = {}): Item => {
    const { category, iconName } = getCategoryAndIconForItemName(name, "de");
    return {
      id: randomUUID(),
      listId: listIds.shopping,
      name,
      iconName: referenceIcons[name] ?? iconName ?? "default",
      category: category ?? "other",
      deleted: false,
      createdAt,
      updatedAt,
      ...extra,
    };
  };

  if (!variant.emptyShopping) {
    shoppingRows.forEach(([name, quantityOrUnit], index) => {
      // Creation order = reference order (items sort by category first, then
      // by creation time).
      items.push(shoppingItem(name, fixedNow - 10 * day + index * minute, lastUpdate.shopping, quantityOrUnit ? { quantityOrUnit } : {}));
    });
  }

  // Purchase history: checked-off ("deleted") items feed the add dialog's
  // suggestions (ranked by frequency, then recency).
  const suggestionNames = [...extraNames, ...(variant.suggestions === 12 ? moreSuggestionNames : [])];
  suggestionNames.forEach((name, index) => {
    if (variant.wideExtras && extraNames.some((extra) => extra === name)) {
      items.push(shoppingItem(name, fixedNow - 9 * day + index * minute, lastUpdate.shopping - 1000));
    } else if (variant.suggestions) {
      items.push(shoppingItem(name, fixedNow - 9 * day + index * minute, fixedNow - 2 * day - index * minute, { deleted: true }));
    }
  });

  // Wochenmarkt / Urlaub only need to exist (and carry their "updated" age).
  items.push({
    id: randomUUID(),
    listId: listIds.market,
    name: "Tomaten",
    iconName: "round_fruit",
    category: "fruitsVegetables",
    deleted: false,
    createdAt: lastUpdate.market,
    updatedAt: lastUpdate.market,
  });
  items.push({
    id: randomUUID(),
    listId: listIds.vacation,
    name: "Koffer packen",
    iconName: "default",
    category: "other",
    deleted: false,
    createdAt: lastUpdate.vacation,
    updatedAt: lastUpdate.vacation,
    dueDate: dayOffset(30),
    points: 1,
  });

  if (!variant.emptyTodo) {
    todoRows.forEach((row, index) => {
      const createdAt = fixedNow - 7 * day + index * minute;
      items.push({
        id: randomUUID(),
        listId: listIds.todo,
        name: row.title,
        iconName: "default",
        category: "other",
        deleted: false,
        createdAt,
        updatedAt: lastUpdate.todo,
        assignedTo: row.assignedTo,
        points: row.points,
        ...(row.dueDays !== undefined ? { dueDate: dayOffset(row.dueDays) } : {}),
        ...(row.recurrence ? { recurrence: row.recurrence } : {}),
        ...(row.description ? { description: row.description } : {}),
      });
    });
  }

  if (variant.stats) {
    items.push(...statsHistory(listIds));
  }

  if (variant.languageSuggestion) {
    for (const [index, name] of ["Apples", "Bread"].entries()) {
      items.push(shoppingItem(name, fixedNow - 2 * day + index * minute, lastUpdate.shopping, { category: "other", iconName: "default" }));
    }
  }

  return {
    lists,
    items,
    activeListId: active === "todo" ? listIds.todo : listIds.shopping,
    listLastUsedAt: {
      [listIds.shopping]: fixedNow - 20_000,
      [listIds.todo]: fixedNow - 5 * minute,
      [listIds.market]: fixedNow - 2 * hour,
      [listIds.vacation]: fixedNow - 3 * day,
    },
    listIds,
  };
};

// Best-effort history for the statistics views (reference: 184 articles ever
// added, Milch 27× / Äpfel 21× / Brot 18× / Kaffee 12×; points per person for
// the todo statistics). The numbers are approximated, not exact.
const statsHistory = (listIds: Record<ListKey, string>): Item[] => {
  const history: Item[] = [];
  const top: ReadonlyArray<readonly [name: string, count: number, everyDays: number]> = [
    ["Milch", 26, 3],
    ["Äpfel", 20, 4],
    ["Brot", 17, 5],
    ["Kaffee", 11, 9],
  ];
  for (const [name, count, everyDays] of top) {
    const { category, iconName } = getCategoryAndIconForItemName(name, "de");
    for (let n = 0; n < count; n += 1) {
      const at = fixedNow - day - n * everyDays * day;
      history.push({
        id: randomUUID(),
        listId: listIds.shopping,
        name,
        iconName: iconName ?? "default",
        category: category ?? "other",
        deleted: true,
        createdAt: at - hour,
        updatedAt: at,
      });
    }
  }
  // 184 total = 9 open + 78-4 history of the top four + filler.
  const fillerCount = 184 - 9 - top.reduce((sum, [, count]) => sum + count, 0);
  for (let n = 0; n < fillerCount; n += 1) {
    history.push({
      id: randomUUID(),
      listId: listIds.shopping,
      name: `Artikel ${n + 1}`,
      iconName: "default",
      category: "other",
      deleted: true,
      createdAt: fixedNow - 60 * day - n * hour,
      updatedAt: fixedNow - 60 * day - n * hour + hour / 2,
    });
  }

  const mondayOffset = -6; // Sunday 2026-12-20: this week = Mon 14.12. – Sun 20.12.
  const completed = (title: string, person: string, points: number, dueDays: number | undefined, completedDays: number): Item => ({
    id: randomUUID(),
    listId: listIds.todo,
    name: title,
    iconName: "default",
    category: "other",
    deleted: false,
    createdAt: fixedNow - 90 * day,
    updatedAt: fixedNow - day,
    assignedTo: person,
    points,
    completedAt: dayOffset(completedDays) + 12 * hour,
    ...(dueDays !== undefined ? { dueDate: dayOffset(dueDays) } : {}),
  });
  // Last week (Mon 7.12. – Sun 13.12.): Lea 9 of 10 planned points, Daniel 8 of 10.
  history.push(completed("Lea letzte Woche", "Lea", 9, mondayOffset - 3, mondayOffset - 3));
  history.push(completed("Lea geplant", "Lea", 1, mondayOffset - 2, -60));
  history.push(completed("Daniel letzte Woche", "Daniel", 8, mondayOffset - 3, mondayOffset - 3));
  history.push(completed("Daniel geplant", "Daniel", 2, mondayOffset - 2, -60));
  // This week: Lea 6, Daniel 7 completed.
  history.push(completed("Lea diese Woche", "Lea", 6, mondayOffset + 1, mondayOffset + 1));
  history.push(completed("Daniel diese Woche", "Daniel", 7, mondayOffset + 1, mondayOffset + 1));
  // Overall: 124 / 108 points.
  history.push(completed("Lea gesamt", "Lea", 124 - 9 - 6 - 1, undefined, -45));
  history.push(completed("Daniel gesamt", "Daniel", 108 - 8 - 7 - 2, undefined, -45));
  return history;
};
