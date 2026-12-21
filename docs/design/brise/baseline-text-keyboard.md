# Baseline before the redesign: text visibility, tile geometry, keyboard behaviour

Measured on `main` (b030779) with the regression specs of this change
(`apps/web/e2e/layout-regression.spec.ts`, `apps/web/e2e/keyboard.spec.ts`). The redesign must keep every
value that is not listed under "Problems found" at least as good as below; the specs enforce it.

How it was measured

- Real Chromium (Playwright), UI language English, item names in de/en/es as plain data.
- Text metrics use a bundled Inter subset (`apps/web/e2e/fixtures/Inter-subset.woff2`) registered as the `Inter`
  family, because the app's font stack starts with `Inter` but does not ship it. Numbers are therefore the same on
  every machine, but differ slightly from a phone's system font (SF Pro / Roboto).
- "Painted characters" = non-whitespace characters that are not clipped by an `overflow: hidden` ancestor and not
  replaced by an ellipsis (per-character `Range` rects). "Lines" = distinct line positions of the painted text.
- The keyboard is **simulated**: `window.visualViewport` is replaced by a controllable fake (`height` shrinks by the
  keyboard height, `offsetTop` = how far the browser scrolled the visual viewport, `resize`/`scroll` events). This
  shows how the app reacts to that signal; it is not a real iOS/Android keyboard.
- Test data: 17 names (short, medium, long compounds in de/en/es) plus 9 quantity cases (`2 Packungen`, `500 g`,
  `3 große Flaschen`, `1,5 kg festkochend`, and long-name + quantity combinations). The recorded per-viewport values
  are in `apps/web/e2e/fixtures/text-visibility-baseline.json`.

## Item tiles (shopping list)

| Viewport | Tile (w x h) | Icon | Name / quantity font | Name lines needed | Overflow |
| --- | --- | --- | --- | --- | --- |
| 320x568 | 110 x 110 | 56px | 15px / 13px | 1-2 | **body 352px > 320px, third column cut off** |
| 360x780 | 110 x 110 | 56px | 15px / 13px | 1-2 | none (tiles end at 352px) |
| 375x667 | 114.3 x 114.3 | 56px | 15px / 13px | 1-2 | none |
| 390x844 | 119.3 x 119.3 | 56px | 15px / 13px | 1-2 | none |
| 412x915 | 126.7 x 126.7 | 56px | 15px / 13px | 1-2 | none |
| 430x932 | 125 x 125 | 64px | 15px / 13px | 1-2 | none |
| 844x390 landscape | 125 x 125 | 64px | 15px / 13px | 1-2 | none |
| 820x1180 tablet | 125 x 125 | 64px | 15px / 13px | 1-2 | none |
| 1280x800 desktop | 125 x 125 | 64px | 15px / 13px | 1-2 | none |

- Every test name (up to `Schokoladenpuddingpulver`, 24 characters) is painted completely in at most two lines at
  every viewport; no name is clipped to one line.
- Quantities are one line (`white-space: nowrap`). At 320px and 360px `1,5 kg festkochend` is cut by the ellipsis to
  13 of 16 characters; everything else is complete.
- At 320px and 360px (110px tiles) the name box is squeezed to 1.78 lines when a two-line name shares the tile with a
  quantity (5 of the 9 quantity cases, e.g. `Desinfektionsmittel` + `3 große Flaschen`): the bottom of the second
  line is clipped (issue #401). From 375px on there is room.
- Name, quantity and icon never overlap and stay inside the tile; tiles never overlap each other.

## Suggestion tiles in the add dialog (`.item-card--dialog`)

Icons are `clamp(42px, 16vw, 60px)` (not 56/64px). Tiles are 3 per row; the width follows the dialog (about 77px at
320px, about 130px at 1280px). Painted characters of the longest suggested names:

| Name | Chars | 320px | 375px | 1280px |
| --- | --- | --- | --- | --- |
| `Rindfleischsuppeneinlage` | 24 | 16 | 21 | 24 |
| `Schokoladenpuddingpulver` | 24 | 14 | 19 | 24 |
| `Mantequilla de cacahuete` | 22 (2 words) | 13 | 13 | 22 |
| `Desinfektionsmittel` | 19 | 19 | 19 | 19 |
| `Espinacas congeladas` | 19 | 16 | 19 | 19 |

So the suggestion tiles already cut long names noticeably on narrow phones; the baseline records these counts and
the redesign must not show fewer characters. Typed previews (`Tea 2 packs`, `Tea 500 g`, `Tea 3 bottles`,
`Tea 1.5 kg`, `Potatoes 1.5 kg waxy`) show their quantity completely.

## Todo rows

The title is one line with an ellipsis (`white-space: nowrap`); due date, assignee and recurrence icon sit below it
and are always complete. No row overlaps another and none overflows its box at any viewport.

| Title (non-space characters) | 320 | 360 | 375 | 390 | 412 | 430 |
| --- | --- | --- | --- | --- | --- | --- |
| `Kinderzimmer aufräumen, Spielzeug sortieren und danach gründlich Staubsaugen` (69) | 23 | 28 | 30 | 31 | 34 | 36 |
| `Llamar al fontanero para reparar el grifo de la cocina antes del viernes` (60) | 24 | 28 | 30 | 32 | 35 | 36 |
| `Schedule the dentist appointment for the whole family for next quarter` (60) | 24 | 28 | 30 | 32 | 34 | 35 |
| `Rindfleischsuppeneinlage und Schokoladenpuddingpulver besorgen` (59) | 25 | 29 | 30 | 32 | 35 | 36 |

(Landscape, tablet and desktop show all characters; at 430px the titles are still cut after 35-36 characters.)

## Keyboard behaviour (simulated), add item dialog with 12 suggestions

Layout viewport height stays `innerHeight`; `inset` is `--keyboard-inset`; "area" is the visible area
`[offsetTop, offsetTop + height]`; all values are CSS px in layout-viewport coordinates.

| Viewport / keyboard | offsetTop | inset | area | input | panel | one scroll area | last suggestion | panel after closing |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 320x568 / 260 | 0 | 260 | 0-308 | 76-116 | 60-320 (**12 below**) | yes (`.modal__grid`) | 192-304, reachable | 60-570 |
| 320x568 / 260 | 80 | 180 | 80-388 | 76-116 (**above area**) | 60-400 (**12 below**) | yes | 268-380, reachable | 60-570 |
| 375x667 / 300 | 0 | 300 | 0-367 | 76-116 | 60-379 (**12 below**) | yes | 251-363, reachable | 60-570 |
| 375x667 / 300 | 90 | 210 | 90-457 | 76-116 (**above area**) | 60-469 (**12 below**) | yes | 337-449, reachable | 60-570 |
| 390x844 / 336 | 0 | 336 | 0-508 | 76-116 | 60-520 (**12 below**) | yes | 392-504, reachable | 60-570 |
| 390x844 / 336 | 120 | 216 | 120-628 | 76-116 (**above area**) | 60-570 | yes | 438-550, reachable | 60-570 |
| 430x932 / 336 | 0 | 336 | 0-596 | 76-116 | 60-570 | yes | 433-554, reachable | 60-570 |
| 430x932 / 336 | 120 | 216 | 120-716 | 76-116 (**above area**) | 60-570 | yes | 433-554, reachable | 60-570 |
| 844x390 / 200 | 0 | 200 | 0-190 | 76-116 | 60-202 (**12 below**) | yes | 134-290 (**156px tile in a ~100px area, never fully visible**) | 60-402 (**12 below the 390px viewport, even without keyboard**) |
| 844x390 / 200 | 60 | 140 | 60-250 | 76-116 | 60-262 (**12 below**) | yes | same | same |

Verified as fine:

- `useKeyboardInset` sets `--keyboard-inset` to `innerHeight - visualViewport.height - offsetTop` and back to `0px`.
- Focus: right after the tap (same task, before any effect or animation frame) `document.activeElement` is the
  input, for the add-item dialog and the add-todo dialog (`flushSync` + `focusInput()` in `App.tsx`).
- Exactly one scroll area (`.modal__grid`) in the add dialog; the page behind it never scrolls.
- Closing the keyboard restores the dialog to its no-keyboard size and position.
- Todo add/edit dialogs (edit with recurrence expanded): the title input is focused and visible (offsetTop 0), every
  field and the Add/Save button can be scrolled into the visible area, at most one scroll area (`.modal`), the bottom
  edge stays inside the visible area and closing the keyboard restores the dialog. The top edge starts at y = -4 (#412).
- The page behind a dialog does not scroll: the app's scroll container is `body`; a wheel gesture over the free
  backdrop does not move it (checked for every scroll container outside the dialog).

## Problems found (all pre-existing)

Each is covered by `test.fail()` tests (one per viewport and issue, never bundled); remove the marker when the
redesign fixes the issue.

| Issue | Problem | Marked tests |
| --- | --- | --- |
| #400 | 3-column item grid is 352px wide, cut off at 320px | `no horizontal overflow @ 320x568` |
| #401 | 110px tiles (320/360px) squeeze the two-line name and the quantity line when both are present | `tile typography and geometry @ 320x568`, `@ 360x780` |
| #402 | Add dialog panel reaches 12px below the visible area (60px top padding vs `100svh - 48px` max-height) | `add item dialog @ ... [known issue #402]` (all keyboard cases except 430x932 without offset and 390x844 / 430x932 with offsetTop > 0) |
| #403 | Dialogs ignore `visualViewport.offsetTop`: panel top, add-item input and (at 390/430) the todo title can sit above the visible area | `add item dialog` @ 320/375/390/430 with offsetTop > 0, `todo dialogs` with offsetTop > 0 |
| #404 | 156px suggestion tiles are taller than the dialog's scroll area in landscape with keyboard | `add item dialog @ 844x390 [known issue #404]` |
| #412 | A todo dialog at max-height is centred with overflow: its top 4px lie above the screen (y = -4) with the keyboard open, at every viewport | `todo dialogs @ ... [known issue #412]` |

## Running and updating

```sh
npm run test:e2e -w apps/web -- layout-regression.spec.ts keyboard.spec.ts
# regenerate the text baseline (deliberately, e.g. when the test data changes; single worker!)
UPDATE_TEXT_BASELINE=1 npx playwright test e2e/layout-regression.spec.ts --workers=1
```
