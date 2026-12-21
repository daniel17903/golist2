import { buildReport } from "./report";

export default function globalTeardown() {
  buildReport();
  console.info("[visual] report written to apps/web/test-results/visual/report.md");
}
