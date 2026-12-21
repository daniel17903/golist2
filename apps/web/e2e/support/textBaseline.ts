import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

// Baseline of how much text the CURRENT design shows (see layout-regression.spec.ts).
// A redesign may change the look, but must never show less text than recorded here.
//
//   UPDATE_TEXT_BASELINE=1 npx playwright test e2e/layout-regression.spec.ts --workers=1
//
// regenerates the file (only do that deliberately, e.g. when the test data changes).

export const baselinePath = resolve(import.meta.dirname, "../fixtures/text-visibility-baseline.json");

export const updatingBaseline = process.env.UPDATE_TEXT_BASELINE === "1";

export type BaselineEntry = {
  /** Painted characters of the name/title (whitespace not counted). */
  chars: number;
  /** Painted lines of the name/title (informational, not asserted: fewer lines can mean the text fits better). */
  lines: number;
  /** Painted characters of the quantity, when the entry has one. */
  quantityChars?: number;
};

type BaselineFile = Record<string, Record<string, Record<string, BaselineEntry>>>;

const read = (): BaselineFile => {
  const parsed: BaselineFile = existsSync(baselinePath) ? JSON.parse(readFileSync(baselinePath, "utf8")) : {};
  return parsed;
};

const sortKeys = <T>(value: Record<string, T>): Record<string, T> =>
  Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)));

let cached: BaselineFile | undefined;

export const baselineFor = (section: string, viewport: string): Record<string, BaselineEntry> | undefined => {
  cached ??= read();
  return cached[section]?.[viewport];
};

// Synchronous read-modify-write; run the update with --workers=1.
export const recordBaseline = (section: string, viewport: string, entries: Record<string, BaselineEntry>) => {
  const file = read();
  file[section] = sortKeys({ ...file[section], [viewport]: sortKeys(entries) });
  writeFileSync(baselinePath, `${JSON.stringify(sortKeys(file), null, 2)}\n`);
};
