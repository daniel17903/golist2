#!/usr/bin/env bash
# PreToolUse hook (Bash): block `git push` until `npm run verify:changed` passes.
# Exit 0 lets the command run; exit 2 blocks it and shows stderr to the agent.
#
# Registered in .claude/settings.json as `bash "$CLAUDE_PROJECT_DIR/.../pre-push-verify.sh"`:
# NixOS has no /bin/bash, and the project path may contain spaces. Claude Code lets
# the tool call run on any exit code other than 2 and on a hook timeout, so every
# way this script can fail or hang has to end in `exit 2` for a real push.
set -uo pipefail

input="$(cat)"

# --- Stage 1: cheap, Node-free, deliberately BROAD prefilter -----------------
# Looks at the `command` field only (not the description). Without structure
# parsing it asks: does the command contain the words `git` and `push`? That is a
# guaranteed superset of is-git-push.mjs (which needs both), so a "no" is safe
# and the real decision is never made here when Node or Nix can make it.
command_text="$input"
if [[ $input =~ \"command\"[[:space:]]*:[[:space:]]*\"(([^\"\\]|\\.)*)\" ]]; then
  command_text="${BASH_REMATCH[1]}"
fi
# Undo the JSON escapes that matter for matching (\\ first, via a placeholder).
command_text="${command_text//\\\\/$'\x01'}"
command_text="${command_text//\\\"/\"}"
command_text="${command_text//\\n/ }"
command_text="${command_text//\\t/ }"
command_text="${command_text//$'\x01'/\\}"

if [[ ! $command_text =~ (^|[^[:alnum:]_])git([^[:alnum:]_]|$) ]] ||
  [[ ! $command_text =~ (^|[^[:alnum:]_])push([^[:alnum:]_]|$) ]]; then
  exit 0
fi

project_dir="${CLAUDE_PROJECT_DIR:-$(cd "$(dirname "$0")/../.." && pwd)}"

# One time budget for everything below (classification AND verification; waiting for
# the Playwright lock below is NOT part of it). Claude Code lets the command run when
# a hook times out (registered timeout in .claude/settings.json: 3300 s = lock wait cap
# 1500 s + this budget 1500 s + slack), so every wait has its own cap and block (exit 2)
# when it runs out.
limit="${PRE_PUSH_VERIFY_TIMEOUT:-1500}"
lock_limit="${PRE_PUSH_LOCK_TIMEOUT:-1500}"
deadline=$((SECONDS + limit))
limiter=()
if command -v timeout >/dev/null 2>&1; then
  limiter=(timeout -k 10)
elif command -v gtimeout >/dev/null 2>&1; then
  limiter=(gtimeout -k 10)
fi
# run_limited CMD...: run CMD within the remaining budget; 124 = out of time.
run_limited() {
  local remaining=$((deadline - SECONDS))
  if [ "$remaining" -le 0 ]; then
    return 124
  fi
  if [ ${#limiter[@]} -gt 0 ]; then
    "${limiter[@]}" "$remaining" "$@"
  else
    "$@"
  fi
}
block_timeout() {
  echo "Push blocked: $1 did not finish within the ${limit}s budget (timed out); the push was not verified. Run \`npm run verify:changed\` yourself, then push again." >&2
  exit 2
}

# --- Stage 2: the runtime that can classify and verify ------------------------
# Node may be missing from the hook's PATH (e.g. NixOS, where it only exists in
# the flake's dev shell); then run every Node call through `nix develop`.
in_env=()
have_runtime=1
if ! command -v node >/dev/null 2>&1; then
  if command -v nix >/dev/null 2>&1 && [ -f "$project_dir/flake.nix" ]; then
    in_env=(nix develop "$project_dir" -c)
  else
    have_runtime=0
  fi
fi

if [ "$have_runtime" -eq 0 ]; then
  # Neither Node nor Nix: is-git-push.mjs can't run, so a structured text pattern
  # decides: `git [global options] push`, where an option value is a shell word
  # (a mix of "quoted", 'quoted', \-escaped and plain pieces). It errs towards
  # blocking (a quoted "git push" in a commit message matches too).
  word="(\"([^\"\\\\]|\\\\.)*\"|'[^']*'|\\\\.|[^[:space:]\"'\\\\])+"
  push_re="(^|[[:space:];&|(/])git(([[:space:]]+(-C|-c)[[:space:]]+${word})|([[:space:]]+-(${word})?))*[[:space:]]+push([^[:alnum:]_]|\$)"
  if [[ ! $command_text =~ $push_re ]]; then
    exit 0
  fi
  {
    echo "Push blocked: cannot verify it, \`node\` is not on PATH and there is no Nix flake fallback"
    echo "(needs \`nix\` plus $project_dir/flake.nix). Install Node >= 24.22.1 or Nix, then push again."
    echo "(Matched as a push by a text pattern; a command that only mentions \"git push\" in quotes can be blocked this way too.)"
  } >&2
  exit 2
fi

# Pushes that only delete remote branches are not checked; the rules (heredocs,
# quoted text, several commands in one call) live in is-git-push.mjs.
is_push="$(printf '%s' "$input" | run_limited ${in_env[@]+"${in_env[@]}"} node "$(dirname "$0")/is-git-push.mjs")"
status=$?
if [ "$status" -eq 124 ] || [ "$status" -eq 137 ]; then
  block_timeout "classifying the command (\`nix develop\` / is-git-push.mjs)"
elif [ "$status" -ne 0 ]; then
  echo "Push blocked: could not run is-git-push.mjs (exit $status); the push was not verified." >&2
  exit 2
fi

case "$is_push" in
  yes) ;;
  no) exit 0 ;;
  *)
    # Empty or unexpected output means the classifier did not really run (e.g. it was
    # started through a symlink and did nothing): never read that as "no push".
    echo "Push blocked: is-git-push.mjs gave no answer (got \"$is_push\"); the push was not verified." >&2
    exit 2
    ;;
esac

# Hooks don't inherit the session env file agent-setup.sh writes, so redo its
# Chromium detection here; otherwise E2E can't launch a browser in containers
# whose preinstalled build differs from the pinned Playwright's. (The flake's dev
# shell sets the variable itself.)
if [ ${#in_env[@]} -eq 0 ] && [ -z "${PLAYWRIGHT_CHROMIUM_EXECUTABLE:-}" ]; then
  chromium="$("$project_dir/scripts/playwright-chromium.sh" 2>/dev/null || true)"
  if [ -n "$chromium" ]; then
    export PLAYWRIGHT_CHROMIUM_EXECUTABLE="$chromium"
  fi
fi

# Local Playwright runs are serialized machine-wide (scripts/playwright-lock.sh), because
# parallel suites from several agents drive the load up and time out. Only when
# verify:changed would run Playwright; lint/typecheck/unit tests need no lock. The lock is
# taken HERE, before the verify budget starts: waiting does not use it up (the deadline is
# pushed back by the time waited) and verify:changed -> test:e2e inherits the lock through
# GOLIST_PLAYWRIGHT_LOCK_HELD_BY instead of waiting for it a second time. The wait has its
# own cap; after it the push is BLOCKED (never let through).
lock_file="$project_dir/scripts/playwright-lock.sh"
if [ -f "$lock_file" ]; then
  needs_playwright="$(cd "$project_dir" && run_limited ${in_env[@]+"${in_env[@]}"} npm run --silent verify:changed -- --needs-playwright 2>/dev/null)"
  status=$?
  if [ "$status" -eq 124 ] || [ "$status" -eq 137 ]; then
    block_timeout "deciding whether Playwright is needed (\`verify:changed --needs-playwright\`)"
  fi
  # Anything but a clear "no" (including a failed query) takes the lock: the cost is waiting.
  if [ "$status" -ne 0 ] || [ "$needs_playwright" != "no" ]; then
    # shellcheck source=scripts/playwright-lock.sh
    . "$lock_file"
    playwright_lock_acquire "$lock_limit" "pre-push verify of $project_dir"
    status=$?
    if [ "$status" -ne 0 ]; then
      echo "Push blocked: the Playwright lock was not free within ${lock_limit}s (another local Playwright run is still going); the push was not verified. Wait for it, or run \`npm run verify:changed\` yourself once it is done, then push again." >&2
      exit 2
    fi
    deadline=$((deadline + PLAYWRIGHT_LOCK_WAITED))
  fi
fi

log_file="$(mktemp -t golist-verify.XXXXXX)"
# fd 9 (the lock) stays closed for the child: the lock ends with this hook, not with a leaked dev server.
(cd "$project_dir" && run_limited ${in_env[@]+"${in_env[@]}"} npm run --silent verify:changed) 9>&- >"$log_file" 2>&1
status=$?
if [ "$status" -eq 0 ]; then
  rm -f "$log_file"
  exit 0
fi

{
  if [ "$status" -eq 124 ] || [ "$status" -eq 137 ]; then
    echo "Push blocked: \`npm run verify:changed\` did not finish within the ${limit}s budget (timed out). Run it yourself, fix or speed up whatever hangs, then push again."
  else
    echo "Push blocked: \`npm run verify:changed\` failed. Fix the failures below, commit, then push again."
  fi
  echo "Full output: $log_file"
  echo
  tail -n 40 "$log_file"
} >&2
exit 2
