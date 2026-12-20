import { expect, test } from "@playwright/test";
import { buildSeed } from "./data";
import {
  caseId,
  clearCaseResult,
  diffScreenshots,
  imagePath,
  measureApp,
  newVisualContext,
  preparePage,
  seedApp,
  settle,
  shootApp,
  shootReference,
  simulateKeyboard,
  writeCaseResult,
  type CaseResult,
} from "./harness";
import { views } from "./views";
import { keyboardHeight, viewports, type ViewportId } from "./viewports";

// Brise visual comparison (on demand, not part of CI): renders every
// reference view and the matching app state at each viewport, diffs the two
// and writes the numbers to test-results/visual/ (see report.ts).
//
//   npm run test:visual -w apps/web
//   VISUAL_VIEWS=7,8 VISUAL_VIEWPORTS=390x844 npm run test:visual -w apps/web
//
// VISUAL_MODE=baseline additionally stores/compares the app screenshots as
// Playwright snapshots (toHaveScreenshot) — to be used for the *final* design.

// First line of the error without the terminal colour codes Playwright adds.
const ansi = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, "g");
const describeError = (error: unknown) => {
  const lines = (error instanceof Error ? error.message : String(error))
    .replace(ansi, "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const locator = lines.find((line) => line.startsWith("Locator:"));
  return [lines[0] ?? "unknown error", locator].filter(Boolean).join(" – ");
};

const selectedViews = process.env.VISUAL_VIEWS?.split(",").map((value) => Number(value.trim()));
const selectedViewports = process.env.VISUAL_VIEWPORTS?.split(",").map((value) => value.trim());
const baselineMode = process.env.VISUAL_MODE === "baseline";

for (const view of views) {
  if (selectedViews && !selectedViews.includes(view.index)) {
    continue;
  }
  for (const viewportId of view.viewports) {
    if (selectedViewports && !selectedViewports.includes(viewportId)) {
      continue;
    }
    const id = caseId(view.index, view.slug, viewportId);

    test(`${id} ${view.name}`, async ({ browser }) => {
      test.setTimeout(120_000);
      const base: Pick<CaseResult, "id" | "view" | "slug" | "name" | "viewport" | "note"> = {
        id,
        view: view.index,
        slug: view.slug,
        name: view.name,
        viewport: viewportId,
        note: view.note,
      };

      if (view.skip) {
        writeCaseResult({ ...base, status: "skipped", note: view.skip });
        test.skip(true, view.skip);
        return;
      }

      const keyboard = view.keyboard ? keyboardHeight : 0;

      // Reference first: it cannot fail because of app state.
      clearCaseResult(id);
      const referenceContext = await newVisualContext(browser, viewportId);
      try {
        await shootReference(referenceContext, view.index, id, { keyboard });
      } finally {
        await referenceContext.close();
      }

      const context = await newVisualContext(browser, viewportId, view.contextOptions);
      try {
        const { page, backend } = await preparePage(context, { suppressLanguageSuggestion: view.suppressLanguageSuggestion });
        const seed = buildSeed(view.data, view.list);
        try {
          await seedApp(page, seed, { markDeviceOnItems: view.markDeviceOnItems });
          await view.setup?.({ page, backend });
          if (keyboard) {
            await simulateKeyboard(page, keyboard);
          }
          await settle(page);
        } catch (error) {
          // Keep going with whatever state was reached: the screenshot is still
          // informative, and the report flags the case as "setup-failed".
          await shootApp(page, id);
          writeCaseResult({ ...base, status: "setup-failed", error: describeError(error) });
          // The test still passes (the report lists it), but the run output flags it.
          test.info().annotations.push({ type: "setup-failed", description: describeError(error) });
          return;
        }

        const measurements = await measureApp(page, keyboard);
        const appPath = await shootApp(page, id);
        const diff = diffScreenshots(appPath, imagePath("ref", id), imagePath("diff", id));
        writeCaseResult({ ...base, status: "compared", diff, measurements });

        if (baselineMode) {
          const { width, height } = viewports[viewportId satisfies ViewportId];
          expect(page.viewportSize()).toEqual({ width, height });
          await expect(page).toHaveScreenshot(`${id}.png`, { animations: "disabled", caret: "hide", maxDiffPixelRatio: 0.002 });
        }
      } finally {
        await context.close();
      }
    });
  }
}
