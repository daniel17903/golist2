#!/usr/bin/env bash
# Run a command under the machine-wide Playwright lock (see playwright-lock.sh):
#   scripts/with-playwright-lock.sh playwright test --workers=2
# Used by the `test:e2e` and `test:visual` scripts of apps/web, so only one local Playwright
# run happens at a time. No lock in CI, without flock, or when an ancestor (the pre-push
# hook) already holds it. Waiting is printed; after GOLIST_PLAYWRIGHT_LOCK_TIMEOUT seconds
# (default 1800) the command is NOT run and the exit code is 75.
set -uo pipefail

if [ $# -eq 0 ]; then
  echo "usage: with-playwright-lock.sh COMMAND [ARGS...]" >&2
  exit 64
fi

# shellcheck source=scripts/playwright-lock.sh
. "$(dirname "${BASH_SOURCE[0]}")/playwright-lock.sh"

playwright_lock_acquire "${GOLIST_PLAYWRIGHT_LOCK_TIMEOUT:-1800}" "$*" || exit $?

# fd 9 (the lock) is closed for the command: the lock belongs to this wrapper and ends with it,
# even if the suite leaves a dev server behind. Signals from the terminal reach both processes
# (same process group).
"$@" 9>&-
