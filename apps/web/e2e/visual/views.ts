import { expect, type BrowserContextOptions, type Page } from "@playwright/test";
import type { DataVariant } from "./data";
import type { BackendSwitch } from "./harness";
import { desktopViewports, phoneAndLandscape, phoneViewports, tabletViewports, type ViewportId } from "./viewports";

// Mapping "reference view → app state" for the Brise visual comparison.
//
// `index` is the view number of docs/design/brise/brise-reference.html
// (?view=<index>). `setup` brings the seeded app (see data.ts) into the same
// state with the UI only (German labels; the harness forces the de locale).
// Later redesign PRs extend this file: when a screen changes its markup or
// labels, adjust the matching `setup`; when a screen becomes comparable, drop
// its `note`/`skip`.

export type ViewContext = { page: Page; backend: BackendSwitch };

export type ViewDefinition = {
  index: number;
  slug: string;
  // German name as shown in the reference's view picker.
  name: string;
  // Which list is active when the view starts.
  list: "shopping" | "todo";
  viewports: readonly ViewportId[];
  // App component(s) that render the view (also listed in brise-reference.md).
  components: string;
  data?: DataVariant;
  setup?: (context: ViewContext) => Promise<void>;
  // Simulate the mobile keyboard (px) after `setup`.
  keyboard?: boolean;
  contextOptions?: BrowserContextOptions;
  // Only the language-suggestion view (23) needs these: the suggestion is off by default, and the
  // seeded English items must look like they were added on this device.
  suppressLanguageSuggestion?: boolean;
  markDeviceOnItems?: string[];
  // Known limits of the comparison (data approximated, state not reproducible, ...).
  note?: string;
  // The state cannot be reproduced yet; recorded in the report, not compared.
  skip?: string;
};

// ---------------------------------------------------------------- helpers

const addButton = (page: Page) => page.getByRole("button", { name: "Eintrag hinzufügen" });
const listMenuButton = (page: Page) => page.getByRole("button", { name: "Listenmenü öffnen" });
const drawer = (page: Page) => page.locator("aside.drawer.drawer--open");

const openDrawer = async (page: Page) => {
  await listMenuButton(page).click();
  await expect(drawer(page)).toBeVisible();
  await page.waitForTimeout(450);
};

const itemCard = (page: Page, name: string) => page.getByRole("button", { name: new RegExp(`^${name}`) });

// Presses the card for longer than the app's long-press delay (600 ms). The
// card's position is read until it stops moving (FLIP/scroll animations), and
// the pointer goes to explicit coordinates, so a late layout shift cannot turn
// the long press into a short press on a neighbour.
const longPress = async (page: Page, target: ReturnType<typeof itemCard>) => {
  await target.scrollIntoViewIfNeeded();
  let previous = await target.boundingBox();
  for (let attempt = 0; attempt < 20; attempt += 1) {
    await page.waitForTimeout(100);
    const current = await target.boundingBox();
    if (current && previous && current.x === previous.x && current.y === previous.y) {
      previous = current;
      break;
    }
    previous = current;
  }
  if (!previous) {
    throw new Error("long-press target has no bounding box");
  }
  await page.mouse.move(previous.x + previous.width / 2, previous.y + previous.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(1000);
  await page.mouse.up();
};

const openSettings = async (page: Page) => {
  await openDrawer(page);
  await drawer(page).getByRole("button", { name: "Einstellungen" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
};

const openConnectors = async (page: Page) => {
  await openSettings(page);
  await page.getByRole("button", { name: "KI-Assistenten verbinden" }).click();
  await expect(page.getByRole("heading", { name: "KI-Assistenten" })).toBeVisible();
};

const addConnector = async (page: Page, name: string) => {
  await page.getByRole("button", { name: "Hinzufügen", exact: true }).click();
  await page.getByRole("textbox", { name: "Name", exact: true }).fill(name);
  await page.getByRole("radio", { name: "Nur diese Listen:" }).check();
  await page.getByRole("checkbox", { name: "Einkaufsliste" }).check();
  await page.getByRole("checkbox", { name: "Haushalt" }).check();
};

const createConnectorUrl = async (page: Page) => {
  await page.getByRole("button", { name: "URL erstellen" }).click();
  await expect(page.getByLabel("Connector-URL")).toHaveValue(/\/v1\/mcp\//);
};

const fillTodoForm = async (page: Page) => {
  await page.getByLabel("Titel").fill("Fenster putzen");
  await page.getByLabel("Fälligkeitsdatum").fill("2026-12-20");
  await page.getByLabel("Zugewiesen an").fill("Lea");
  await page.getByLabel("Beschreibung").fill("Wohnzimmer und Küche");
  await page.getByLabel("Punkte").fill("5");
};

const iphoneUserAgent =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";

const stateViews = phoneAndLandscape;

// ---------------------------------------------------------------- the views

export const views: readonly ViewDefinition[] = [
  { index: 0, slug: "aufgabenliste", name: "Aufgabenliste", list: "todo", viewports: stateViews, components: "App → TodoList (todo-item rows), AppHeader, BottomBar" },
  {
    index: 1,
    slug: "aufgabe-hinzufuegen",
    name: "Aufgabe hinzufügen",
    list: "todo",
    viewports: phoneViewports,
    components: "TodoFormModal (mode add), useTodoDialog",
    setup: async ({ page }) => {
      await addButton(page).click();
      await expect(page.getByRole("heading", { name: "Aufgabe hinzufügen" })).toBeVisible();
      await fillTodoForm(page);
    },
  },
  {
    index: 2,
    slug: "aufgabe-bearbeiten",
    name: "Aufgabe bearbeiten",
    list: "todo",
    viewports: phoneViewports,
    components: "TodoFormModal (mode edit), useTodoDialog",
    setup: async ({ page }) => {
      await longPress(page, itemCard(page, "Pflanzen gießen"));
      await expect(page.getByRole("heading", { name: "Aufgabe bearbeiten" })).toBeVisible();
    },
  },
  {
    index: 3,
    slug: "wiederholung",
    name: "Wiederholung",
    list: "todo",
    viewports: phoneViewports,
    components: "TodoFormModal → RecurrenceInput",
    note: "The reference shows a reduced form; the app shows the full form scrolled to the recurrence block.",
    setup: async ({ page }) => {
      await longPress(page, itemCard(page, "Pflanzen gießen"));
      await expect(page.getByRole("heading", { name: "Aufgabe bearbeiten" })).toBeVisible();
      await page.getByLabel("Wiederholungsintervall").scrollIntoViewIfNeeded();
    },
  },
  {
    index: 4,
    slug: "aufgabenstatistik",
    name: "Aufgabenstatistik",
    list: "todo",
    viewports: phoneViewports,
    data: { stats: true },
    components: "TodoStatsModal (opened from AppHeader's stats button)",
    note: "Seeded points approximate the reference numbers; they are not exact.",
    setup: async ({ page }) => {
      await page.getByRole("button", { name: "Listenstatistiken öffnen" }).click();
      await expect(page.getByRole("heading", { name: "Listenstatistik" })).toBeVisible();
    },
  },
  {
    index: 5,
    slug: "aufgabe-erledigt",
    name: "Aufgabe erledigt",
    list: "todo",
    viewports: phoneViewports,
    components: "TodoList + ToastStacks (undo toast, item exit animation)",
    setup: async ({ page }) => {
      const row = itemCard(page, "Altglas wegbringen");
      await row.click();
      await expect(row).toHaveCount(0);
      await expect(page.getByText("„Altglas wegbringen“ erledigt.")).toBeVisible();
    },
  },
  { index: 6, slug: "alles-erledigt", name: "Alles erledigt", list: "todo", viewports: phoneViewports, data: { emptyTodo: true }, components: "TodoList empty state (todo-list__empty)" },
  { index: 7, slug: "einkaufsliste", name: "Einkaufsliste", list: "shopping", viewports: stateViews, components: "App → ItemGrid / ItemCard, AppHeader, BottomBar" },
  {
    index: 8,
    slug: "artikel-hinzufuegen",
    name: "Artikel hinzufügen",
    list: "shopping",
    viewports: stateViews,
    data: { suggestions: 6 },
    components: "AddItemDialog (suggestion cards), useAddItemDialog",
    setup: async ({ page }) => {
      await addButton(page).click();
      await expect(page.getByRole("textbox", { name: "Eintragsname" })).toBeVisible();
    },
  },
  {
    index: 9,
    slug: "artikel-bearbeiten",
    name: "Artikel bearbeiten",
    list: "shopping",
    viewports: phoneViewports,
    components: "EditItemModal, useEditItemDialog",
    setup: async ({ page }) => {
      await longPress(page, itemCard(page, "Äpfel"));
      await expect(page.getByRole("heading", { name: "Eintrag bearbeiten" })).toBeVisible();
    },
  },
  {
    index: 10,
    slug: "doppelter-artikel",
    name: "Doppelter Artikel",
    list: "shopping",
    viewports: phoneViewports,
    data: { suggestions: 6 },
    components: "AddItemDialog (DuplicatePreviewCard)",
    setup: async ({ page }) => {
      await addButton(page).click();
      await page.getByRole("textbox", { name: "Eintragsname" }).fill("Äpfel 1 kg");
      await expect(page.locator(".item-card--duplicate")).toBeVisible();
    },
  },
  {
    index: 11,
    slug: "einkaufsstatistik",
    name: "Einkaufsstatistik",
    list: "shopping",
    viewports: phoneViewports,
    data: { stats: true },
    components: "ListStatsModal (opened from AppHeader's stats button)",
    note: "Purchase history approximates the reference numbers (184 / 9 / Milch 27× …); not exact.",
    setup: async ({ page }) => {
      await page.getByRole("button", { name: "Listenstatistiken öffnen" }).click();
      await expect(page.getByRole("heading", { name: "Listenstatistik" })).toBeVisible();
    },
  },
  {
    index: 12,
    slug: "artikel-geloescht",
    name: "Artikel gelöscht",
    list: "shopping",
    viewports: phoneViewports,
    components: "ItemGrid (exit animation) + ToastStacks (undo toast)",
    setup: async ({ page }) => {
      const card = itemCard(page, "Äpfel");
      await card.click();
      await expect(card).toHaveCount(0);
      await expect(page.getByText("„Äpfel“ gelöscht.")).toBeVisible();
    },
  },
  { index: 13, slug: "leere-einkaufsliste", name: "Leere Einkaufsliste", list: "shopping", viewports: phoneViewports, data: { emptyShopping: true }, components: "App → ItemGrid with no items" },
  {
    index: 14,
    slug: "meine-listen",
    name: "Meine Listen",
    list: "shopping",
    viewports: stateViews,
    components: "ListsDrawer",
    setup: async ({ page }) => openDrawer(page),
  },
  {
    index: 15,
    slug: "neue-liste",
    name: "Neue Liste",
    list: "shopping",
    viewports: phoneViewports,
    components: "CreateListModal (+ ListTypeToggle), useCreateListDialog",
    setup: async ({ page }) => {
      await openDrawer(page);
      await drawer(page).getByRole("button", { name: "Neue Liste erstellen" }).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog.getByRole("heading", { name: "Neue Liste erstellen" })).toBeVisible();
      await dialog.getByRole("textbox", { name: "Name" }).fill("Wochenende");
      await dialog.getByRole("radio", { name: "Aufgabenliste" }).click();
    },
  },
  {
    index: 16,
    slug: "umbenennen-typ",
    name: "Umbenennen & Typ",
    list: "shopping",
    viewports: phoneViewports,
    components: "AppHeader rename mode (title-edit) + ListTypeToggle",
    setup: async ({ page }) => {
      await page.getByRole("button", { name: "Listenname bearbeiten" }).click();
      await expect(page.getByRole("radiogroup", { name: "Listentyp" })).toBeVisible();
    },
  },
  {
    index: 17,
    slug: "loeschen-bestaetigen",
    name: "Löschen bestätigen",
    list: "shopping",
    viewports: phoneViewports,
    components: "ListsDrawer (drawer__delete--confirm, drawer__delete-hint)",
    setup: async ({ page }) => {
      await openDrawer(page);
      await drawer(page).getByRole("button", { name: "Löschen: Urlaub" }).click();
      await expect(drawer(page).getByRole("button", { name: "Löschen bestätigen: Urlaub" })).toBeVisible();
    },
  },
  {
    index: 18,
    slug: "liste-beitreten",
    name: "Liste beitreten",
    list: "shopping",
    viewports: phoneViewports,
    components: "JoinListModal, useJoinListDialog",
    setup: async ({ page }) => {
      await openDrawer(page);
      await drawer(page).getByRole("button", { name: "Liste beitreten" }).click();
      await expect(page.getByRole("dialog").getByRole("heading", { name: "Geteilter Liste beitreten" })).toBeVisible();
    },
  },
  {
    index: 19,
    slug: "ios-einladung",
    name: "Einladung auf iOS",
    list: "shopping",
    viewports: phoneViewports,
    components: "InviteLandingModal (iOS browser tab), useInviteLanding",
    contextOptions: { userAgent: iphoneUserAgent },
    setup: async ({ page }) => {
      await page.goto("/?shareToken=0b6f2c1e-4b8a-4f3e-9c2d-7a1b2c3d4e5f");
      await expect(page.getByRole("dialog").getByRole("heading", { name: "Geteilter Liste beitreten" })).toBeVisible();
    },
  },
  {
    index: 20,
    slug: "link-geteilt",
    name: "Link geteilt",
    list: "shopping",
    viewports: phoneViewports,
    components: "BottomBar share button + useShareList + ToastStacks (app toast)",
    setup: async ({ page }) => {
      await page.getByRole("button", { name: "Liste teilen" }).click();
      await expect(page.getByText("Teilen-Link wurde in die Zwischenablage kopiert.")).toBeVisible();
    },
  },
  {
    index: 21,
    slug: "offline",
    name: "Offline",
    list: "shopping",
    viewports: phoneViewports,
    components: "BottomBar offline badge (connection-badge + tooltip), ToastStacks",
    note: "The reference shows a toast-like note; the app shows a badge with a tooltip in the bottom bar.",
    setup: async ({ page, backend }) => {
      await backend.disconnect(page);
      const badge = page.getByRole("button", { name: /^Backend Status: offline/ });
      await expect(badge).toBeVisible();
      await badge.click();
    },
  },
  {
    index: 22,
    slug: "einstellungen",
    name: "Einstellungen",
    list: "shopping",
    viewports: phoneViewports,
    components: "SettingsModal",
    setup: async ({ page }) => openSettings(page),
  },
  {
    index: 23,
    slug: "sprachvorschlag",
    name: "Sprachvorschlag",
    list: "shopping",
    viewports: phoneViewports,
    components: "LanguageSuggestionModal, useLanguageSuggestion",
    note: "Two English items are seeded so the suggestion triggers; they also appear behind the dialog.",
    suppressLanguageSuggestion: false,
    data: { languageSuggestion: true },
    markDeviceOnItems: ["Apples", "Bread"],
    setup: async ({ page }) => {
      await expect(page.getByRole("dialog").getByRole("heading", { name: "Sprache der App wechseln?" })).toBeVisible();
    },
  },
  {
    index: 24,
    slug: "ki-assistenten",
    name: "KI-Assistenten",
    list: "shopping",
    viewports: phoneViewports,
    components: "AiConnectorsModal (list view)",
    setup: async ({ page }) => {
      await openConnectors(page);
      await addConnector(page, "ChatGPT");
      await createConnectorUrl(page);
      await page.getByRole("button", { name: "Fertig" }).click();
      await expect(page.getByTestId("ai-connector")).toContainText("ChatGPT");
    },
  },
  {
    index: 25,
    slug: "assistent-verbinden",
    name: "Assistent verbinden",
    list: "shopping",
    viewports: phoneViewports,
    components: "AiConnectorsModal (add form)",
    setup: async ({ page }) => {
      await openConnectors(page);
      await addConnector(page, "ChatGPT");
    },
  },
  {
    index: 26,
    slug: "verbindung-bearbeiten",
    name: "Verbindung bearbeiten",
    list: "shopping",
    viewports: phoneViewports,
    components: "AiConnectorsModal (edit form)",
    setup: async ({ page }) => {
      await openConnectors(page);
      await addConnector(page, "ChatGPT");
      await createConnectorUrl(page);
      await page.getByRole("button", { name: "Fertig" }).click();
      await page.getByTestId("ai-connector").getByRole("button", { name: "Bearbeiten" }).click();
      await expect(page.getByRole("heading", { name: "Verbindung bearbeiten" })).toBeVisible();
    },
  },
  {
    index: 27,
    slug: "connector-url",
    name: "Connector-URL",
    list: "shopping",
    viewports: phoneViewports,
    components: "AiConnectorsModal (URL view)",
    note: "The app shows the real (random) connector URL; the reference masks it.",
    setup: async ({ page }) => {
      await openConnectors(page);
      await addConnector(page, "ChatGPT");
      await createConnectorUrl(page);
    },
  },
  {
    index: 28,
    slug: "impressum",
    name: "Impressum",
    list: "shopping",
    viewports: phoneViewports,
    components: "LegalModal (imprint), ListsDrawer legal link",
    setup: async ({ page }) => {
      await openDrawer(page);
      await drawer(page).getByRole("button", { name: "Impressum" }).click();
      await expect(page.getByRole("dialog")).toBeVisible();
    },
  },
  {
    index: 29,
    slug: "datenschutz",
    name: "Datenschutz",
    list: "shopping",
    viewports: phoneViewports,
    components: "LegalModal (privacy), ListsDrawer legal link",
    setup: async ({ page }) => {
      await openDrawer(page);
      await drawer(page).getByRole("button", { name: "Datenschutz" }).click();
      await expect(page.getByRole("dialog")).toBeVisible();
    },
  },
  {
    index: 30,
    slug: "ipad-einkauf",
    name: "iPad · Einkauf",
    list: "shopping",
    viewports: tabletViewports,
    data: { wideExtras: true },
    components: "App layout ≥ 700px: ItemGrid with wider grid (no permanent list column)",
  },
  {
    index: 31,
    slug: "ipad-aufgaben",
    name: "iPad · Aufgaben",
    list: "todo",
    viewports: tabletViewports,
    components: "App layout ≥ 700px: TodoList (max-width rows)",
  },
  {
    index: 32,
    slug: "desktop-einkauf",
    name: "Desktop · Einkauf",
    list: "shopping",
    viewports: desktopViewports,
    data: { wideExtras: true },
    components: "App layout ≥ 1024px: permanent ListsDrawer column + ItemGrid, no menu button",
  },
  {
    index: 33,
    slug: "desktop-aufgaben",
    name: "Desktop · Aufgaben",
    list: "todo",
    viewports: desktopViewports,
    components: "App layout ≥ 1024px: permanent ListsDrawer column + TodoList",
  },
  {
    index: 34,
    slug: "artikel-tastatur",
    name: "Artikel hinzufügen – Tastatur offen",
    list: "shopping",
    viewports: phoneViewports,
    data: { suggestions: 12 },
    keyboard: true,
    components: "AddItemDialog + useKeyboardInset (--keyboard-inset)",
    note: "Keyboard is simulated (visualViewport override + grey area), not a real keyboard.",
    setup: async ({ page }) => {
      await addButton(page).click();
      await expect(page.getByRole("textbox", { name: "Eintragsname" })).toBeFocused();
    },
  },
  {
    index: 35,
    slug: "aufgabe-tastatur",
    name: "Aufgabe hinzufügen – Tastatur offen",
    list: "todo",
    viewports: phoneViewports,
    keyboard: true,
    components: "TodoFormModal (add) + useKeyboardInset",
    note: "Keyboard is simulated (visualViewport override + grey area), not a real keyboard.",
    setup: async ({ page }) => {
      await addButton(page).click();
      await expect(page.getByLabel("Titel")).toBeFocused();
      await page.getByLabel("Titel").fill("Fenster putzen");
    },
  },
];
