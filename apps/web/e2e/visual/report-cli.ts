import { buildReport } from "./report";

// Rebuilds test-results/visual/report.md from the existing per-case results.
buildReport();
console.info("[visual] report rebuilt: apps/web/test-results/visual/report.md");
