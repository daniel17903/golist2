#!/bin/bash
# PreToolUse hook (Bash): block `git push` until `npm run verify:changed` passes.
# Exit 0 lets the command run; exit 2 blocks it and shows stderr to the agent.
set -uo pipefail

input="$(cat)"

# Fast path: most Bash calls never mention a push, skip them without parsing.
case "$input" in
  *git*push*) ;;
  *) exit 0 ;;
esac

project_dir="${CLAUDE_PROJECT_DIR:-$(cd "$(dirname "$0")/../.." && pwd)}"

# Node may be missing from the hook's PATH (e.g. NixOS, where it only exists in
# the flake's dev shell). Then run every Node call through `nix develop`; without
# Node and without Nix the push can't be verified, so block it instead of
# letting it through unchecked.
in_env=()
if ! command -v node >/dev/null 2>&1; then
  if command -v nix >/dev/null 2>&1 && [ -f "$project_dir/flake.nix" ]; then
    in_env=(nix develop "$project_dir" -c)
  else
    {
      echo "Push blocked: cannot verify it, \`node\` is not on PATH and there is no Nix flake fallback"
      echo "(needs \`nix\` plus $project_dir/flake.nix). Install Node >= 24.22.1 or Nix, then push again."
    } >&2
    exit 2
  fi
fi

# Pushes that only delete remote branches are not checked; the rules (heredocs,
# quoted text, several commands in one call) live in is-git-push.mjs.
is_push="$(printf '%s' "$input" | ${in_env[@]+"${in_env[@]}"} node "$(dirname "$0")/is-git-push.mjs")" || {
  echo "Push blocked: could not run is-git-push.mjs (exit $?); the push was not verified." >&2
  exit 2
}

if [ "$is_push" != "yes" ]; then
  exit 0
fi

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

log_file="$(mktemp -t golist-verify.XXXXXX)"
if (cd "$project_dir" && ${in_env[@]+"${in_env[@]}"} npm run --silent verify:changed) >"$log_file" 2>&1; then
  rm -f "$log_file"
  exit 0
fi

{
  echo "Push blocked: \`npm run verify:changed\` failed. Fix the failures below, commit, then push again."
  echo "Full output: $log_file"
  echo
  tail -n 40 "$log_file"
} >&2
exit 2
