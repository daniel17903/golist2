# Agent notes for GoList PWA

## Repository layout (monorepo)
- `apps/web/` contains the existing React + TypeScript + Vite PWA.
- `apps/backend/` contains a Fastify + TypeScript backend scaffold with env validation, a `/health` endpoint, and local Docker Compose config (`apps/backend/docker-compose.yml`).
- `apps/api-spec/` holds `openapi.yaml`, the REST/WebSocket API spec (published as Redoc docs via its `Dockerfile`).
  `npm run lint -w apps/api-spec` lints it (Redocly `recommended-strict`, config in `redocly.yaml`);
  `apps/backend/src/openapi-spec.test.ts` fails when the registered Fastify routes and the spec's paths diverge, and
  the contract tests (`server.contract.test.ts`) validate every response against the spec's schemas
  (helpers in `apps/backend/src/test/openapi-spec.ts`).
- The backend also serves a remote **MCP server** (`/v1/mcp/{key}`) so AI assistants (Claude custom connectors,
  ChatGPT, ...) can read and edit lists; see `docs/mcp-server.md`.
- `docs/design/brise/` is the binding design reference for the Brise redesign: `brise-reference.md` (spec),
  `brise-reference.html` (36 reference views; `?view=<n>&chrome=0` renders one view full-viewport), `reference/` (the
  untouched Fjord originals, sha256 in `docs/design/brise/README.md`) and `baseline-current.md` (measured state before the redesign).
- `packages/shared/` contains shared domain code that can be reused by web and backend (types, sync hashing, item
  category mapping, Berlin time, recurrence).
- `apps/web/sim/` is the in-process multi-device sync simulation (real web store + sync client against the real backend); see `apps/web/sim/README.md`.
- `flake.nix` + `flake.lock` (repo root) define the Nix dev shell (Node 24, PostgreSQL, and on Linux the Chromium Playwright
  uses); see Quickstart.
- `scripts/` holds repo tooling: `agent-setup.sh` (container setup, also run by the Claude Code SessionStart hook in `.claude/`), `playwright-chromium.sh` (finds a usable Chromium when the pinned Playwright's build is missing), `local-postgres.sh` (throwaway local database), `verify.mjs` (runs the right checks), `playwright-lock.sh` + `with-playwright-lock.sh` (machine-wide lock for local Playwright runs, tests in `playwright-lock.test.mjs`; see "Playwright lock").
- `.claude/hooks/` holds Claude Code hooks: `session-start.sh` (runs `agent-setup.sh` in cloud sessions) and `pre-push-verify.sh` (a PreToolUse hook that blocks `git push` until `npm run verify:changed` passes; it sets `PLAYWRIGHT_CHROMIUM_EXECUTABLE` itself via `scripts/playwright-chromium.sh`, since hooks don't inherit the session env; push detection in `is-git-push.mjs`; tests: `node --test .claude/hooks/*.test.mjs scripts/playwright-lock.test.mjs`). It is registered in `.claude/settings.json` as `bash "$CLAUDE_PROJECT_DIR/.claude/hooks/….sh"` (NixOS has no `/bin/bash`, paths may contain spaces; the tests run exactly that string), and the settings also allowlist the routine check commands.
  Hook flow: (1) a Node-free, deliberately broad prefilter on the `command` field only (it contains the words `git` and `push`) lets everything else through without starting Node or Nix; (2) `is-git-push.mjs` decides, run with `node` or else through `nix develop` (flake.nix; delete-only pushes pass, empty classifier output blocks); (3) only when neither Node nor Nix exists, a structured text pattern (`git [global options] push`, option values as shell words with quotes/escapes) decides and blocks matching pushes (a quoted `git push` in a commit message matches too); (4) `npm run verify:changed` runs. Classification and verification share one 1500 s budget (`PRE_PUSH_VERIFY_TIMEOUT`, enforced with `timeout`/`gtimeout`), because Claude Code lets the command run when a hook times out (registered timeout 3300 s = lock wait cap + budget + slack): running out of budget blocks the push.
  Waiting for the Playwright lock is not part of that budget: when `verify:changed --needs-playwright` says `yes` (anything but a clear `no` counts as yes), the hook takes the lock **before** the verify budget starts, pushes the deadline back by the time it waited, runs `verify:changed` with fd 9 closed and `GOLIST_PLAYWRIGHT_LOCK_HELD_BY` set (so `test:e2e` inside does not wait a second time), and the lock ends with the hook. The wait has its own cap, `PRE_PUSH_LOCK_TIMEOUT` (default 1500 s); when it runs out the push is **blocked** (never let through) with a message that another Playwright run still holds the lock. Hook tests for this: `.claude/hooks/pre-push-verify.test.mjs`.
- **Playwright lock**: several agents share one machine, and parallel Playwright suites drive the load to 30–80 and
  produce timeouts. `npm run test:e2e`, `npm run test:visual` and `test:visual:baseline` in `apps/web` therefore run through
  `scripts/with-playwright-lock.sh` (library: `scripts/playwright-lock.sh`), which takes a machine-wide `flock` on
  `${XDG_RUNTIME_DIR:-/tmp}/golist-playwright.lock` (override: `GOLIST_PLAYWRIGHT_LOCK`) so only one local Playwright run is
  active. Waiting is printed (`[playwright-lock] waiting for the Playwright lock held by pid=… dir=… since=…`, progress every
  30 s, then `acquired … after waiting Ns`); the holder writes its pid/checkout/command into the lock file. After
  `GOLIST_PLAYWRIGHT_LOCK_TIMEOUT` seconds (default 1800) the command is **not** run and the exit code is 75. No lock with
  `CI=true|1`, when an ancestor already holds it (`GOLIST_PLAYWRIGHT_LOCK_HELD_BY` = live pid; this is how
  `verify:changed` → `test:e2e` and the pre-push hook avoid waiting for their own lock) or without `flock`
  (macOS: notice, then the run goes ahead unserialized; the flake adds `util-linux` on Linux). The lock is `flock` on fd 9 of the
  wrapper, the command runs with fd 9 closed: the kernel drops it on exit, signal or SIGKILL (no stale lock), and a leaked dev
  server cannot keep it. Only Playwright is serialized, not lint/typecheck/unit tests. `node scripts/verify.mjs --changed
  --needs-playwright` prints `yes`/`no` for the hook. Ports (`e2e/support/ports.ts`) are unaffected.
- `apps/web/e2e/visual/` + `apps/web/playwright.visual.config.ts` are the on-demand **visual comparison** (app ↔ Brise
  reference, not in CI): `npm run test:visual -w apps/web` (subset: `VISUAL_VIEWS=7,8 VISUAL_VIEWPORTS=390x844`) writes app/ref/diff
  screenshots, diff-% and layout measurements (overflow, clipped text, dialog vs. keyboard) to `apps/web/test-results/visual/`
  (`report.md`). `views.ts` maps each reference view to an app state and is extended by later redesign PRs;
  `npm run test:visual:baseline -w apps/web` records real `toHaveScreenshot` baselines (only for the final design).
  The simulated mobile keyboard there is not a real keyboard. Ports come from `e2e/support/ports.ts` like the E2E suite (per checkout; `E2E_WEB_PORT` / `E2E_BACKEND_PORT`
  override); servers are reused only with `E2E_REUSE_SERVER=1`.
- Root `package.json` is a workspace manifest; run workspace commands with `-w apps/web` or `-w apps/backend`, or use root aliases like `npm run dev:web` and `npm run dev:backend`.

## Project snapshot (web app)
- **Stack**: React + TypeScript + Vite, Dexie (IndexedDB), Zustand, Vite PWA plugin.
- **Entry points**: `apps/web/index.html`, `apps/web/src/main.tsx`, `apps/web/src/App.tsx` (the root component, ~450 lines: calls the feature hooks, holds the glue callbacks between them and renders the layout plus every modal; feature behavior itself lives in `hooks/`).
- **State + storage**: `apps/web/src/state/useStore.ts` (Zustand) + `apps/web/src/storage/db.ts` (Dexie).
- **Backend sharing/sync**: `apps/web/src/sharing/` — `apiClient.ts` (REST client), `socketSync.ts` (WebSocket realtime sync manager), `storeSyncBridge.ts` (wires incoming sync data into the store). Protocol details in `docs/websocket-sync-protocol.md` and `docs/frontend-sharing-sync.md`.
- **i18n**: `apps/web/src/i18n/` — locale resolution (`resolveLocale.ts`), translations (`resources.ts`), `useI18n()`/module-level `t()`. Language auto-suggestion logic lives in `apps/web/src/domain/languageSuggestion.ts`.
- **Domain logic**: `apps/web/src/domain/` (categories, sorting, input parsing, list stats) plus shared types in `packages/shared/src/domain/types.ts`.
- **UI composition**: `apps/web/src/components/` (shared UI building blocks, including the `Modal.tsx` scaffold all dialogs build on: a bottom sheet with fixed title row + optional `pinned` input block and exactly ONE scroll area (`.modal__scroll`); `useKeyboardInset` writes `--keyboard-inset` and `--keyboard-offset-top`, which keep the sheet directly above the mobile keyboard and below `visualViewport.offsetTop` — never add a second `visualViewport` subscription) + `apps/web/src/hooks/` (one hook per feature: popup stack, toasts, dialogs, pull-to-refresh, back-gesture trap, item exit animation, share flow, app bootstrap).
- **Styling**: `apps/web/src/styles.css`. The visual design is **Brise** (dark blue, coral FAB, white tile text); its
  colours are CSS variables on `:root` (`--paper`, `--tile`, `--bar`, `--pop`, `--fab-ink`, `--sheet`, `--field`, `--active`,
  `--overlay`, `--note`, `--track`, `--label`, `--legal`, `--aqua`, `--yellow`, `--green`, `--danger`, `--late`, `--close`);
  use the tokens instead of hex values. Main view (header with rainbow arcs, tile grid, bottom bar with FAB cut-out,
  notes, "All done!" state) and the lists drawer are Brise; the add/edit/todo/stats/create/join/invite/language dialogs, settings, AI assistants and legal texts are Brise sheets (`Modal.tsx`; segment choices — language, AI access — use `SegmentChoice.tsx`, native radios inside a visually transparent hit area). Toasts live in one `.toast-dock` (110px above the bottom, app notes above undo notes); while a sheet is open the dock moves to the top of the screen so it never covers the sheet's buttons. Item text rule: name 15px
  (max. 2 lines), quantity 13px (1 line), icon 56px up to a 420px viewport and 64px above, tiles grow with their text.
- **localStorage keys**: `golist.deviceId`, `golist.selectedListId`, `golist.listLastUsedAt` (when this device last
  opened each list; orders the lists drawer, never synced), `golist.installOfferShownAt` (last time the install sheet was
  shown), plus the i18n keys defined in `apps/web/src/i18n/config.ts`.

## Quickstart
- Requires Node `>= 24.22.1` (see `engines` in the root `package.json`): the first Node 24 release with the fix for
  CVE-2026-111497 (Broccoli2Shell, Brotli decoder RCE). CI workflows and Dockerfiles pin an exact patched version;
  bump them together when a newer Node security release lands.
- **Nix (NixOS or any machine with Nix + flakes):** `nix develop` opens a shell with everything the repo needs: Node 24
  (satisfies `engines`; nixpkgs is pinned in `flake.lock`), PostgreSQL (`scripts/local-postgres.sh`, repository tests,
  `E2E_BACKEND=postgres`; the shell sets `GOLIST_PGDATA_BASE` to a stable directory and the script appends
  `golist-pg-<port>` on every call, so a changed `GOLIST_PGPORT` addresses its own cluster; an explicit `GOLIST_PGDATA`
  still wins) and, on Linux, the Nix Chromium exported as `PLAYWRIGHT_CHROMIUM_EXECUTABLE` (Playwright's own
  browser download does not run on NixOS; `playwright.config.ts` reads the variable). Run single commands without
  entering the shell: `nix develop -c npm run verify`, `nix develop -c npm run test:e2e -w apps/web`. With direnv, `use flake`
  in an untracked `.envrc` does the same. Update the pin with `nix flake update`; keep `flake.nix` and `flake.lock`
  committed. Missing tools go into the flake's `packages`, never into a global install.
- Fresh (agent) container: `scripts/agent-setup.sh` installs deps and sets up the Playwright browser (prints `export` lines to eval when not run from the SessionStart hook).
- `npm install` (in the Nix shell: `nix develop -c npm ci`)
- `npm run dev:web` (runs web app dev server from root, default http://localhost:5173)
- Direct web command equivalent: `npm run dev -w apps/web`
- Root aliases exist for all common web/backend scripts: `lint:web`, `typecheck:web`, `test:web`, `test:e2e:web`, `build:web` and the `:backend` equivalents.

## Key behaviors
- Backend sharing auth: protected sharing endpoints require an `X-Device-Id` header and a prior token redemption record for that device/token pair.
- **Multi-list** support with a list selector and inline rename. The lists drawer shows the most recently used list
  first (per device; opening the app counts as using its restored list, a never-opened list counts as used at
  creation; `domain/listRecency.ts`).
- **List types**: every list is a `shopping` list (icon grid, check-off deletes the item and it comes back as a
  suggestion) or a `todo` list (rows with due date, assignee, points and recurrence; check-off sets `completedAt`;
  ported from the former DoList app). The type is chosen in the create dialog and switched from the header's inline
  rename mode; it syncs with the list name as one metadata record (`listType`, missing = `shopping`). The lists
  drawer marks each list with its type's icon (cart or checklist). Both types share
  the items table, store write paths and sync code; the todo fields are optional on every item and only included in
  the item hash when set (so shopping-item hashes are unchanged). Todo UI: `TodoList.tsx`, `TodoFormModal.tsx`,
  `RecurrenceInput.tsx`, `TodoStatsModal.tsx`, `hooks/useTodoDialog.ts`; todo logic: `domain/recurrence.ts`,
  `domain/todoStats.ts`, `domain/todoSort.ts`, `domain/dueDate.ts`. The list shows open todos under due-date headings
  (Overdue / Today / Tomorrow / Later / No due date; `domain/todoGroups.ts`, Berlin days, empty groups omitted, order
  inside a group from `todoSort.ts`); the row's meta line is `date · person · ↻ repeat` (`domain/recurrenceLabel.ts`),
  the date only under Overdue and Later, with the points as `N pts` on the right. `hooks/useBerlinToday.ts` regroups at Berlin midnight.
- **Time zone**: due dates, recurrences, "today"/"overdue" labels and the stats weeks are always computed in
  **Europe/Berlin**, whatever the device's time zone (`packages/shared/src/domain/berlin-time.ts`, built on
  `Intl.DateTimeFormat`). A due date is stored as the epoch millis of Berlin midnight. Never use `Date`'s local-time
  getters/setters (`getDate`, `setHours`, ...) for todo dates; tests must pass under any `TZ`.
- **Item sorting** by grocery category order, fallback to created order.
- **Category headings** (shopping lists): the sorted items are grouped by their stored `category` (unknown → `other`)
  with one heading per non-empty category (`domain/categoryGroups.ts`, `CategoryHeading.tsx`, i18n keys
  `category.<id>`). The headings are full-width items of the same `.list-grid` as the cards, not wrapper sections, so
  `useGridLayoutAnimation` keeps working across categories without changes. Sorting is unchanged.
- **Item suggestions** are **list-specific**, ranked by frequency then recency.
- **Realtime sync**: lists sync over a WebSocket (`/v1/ws`) using hash-diff reconciliation; offline changes are reconciled per list after reconnect. See `docs/websocket-sync-protocol.md` before touching `apps/web/src/sharing/socketSync.ts`.
- **i18n**: en/de/es with locale auto-detection and a one-time language-switch suggestion based on recently added item names.
- **Invite links on iOS**: iOS opens links in Safari, never in the installed home-screen app, and the two keep
  separate storage. So a `?shareToken=` link opened in an iOS browser tab (`apps/web/src/domain/iosBrowserTab.ts`)
  is not joined automatically; `InviteLandingModal` offers to copy the invite for the home-screen app (whose Join
  dialog has a one-tap "Paste from clipboard" button) or to use the list in the browser.
- **Install offer**: in a mobile browser (not the installed app) `InstallModal` offers to install GoList, at most once a
  week and only while no other popup is open (`hooks/useInstallOffer.ts`, `domain/installOffer.ts`). Chromium browsers on
  Android get an install button (`beforeinstallprompt`); iOS and Firefox have no install API, so they get the manual steps.
- **AI assistant connections (MCP)**: Settings → AI assistants creates a connector URL (`/v1/mcp/{key}`; the key is
  the only credential and is shown once). Each connector has its own device id and reaches all of the owner device's
  lists or the picked ones — only lists the owner's app still shows, which the app reports via `PUT /v1/device/lists`
  (`hooks/useReportDeviceLists.ts`); its writes are broadcast to the open apps. Details in `docs/mcp-server.md`.
- **Undo toasts** for item deletion, todo completion (also removes the next occurrence of a recurring todo) and list
  rename (max 3 stacked, 5s timeout).
- **Pull-to-refresh** forces a WebSocket reconnect; the pull distance is written straight to the DOM to avoid per-frame re-renders.
- **Item grid animations**: `apps/web/src/hooks/useGridLayoutAnimation.ts` (FLIP via the Web Animations API) glides cards into new slots and pops in new cards; skipped on first render, on list switches and with reduced motion. A checked-off card leaves the grid as soon as its exit animation ends, without waiting for the IndexedDB write.
- **Lists drawer / permanent column**: `ListsDrawer` is an overlay (popup `drawer`, 85% wide, max 380px) up to 1023px.
  From **1024px** (`hooks/useListsColumn.ts`, same breakpoint as `.app--lists-column` in `styles.css`) the same component
  renders as a permanent 282px column (`permanent` prop, `aside.drawer--permanent`): plain layout, **not a popup**
  (never in `usePopupStack`, no backdrop, no swipe zone, no close button, the bar has no menu button, the page gets
  `padding-left: --lists-column-width`); an overlay drawer that is open while the window grows past 1024px is closed
  (`App.tsx`). The column is always visible, so it follows `items` and refreshes its "Updated ..." labels every minute and
  orders by a recency snapshot (taken when it appears and when the set of lists changes, so picking a list does not reshuffle it). Tablet margins (24px list, 30px header, 34px bar, 740px todo rows) apply from 700x600px up
  (a phone in landscape stays at the phone margins). The E2E `openDrawer()` helper is a no-op next to the column.
- **Drawer swipe**: like pull-to-refresh, drag frames write the drawer transform and backdrop opacity straight to the DOM. The drawer only subscribes to `items` (for its "last updated" labels) while it is shown.
- **Back-gesture trap**: a history sentinel keeps the Android/Firefox back gesture inside the PWA and closes the topmost popup instead. Do not touch `apps/web/src/hooks/useBackGestureTrap.ts` without reading its comments — the behavior encodes hard-won Firefox/Fenix quirks.
- **Popup layering**: all overlays register in `apps/web/src/hooks/usePopupStack.ts`; the stack order is the open order and drives both "is any popup open" checks and back-gesture close order. New modals must open/close through the popup stack.

## UX rules (high-level)
- Keep list rename inline with minimal friction (no full-screen modals).
- Preserve item ordering behavior unless the change explicitly targets sorting.
- Suggestions must remain list-scoped and prioritize frequency then recency.

## Development commands
- `npm run verify` — lint + typecheck + unit/sim tests for web and backend (~30s); `npm run verify:changed` picks only what the changed files need; `npm run verify:full` adds the web + backend builds and Playwright E2E. Prints a pass/fail summary.
- `npm run smoke:dist -w apps/backend` — builds the backend and loads the production build the way the Docker image
  runs it (compiled `dist/` + `packages/shared` TypeScript source under plain Node), then probes `/health` and
  `/healthz`. Runs in CI and in `verify:changed` for backend/shared changes.
- `npm install`
- `npm run dev:web`
- `npm run lint -w apps/web`
- `npm run typecheck -w apps/web`
- `npm run build -w apps/web`
- `npm run test -w apps/web` (unit tests + sync simulation scenarios; `test:unit` / `test:sim` run one of them)
- `npm run test:e2e -w apps/web` / `npm run test:visual -w apps/web` take the machine-wide Playwright lock first (see "Playwright lock" under the E2E notes); they may print a wait message when another local run is active.
- `npm run test:visual -w apps/web` — Brise visual comparison against `docs/design/brise/brise-reference.html` (on demand; needs a
  Chromium via `PLAYWRIGHT_CHROMIUM_EXECUTABLE`, runs ~200 cases in ~3 min with 4 workers; ports as the E2E suite)
- `npm run test:sync-fuzz -w apps/web` — randomized multi-device sync fuzzing, **on demand only** (not in CI, not scheduled)
- `eval "$(scripts/local-postgres.sh)"` — start a throwaway local Postgres and export `PG*` (enables repository + differential tests and `E2E_BACKEND=postgres`)
- `npm run db:migrate -w apps/backend`
- `npm run db:seed -w apps/backend`

## CI/CD
- GitHub Actions `ci.yml` workflow validates `lint`, `typecheck`, `test` (incl. the sync simulation) and `build` for the web workspace plus backend `lint`/`typecheck`/`test` on PRs, and runs the Playwright E2E suite against both the in-memory and the Postgres backend. Failed E2E runs upload traces, per-device WebSocket frames/console logs and the backend log as the `e2e-<backend>-artifacts` artifact.
- `ci.yml` also lints `apps/api-spec/openapi.yaml` (in the `validate` job).
- GitHub Actions `backend-bootstrap.yml` runs backend `lint` + `typecheck` + `db:migrate` + `test` (against ephemeral Postgres) on PRs that touch `apps/backend/**`.
- Deploy workflow builds on `main`.

## Testing expectations
- Always run `npm run typecheck -w apps/web` for web changes and `npm run typecheck -w apps/backend` for backend changes before commit.
- Always run `npm run lint -w apps/web` for web changes and `npm run lint -w apps/backend` for backend changes before commit.
- Run `npm run test -w apps/web` for changes to `apps/web/src/domain/`, `apps/web/src/state/`, `apps/web/src/storage/`, `apps/web/src/sharing/`, `packages/shared/` or backend sync routes/repositories (it includes the sync simulation, which runs the backend in-process).
- For sync changes, consider an explicit fuzz run (`npm run test:sync-fuzz -w apps/web`, e.g. `FUZZ_RUNS=300 FUZZ_DEVICES=4`); see the testing playbook below.
- Run `npm run test -w apps/backend` for backend endpoint/config changes. Repository tests
  (`postgres-list-repository.test.ts`, `repository-differential.test.ts`) only run when `PGHOST`/`DATABASE_URL`
  is set — use `eval "$(scripts/local-postgres.sh)"` locally.
- Run `npm run test:e2e -w apps/web` for changes to UI flows, the store, sync or backend routes
  (with `E2E_BACKEND=postgres` too when touching the Postgres repository).
- **When changing backend routes** (paths, methods, status codes, request or response shapes): update
  `apps/api-spec/openapi.yaml` in the same PR, run `npm run lint -w apps/api-spec` and `npm run test -w apps/backend`.
  `npm run verify:changed` picks these up for spec and backend route changes.
- **When changing what lists/items look like or how they are written**, check the MCP tools
  (`apps/backend/src/mcp/tools.ts`) still follow the app's rules; `apps/backend/src/mcp.test.ts` runs against both
  repositories (Postgres when `PGHOST` is set).
- Run `npm run db:migrate -w apps/backend` for backend schema/migration changes.
- Run `npm run build -w apps/web` for changes that touch PWA assets or build config; run `npm run build -w apps/backend` when backend runtime/build config changes.

## PWA assets
- `apps/web/public/favicon.svg`.
- PWA manifest configured in `apps/web/vite.config.ts`.

## Item icons (`apps/web/public/icons/`)
- 512×512 black line-art SVGs; an icon only appears once it is mapped for de/en/es in
  `packages/shared/src/domain/item-category-mapping.ts`. Never judge an icon's look yourself — ask the user.
- Follow the `add-item-icon` skill (`.claude/skills/add-item-icon/SKILL.md`) for the SVG template, mapping and collision rules.

## Storage/migrations
- Dexie schema lives in `apps/web/src/storage/db.ts`. Keep migrations backward-compatible.

## Common pitfalls
- **`packages/shared` runs as TypeScript under plain Node in production** (the backend image copies the source; Node
  strips the types). Relative imports between shared files therefore only work as `import type`; for runtime values
  import through the package name (`@golist/shared/domain/types`), which the `exports` map resolves to the `.ts`
  file. vitest, tsx and Vite accept extensionless relative imports, so only `npm run smoke:dist -w apps/backend`
  catches this (an extensionless import crashed the production backend once).
- The deployment (Coolify) health check runs `wget http://localhost:3000/healthz` inside the Alpine image (no `curl`
  there), and Alpine resolves `localhost` to `::1` first. Keep the `/healthz` route (same handler as `/health`) and
  keep the server listening dual-stack (`apps/backend/src/listen.ts` binds `::` for `HOST=0.0.0.0`, falling back to
  IPv4 without IPv6); an IPv4-only bind makes every rollout unhealthy.

- The PWA service worker can cache aggressively; use hard refresh or clear site data
  when debugging PWA changes.

- Playwright E2E in fresh containers: run `scripts/agent-setup.sh` (automatic in Claude Code
  cloud sessions via the SessionStart hook). When the preinstalled Chromium build differs from
  the one the pinned Playwright expects, it exports `PLAYWRIGHT_CHROMIUM_EXECUTABLE`, which
  `playwright.config.ts` uses. Without any browser: `npx playwright install chromium` and
  `npx playwright install-deps chromium`.
  For E2E-related changes, run the Playwright E2E command before committing.
- Shared tooling (`vite`, `eslint`, `typescript`, `vitest`) resolves to a single hoisted copy
  at the repo root. Keep the version specs identical across workspaces; otherwise npm satisfies
  plugin peer dependencies with a different major at the root (this once left vite 7 / eslint 9
  / TypeScript 5.9 hoisted next to the workspace versions). After a bump, check with
  `npm ls vite eslint typescript` and run `npm dedupe` if a second copy shows up. Every
  workspace import must be a declared dependency (e.g. `@eslint/js` for `apps/web`), not
  something that happens to be hoisted.
- TypeScript 7 (the native compiler) has no JS API yet and typescript-eslint supports only
  `<6.1`, so stay on TypeScript 6 until typescript-eslint supports 7.

## End-to-end tests (`apps/web/e2e/`)
- Playwright Test suite (`apps/web/playwright.config.ts`). `npm run test:e2e -w apps/web`
  starts the real Fastify backend (`e2e/support/backend-server.ts`) and the Vite
  dev server (`ENVIRONMENT=production` so the debug log panel doesn't cover
  toasts), then drives Chromium against them.
- **Ports**: `e2e/support/ports.ts` is the single source (config, backend server and `backendApi.ts` use it).
  CI uses 4173 (web) / 3100 (backend). Locally each checkout gets its own stable pair derived from the repo
  root path (web 12000–21999, backend 22000–31999), so several worktrees/agents can run E2E at the same time
  — also through the pre-push hook — without setting anything. `E2E_WEB_PORT` / `E2E_BACKEND_PORT` override.
  Playwright always starts its own servers and fails loudly if a port is taken; `E2E_REUSE_SERVER=1` opts in to
  reusing servers you started yourself (never default: it once silently reused another checkout's dev server).
- Backend storage: `E2E_BACKEND=memory` (default, no DB needed) or `E2E_BACKEND=postgres`
  (production repository; uses the usual `PG*` env vars and runs migrations first). CI runs both.
- Specs: `lists.spec.ts`, `items.spec.ts`, `sync.spec.ts` (multi-device share/join, realtime
  propagation, offline reconciliation), `sync-conflicts.spec.ts` (concurrent offline edits, three
  devices, slow network), `ui.spec.ts` (i18n, language suggestion, stats, legal, back gesture,
  join errors), `ios-invite.spec.ts` (iOS invite screen, join-dialog paste button), `todos.spec.ts`
  (todo lists: details, completion + undo, recurrence, stats, type switch, multi-device sync).
  `install.spec.ts` (install sheet per browser, weekly repeat; the install event is simulated).
  `dialog-viewport.spec.ts` (every dialog's sheet lies inside the viewport at all viewports, #405).
- Design regression specs (stay valid through redesigns; they use roles, computed styles and bounding boxes only,
  never pixels or colours): `layout-regression.spec.ts` (no horizontal overflow, item name 15px / 2 lines, quantity
  13px / 1 line, icon 56px at <= 420px else 64px, no overlap, and "painted text never drops below the recorded
  baseline" in `e2e/fixtures/text-visibility-baseline.json`; regenerate deliberately with
  `UPDATE_TEXT_BASELINE=1 npx playwright test e2e/layout-regression.spec.ts --workers=1`) and `keyboard.spec.ts`
  (mobile keyboard **simulated** through a fake `window.visualViewport`, `e2e/support/simulatedKeyboard.ts`, nine viewports incl. two landscape sizes, offsetTop 0 and > 0: add item, todo add/edit, edit item, create list, join list — focus
  inside the tap, first field focused and visible, sheet docked on the keyboard, one scroll area, last suggestion / every control reachable). Both use a
  bundled Inter subset (`e2e/fixtures/Inter-subset.woff2`) so text metrics do not depend on the machine's fonts, and
  seed items straight into IndexedDB (`support/layout.ts`). Known pre-existing problems are `test.fail()` tests that
  reference a GitHub issue; when a fix makes one pass unexpectedly, delete its marker. Measured values:
  `docs/design/brise/baseline-text-keyboard.md`.
- Fixtures (`e2e/fixtures.ts`): `app` = primary device (already on `/`), `newDevice()` = extra
  isolated device (own browser context), `backend` = REST client to assert server state.
  `GoListApp` (`e2e/support/goListApp.ts`) is the page object; `disconnectBackend()` /
  `reconnectBackend()` cut a single device off the backend (REST + WebSocket) and
  `setBackendLatency(ms)` slows it down. `e2e/support/multiDevice.ts` has `shareAcross()` (share the
  active list with N new devices) and `expectDevicesConverged()` (all devices + backend agree).
  Tests fail on any uncaught page error. Failing tests get each device's WebSocket frames
  (`device-*-websocket-frames.txt`), browser console (`device-*-console.txt`) and the backend log
  lines written during the test (`backend-log.jsonl`) attached in `test-results/`; the full backend
  log is `apps/web/.e2e-logs/backend.log`.
- Throwaway exploration specs go in `e2e/scratch/` (gitignored); run them with
  `npx playwright test e2e/scratch/foo.spec.ts`.
- The language-switch suggestion is suppressed by default (it would pop over unrelated tests);
  opt back in with `test.use({ initOptions: { suppressLanguageSuggestion: false } })`.
- Add an E2E test for every user-visible behavior change and for every sync bug fix.

## Testing playbook (for agents)

Pick the fastest layer that can show the behavior:

| What you are testing | Layer | Where | Speed |
| --- | --- | --- | --- |
| Pure logic (sorting, parsing, conflict rules) | vitest unit / fast-check property | `apps/web/src/**/*.test.ts` | ms |
| Sync between devices: offline, conflicts, races, restarts, reconnects | sync simulation | `apps/web/sim/scenarios/` | ~0.1–0.5s per test |
| Backend routes / WebSocket protocol | backend vitest | `apps/backend/src/*.test.ts` | ms |
| In-memory vs Postgres repository behaviour | differential property test | `apps/backend/src/repositories/repository-differential.test.ts` (needs Postgres) | seconds |
| UI flows in a real browser (IndexedDB, gestures, dialogs) | Playwright | `apps/web/e2e/` | seconds per test |

Workflow:
1. **Reproduce first.** Write a failing test at the lowest layer that shows the bug, and check
   it fails for the right reason before you fix anything. For sync bugs that is almost always
   a sim scenario (`apps/web/sim/README.md`).
2. **Fix, then prove it.** Run `npm run verify:changed` (or `npm run verify`). For UI or sync
   changes, also run E2E (`npm run test:e2e -w apps/web`).
3. **Hunting for unknown sync bugs:** run the fuzzer explicitly, e.g.
   `FUZZ_RUNS=300 FUZZ_DEVICES=4 FUZZ_COMMANDS=40 npm run test:sync-fuzz -w apps/web` with a few
   seeds. It shrinks failures to a minimal command list; turn that into a scenario test. Never
   wire the fuzzer into CI or a schedule; it runs only when someone asks for it.
4. **Reading failures:** sim failures print server + device state and recent frames. E2E failures
   attach frames, console and backend log (`test-results/`, or the CI artifact).

## React performance rules (web app)
Full rules with examples: the `react-performance` skill (`.claude/skills/react-performance/SKILL.md`);
background in `docs/frontend-performance-plan.md`. Checklist for every change in `apps/web/src/components/`,
`apps/web/src/hooks/` or `App.tsx`:
1. New component receives props from a parent? → wrap with `memo(function Name…)`.
2. Passing a function as a prop? → `useCallback`, a state setter or a module-scope function — never an
   inline arrow to a memoized child.
3. New Zustand subscription? → a slice selector, never bare `useStore()`; actions via `useStore.getState()`.
4. New `useEffect`? → no high-frequency values in the deps; read them through refs synced in an effect.
5. New modal/overlay? → open and close it through `usePopupStack`.

## Project skills (`.claude/skills/`)
- `add-item-icon` — add or change an item icon and its de/en/es name mapping.
- `fix-sync-bug` — reproduce a sync bug in the sim, fix, fuzz, add E2E, update sync docs.
- `react-performance` — memoization/selector/ref rules for web components and hooks.
- `steward` — driving a PR to green: CI checks, artifacts, merging `main`, lockfiles, review threads.

## Before opening a PR
- **Review your own diff first.** Run `/code-review` (or an independent review subagent) on the diff and address
  its findings before you open the PR. Recent agent PRs (#357, #358, #359) each had 2–4 real bugs that a reviewer
  only found after the PR was open.
- **Prove every regression test can fail.** Run it once with the fix reverted (or stubbed out) and confirm it fails
  for the right reason; a test that passes either way proves nothing (the #358 leak test could never fail).
- **Follow-ups become issues.** Every "not in this PR" / "follow-up" / "known remaining gap" note gets a GitHub issue
  (search for an existing one first), linked from the PR body.
- **Descriptive PR titles.** The title is a short sentence describing the change ("Broadcast REST list renames to
  WebSocket subscribers"), never the branch name (#324 was titled "Claude/api category icon defaults mtnba0").
- Fill in `.github/pull_request_template.md` (Summary / Changes / Tests / Follow-up issues).
- `npm run verify:changed` must pass before every push (on NixOS: `nix develop -c npm run verify:changed`). In Claude Code, `.claude/hooks/pre-push-verify.sh` runs it
  automatically and blocks the push on failure; other agents must run it themselves.

## Documentation maintenance
- Keep `docs/sharing-plan.md` up to date when backend sharing architecture, sequencing, or CI expectations change.
- Keep `docs/websocket-sync-protocol.md` and `docs/frontend-sharing-sync.md` up to date when the realtime sync protocol or the frontend sync flow changes.
- Keep this `AGENTS.md` file up to date when repo layout, commands, workflows, or testing expectations change. `CLAUDE.md` is just a pointer to this file — keep all content here.
- For backend-sharing related PRs, include doc updates as part of the definition of done when behavior or process changes.

## Production API
- **Base URL**: `https://go-list.app/api/` (not just `/v1/`)
- **Health endpoint**: `https://go-list.app/api/health` returns `{"status":"ok"}`
- **CORS**: requests without an `Origin` header (scripts, curl) are allowed. A request with a disallowed `Origin` is still answered normally but without CORS headers, so browsers block it (non-production also allows localhost origins).
- **Share token redemption flow**:
  1. POST to `/api/v1/share-tokens/{shareToken}/redeem` with an `x-device-id` (UUID) header
  2. Response: `{"listId": "..."}`
  3. GET `/api/v1/lists/{listId}` with the same header to fetch list data
- **Default category**: Items that don't match any known category mapping are assigned `"other"`. This is the fallback in `apps/web/src/state/useStore.ts`: `category: resolvedCategory ?? "other"`.

## Tooling note
- Use the Context7 MCP server for quick library/API references when needed.
- When introducing new tools or dependencies, always use the latest stable version.
- Never use dependency tags like `@latest` in scripts, workflows, or install commands; always pin an explicit version.
- For backend ID creation, always generate IDs with random UUIDs (for example `crypto.randomUUID()`).
