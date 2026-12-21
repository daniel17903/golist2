# E2E fixtures

- `Inter-subset.woff2` – Latin subset (U+0020–00FF, a few punctuation marks) of the variable
  [Inter](https://rsms.me/inter/) font (SIL Open Font License 1.1, © The Inter Project Authors; license text in `OFL.txt`).
  `e2e/support/layout.ts` registers it as the `Inter` family so text measurements in the layout and
  keyboard specs do not depend on the fonts installed on the machine that runs the tests (the app's
  font stack starts with `Inter` but does not ship the font itself).
- `text-visibility-baseline.json` – measured text visibility of item tiles / suggestions per viewport
  (see `layout-regression.spec.ts`). Regenerate with
  `UPDATE_TEXT_BASELINE=1 npx playwright test e2e/layout-regression.spec.ts --workers=1`.
