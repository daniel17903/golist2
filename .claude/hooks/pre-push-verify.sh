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

# Cheap, Node-free prefilter on the `command` field only (not the description):
# does it contain `git [global options] push` as a subcommand? Deliberately a
# superset of is-git-push.mjs (it ignores quoting and heredocs, which only narrow
# the real check), so a "no" here is always safe and `git log --grep=push` or
# `git commit -m "push"` never start Node or Nix.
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

arg="(\"[^\"]*\"|'[^']*'|(\\\\.|[^[:space:]\\\\])+)"
push_re="(^|[[:space:];&|(/])git(([[:space:]]+(-C|-c)[[:space:]]+${arg})|([[:space:]]+-[^[:space:]]*))*[[:space:]]+push([^[:alnum:]_]|\$)"
if [[ ! $command_text =~ $push_re ]]; then
  exit 0
fi

project_dir="${CLAUDE_PROJECT_DIR:-$(cd "$(dirname "$0")/../.." && pwd)}"

# From here on the command looks like a push. Node may be missing from the hook's
# PATH (e.g. NixOS, where it only exists in the flake's dev shell); then run every
# Node call through `nix develop`. Without Node and without Nix the push can't be
# verified, so block it instead of letting it through unchecked.
in_env=()
if ! command -v node >/dev/null 2>&1; then
  if command -v nix >/dev/null 2>&1 && [ -f "$project_dir/flake.nix" ]; then
    in_env=(nix develop "$project_dir" -c)
  else
    {
      echo "Push blocked: cannot verify it, \`node\` is not on PATH and there is no Nix flake fallback"
      echo "(needs \`nix\` plus $project_dir/flake.nix). Install Node >= 24.22.1 or Nix, then push again."
      echo "(Matched as a push by a text pattern; a command that only mentions \"git push\" in quotes can be blocked this way too.)"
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

# Claude Code treats a hook timeout as "no objection" and runs the push, so enforce
# our own limit below the registered timeout (settings.json: 1800 s).
limit="${PRE_PUSH_VERIFY_TIMEOUT:-1500}"
limiter=()
if command -v timeout >/dev/null 2>&1; then
  limiter=(timeout -k 10 "$limit")
elif command -v gtimeout >/dev/null 2>&1; then
  limiter=(gtimeout -k 10 "$limit")
fi

log_file="$(mktemp -t golist-verify.XXXXXX)"
(cd "$project_dir" && ${limiter[@]+"${limiter[@]}"} ${in_env[@]+"${in_env[@]}"} npm run --silent verify:changed) >"$log_file" 2>&1
status=$?
if [ "$status" -eq 0 ]; then
  rm -f "$log_file"
  exit 0
fi

{
  if [ "$status" -eq 124 ] || [ "$status" -eq 137 ]; then
    echo "Push blocked: \`npm run verify:changed\` did not finish within ${limit}s (timed out). Run it yourself, fix or speed up whatever hangs, then push again."
  else
    echo "Push blocked: \`npm run verify:changed\` failed. Fix the failures below, commit, then push again."
  fi
  echo "Full output: $log_file"
  echo
  tail -n 40 "$log_file"
} >&2
exit 2
