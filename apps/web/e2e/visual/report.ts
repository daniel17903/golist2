import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { caseId, dataDir, resultsDir, type CaseResult } from "./harness";
import { views } from "./views";
import { viewports } from "./viewports";

// Builds test-results/visual/report.json and report.md from the per-case
// result files (so partial re-runs update only the cases they ran).

const knownIds = new Set(views.flatMap((view) => view.viewports.map((viewportId) => caseId(view.index, view.slug, viewportId))));

const loadResults = (): CaseResult[] => {
  if (!existsSync(dataDir)) {
    return [];
  }
  return readdirSync(dataDir)
    .filter((file) => file.endsWith(".json"))
    .sort()
    .map((file): CaseResult => JSON.parse(readFileSync(resolve(dataDir, file), "utf8")))
    .filter((result) => knownIds.has(result.id));
};

const cell = (result: CaseResult | undefined) => {
  if (!result) {
    return "–";
  }
  if (result.status === "skipped") {
    return "skip";
  }
  if (result.status === "setup-failed" || !result.diff) {
    return "⚠ Setup";
  }
  const flags = [
    (result.measurements?.horizontalOverflow.length ?? 0) > 0 ? "↔" : "",
    (result.measurements?.clippedItemNames.length ?? 0) + (result.measurements?.clippedItemQuantities.length ?? 0) > 0 ? "✂" : "",
  ].join("");
  return `${result.diff.diffPercent.toFixed(1)} %${flags ? ` ${flags}` : ""}`;
};

export const buildReport = () => {
  const results = loadResults();
  const usedViewports = Object.values(viewports)
    .map((viewport) => viewport.id)
    .filter((id) => results.some((result) => result.viewport === id));

  const lines: string[] = [];
  lines.push("# Brise · visueller Vergleich App ↔ Referenz", "");
  lines.push(
    "Diff-Anteil = Anteil der Pixel, die pixelmatch (Schwelle 0,1) als verschieden meldet. `↔` horizontaler Überlauf, `✂` abgeschnittener Artikelname/-menge, `⚠ Setup` App-Zustand nicht erreicht.",
    "",
  );
  lines.push(`| # | Ansicht | ${usedViewports.join(" | ")} |`, `| --- | --- | ${usedViewports.map(() => "---").join(" | ")} |`);
  for (const view of views) {
    const row = usedViewports.map((viewportId) => {
      const found = results.find((result) => result.view === view.index && result.viewport === viewportId);
      return cell(found);
    });
    if (row.every((value) => value === "–")) {
      continue;
    }
    lines.push(`| ${view.index} | ${view.name} | ${row.join(" | ")} |`);
  }

  // Observations that repeat in many views (e.g. the 320px grid overflow sits
  // behind every dialog) are listed once with the affected views.
  const grouped = new Map<string, string[]>();
  const observe = (message: string, view: number) => {
    grouped.set(message, [...(grouped.get(message) ?? []), String(view)]);
  };
  for (const result of results) {
    const { measurements } = result;
    const where = result.viewport;
    if (result.status === "setup-failed") {
      observe(`${where}, ${result.name}: Zustand nicht erreicht – ${result.error ?? "unbekannt"}`, result.view);
    }
    if (!measurements) {
      continue;
    }
    if (measurements.horizontalOverflow.length > 0) {
      const worst = measurements.horizontalOverflow[0];
      observe(
        `${where}: horizontaler Überlauf – ${worst?.element} ragt ${worst?.overflowPx}px hinaus (scrollWidth ${measurements.documentScrollWidth} > ${measurements.viewportWidth})`,
        result.view,
      );
    }
    if (measurements.clippedItemNames.length > 0 || measurements.clippedItemQuantities.length > 0) {
      observe(
        `${where}: abgeschnitten – Namen: ${measurements.clippedItemNames.join(", ") || "–"}; Mengen: ${measurements.clippedItemQuantities.join(", ") || "–"}`,
        result.view,
      );
    }
    const dialog = measurements.dialog;
    if (dialog && (dialog.inputVisible === false || dialog.lastCardReachable === false || dialog.scrollContainers > 1 || dialog.top < 0 || dialog.bottom > dialog.visibleBottom + 1)) {
      const parts = [
        `Dialog Oberkante ${dialog.top}px, Unterkante ${dialog.bottom}px (sichtbar bis ${dialog.visibleBottom}px)`,
        dialog.inputVisible === null ? "" : `Eingabe sichtbar: ${String(dialog.inputVisible)}`,
        dialog.lastCardReachable === null ? "" : `letzter Vorschlag erreichbar: ${String(dialog.lastCardReachable)}`,
        `Scrollbereiche: ${dialog.scrollContainers}`,
      ].filter(Boolean);
      observe(`${where}, ${result.name}: ${parts.join(", ")}`, result.view);
    }
  }
  const observations = [...grouped].map(([message, affected]) => `- ${message} (Ansichten ${affected.join(", ")})`);
  lines.push("", "## Auffälligkeiten (gemessen)", "", ...(observations.length > 0 ? observations : ["Keine."]));
  lines.push("", `Bilder: \`${resolve(resultsDir, "app")}\`, \`…/ref\`, \`…/diff\` (je \`<view>-<slug>-<viewport>.png\`).`, "");

  writeFileSync(resolve(resultsDir, "report.json"), `${JSON.stringify(results, null, 2)}\n`);
  writeFileSync(resolve(resultsDir, "report.md"), lines.join("\n"));
  return lines.join("\n");
};
