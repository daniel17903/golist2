#!/usr/bin/env bash
# Machine-wide lock for LOCAL Playwright runs (E2E and visual comparison). Source this file;
# `scripts/with-playwright-lock.sh` wraps a command with it and `.claude/hooks/pre-push-verify.sh`
# takes it itself (see AGENTS.md, "Playwright lock").
#
# Several agents share one machine; concurrent Playwright suites drive the load average to
# 30-80 and the resulting timeouts block pushes. The lock lets one run at a time.
#
#   playwright_lock_acquire MAX_WAIT_SECONDS [LABEL]
#     0   acquired, or deliberately not locking (CI, lock already held by an ancestor, no flock)
#     75  gave up after MAX_WAIT_SECONDS; the caller must NOT run the suite (the hook blocks the push)
#   afterwards: PLAYWRIGHT_LOCK_WAITED (seconds spent waiting) and PLAYWRIGHT_LOCK_ACQUIRED (1/0)
#   playwright_lock_release   drop the lock early (it is dropped anyway when the process ends)
#
# The lock is flock(1) on file descriptor 9 of the calling shell: the kernel releases it on exit,
# on a signal and on SIGKILL, so there is no stale lock. Callers start the suite with `9>&-`, so
# a leaked child process cannot keep the lock alive. The lock file also holds a line describing
# the holder, which waiters print.
#
# Environment: GOLIST_PLAYWRIGHT_LOCK (lock file; default ${XDG_RUNTIME_DIR:-/tmp}/golist-playwright.lock),
# CI=true|1 (no lock), GOLIST_PLAYWRIGHT_LOCK_HELD_BY (pid of the holder, exported on success, so
# nested runs such as `verify:changed` -> `test:e2e` do not wait for their own lock).

playwright_lock_acquire() {
  local max_wait="${1:-1800}" label="${2:-}" lock start rc remaining step waited_for
  PLAYWRIGHT_LOCK_WAITED=0
  PLAYWRIGHT_LOCK_ACQUIRED=0

  case "${CI:-}" in true | 1) return 0 ;; esac
  # A live ancestor already holds the lock (the pre-push hook, or an outer wrapper).
  if [ -n "${GOLIST_PLAYWRIGHT_LOCK_HELD_BY:-}" ] && kill -0 "$GOLIST_PLAYWRIGHT_LOCK_HELD_BY" 2>/dev/null; then
    return 0
  fi
  if ! command -v flock >/dev/null 2>&1; then
    echo "[playwright-lock] flock not found; running without the machine-wide Playwright lock (concurrent runs are not serialized)." >&2
    return 0
  fi

  lock="${GOLIST_PLAYWRIGHT_LOCK:-${XDG_RUNTIME_DIR:-/tmp}/golist-playwright.lock}"
  if ! { exec 9>>"$lock"; } 2>/dev/null; then
    echo "[playwright-lock] cannot open $lock; running without the machine-wide Playwright lock." >&2
    return 0
  fi

  start=$SECONDS
  flock -n -E 200 9
  rc=$?
  if [ "$rc" -eq 200 ]; then
    echo "[playwright-lock] waiting for the Playwright lock held by $(playwright_lock_holder "$lock") (gives up after ${max_wait}s)" >&2
    while :; do
      waited_for=$((SECONDS - start))
      remaining=$((max_wait - waited_for))
      if [ "$remaining" -le 0 ]; then
        echo "[playwright-lock] gave up after ${waited_for}s: the Playwright lock is still held by $(playwright_lock_holder "$lock")" >&2
        exec 9>&-
        PLAYWRIGHT_LOCK_WAITED=$waited_for
        return 75
      fi
      step=$((remaining < 30 ? remaining : 30))
      flock -w "$step" -E 200 9
      rc=$?
      [ "$rc" -eq 200 ] || break
      echo "[playwright-lock] still waiting after $((SECONDS - start))s for the lock held by $(playwright_lock_holder "$lock")" >&2
    done
  fi
  if [ "$rc" -ne 0 ]; then
    echo "[playwright-lock] flock failed (exit $rc); running without the machine-wide Playwright lock." >&2
    exec 9>&-
    return 0
  fi

  PLAYWRIGHT_LOCK_WAITED=$((SECONDS - start))
  PLAYWRIGHT_LOCK_ACQUIRED=1
  if [ "$PLAYWRIGHT_LOCK_WAITED" -gt 0 ]; then
    echo "[playwright-lock] acquired the Playwright lock after waiting ${PLAYWRIGHT_LOCK_WAITED}s" >&2
  fi
  # Who holds it, for the next waiter. A second open of the file; the lock sits on the inode.
  printf 'pid=%s dir=%s since=%s run=%s\n' "$$" "$PWD" "$(date '+%H:%M:%S')" "${label:-$0}" >"$lock" 2>/dev/null || true
  export GOLIST_PLAYWRIGHT_LOCK_HELD_BY=$$
  return 0
}

# "pid=123 dir=/work/a since=12:00:00 run=..." as written by the holder (may be empty for an
# instant right after it acquired the lock, or if it never wrote one).
playwright_lock_holder() {
  local line=""
  IFS= read -r line <"$1" 2>/dev/null || true
  echo "${line:-an unknown process}"
}

playwright_lock_release() {
  exec 9>&-
  PLAYWRIGHT_LOCK_ACQUIRED=0
  unset GOLIST_PLAYWRIGHT_LOCK_HELD_BY
}
