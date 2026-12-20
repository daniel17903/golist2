// Tests the Node-less fallback of pre-push-verify.sh: without `node` on PATH the
// hook must run through `nix develop`, or block the push when Nix is missing too.
// `nix` is a stub that records its arguments and runs the command with the real Node.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const hook = path.join(path.dirname(fileURLToPath(import.meta.url)), "pre-push-verify.sh");
const bash = spawnSync("sh", ["-c", "command -v bash"], { encoding: "utf8" }).stdout.trim();
const tools = ["bash", "cat", "dirname", "mktemp", "rm", "tail", "mkdir"];

function setup({ withNix, withFlake = true, verifyExit = 0 }) {
  const root = mkdtempSync(path.join(tmpdir(), "golist-hook-test-"));
  const bin = path.join(root, "bin");
  const project = path.join(root, "project");
  mkdirSync(bin);
  mkdirSync(project);
  if (withFlake) writeFileSync(path.join(project, "flake.nix"), "{}\n");
  for (const tool of tools) {
    const found = spawnSync("sh", ["-c", `command -v ${tool}`], { encoding: "utf8" }).stdout.trim();
    if (found) symlinkSync(found, path.join(bin, tool));
  }
  const log = path.join(root, "nix.log");
  if (withNix) {
    writeFileSync(
      path.join(bin, "nix"),
      `#!${bash}
echo "$*" >> "${log}"
[ "$1" = develop ] || exit 64
shift 3 # develop <dir> -c
if [ "$1" = node ]; then shift; exec "${process.execPath}" "$@"; fi
exit ${verifyExit}
`,
    );
    chmodSync(path.join(bin, "nix"), 0o755);
  }
  return { bin, project, log };
}

function run(env, command) {
  return spawnSync(bash, [hook], {
    input: JSON.stringify({ tool_input: { command } }),
    encoding: "utf8",
    env: { PATH: env.bin, CLAUDE_PROJECT_DIR: env.project },
  });
}

test("without node and nix a push is blocked with a clear message", () => {
  const result = run(setup({ withNix: false }), "git push");
  assert.equal(result.status, 2);
  assert.match(result.stderr, /Push blocked/);
});

test("without node and a flake.nix the push is blocked", () => {
  const result = run(setup({ withNix: true, withFlake: false }), "git push");
  assert.equal(result.status, 2);
});

test("without node, checks run through nix develop and a passing verify lets the push through", () => {
  const env = setup({ withNix: true });
  const result = run(env, "git push -u origin b");
  assert.equal(result.status, 0, result.stderr);
  const calls = readFileSync(env.log, "utf8").trim().split("\n");
  assert.match(calls[0], new RegExp(`^develop ${env.project} -c node .*is-git-push\\.mjs$`));
  assert.match(calls[1], new RegExp(`^develop ${env.project} -c npm run --silent verify:changed$`));
});

test("without node, a failing verify blocks the push", () => {
  const result = run(setup({ withNix: true, verifyExit: 1 }), "git push");
  assert.equal(result.status, 2);
  assert.match(result.stderr, /verify:changed. failed/);
});

test("without node, commands that are no push pass without running verify", () => {
  const env = setup({ withNix: true });
  const result = run(env, 'git commit -m "before git push"');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(readFileSync(env.log, "utf8").trim().split("\n").length, 1);
});
