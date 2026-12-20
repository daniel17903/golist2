// Tests pre-push-verify.sh the way Claude Code runs it: with the exact command string
// registered in .claude/settings.json, from a project directory whose path contains
// spaces, and with a PATH that has no /bin/bash and (mostly) no `node`.
// `nix` is a stub that records its arguments and runs the command with the real Node.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const hooksDir = path.dirname(fileURLToPath(import.meta.url));
const settings = JSON.parse(readFileSync(path.join(hooksDir, "..", "settings.json"), "utf8"));
const registered = settings.hooks.PreToolUse.find((entry) => entry.matcher === "Bash").hooks[0];
const sessionStart = settings.hooks.SessionStart[0].hooks[0];
const which = (tool) => spawnSync("sh", ["-c", `command -v ${tool}`], { encoding: "utf8" }).stdout.trim();
const bash = which("bash");
const sh = which("sh");
const tools = ["bash", "cat", "dirname", "mktemp", "rm", "tail", "mkdir", "sleep", "timeout", "env"];

function setup({ withNix, withFlake = true, verify = "exit 0" }) {
  const root = mkdtempSync(path.join(tmpdir(), "golist hook test-"));
  const bin = path.join(root, "bin");
  const project = path.join(root, "my project");
  mkdirSync(bin);
  mkdirSync(path.join(project, ".claude"), { recursive: true });
  cpSync(hooksDir, path.join(project, ".claude", "hooks"), { recursive: true });
  if (withFlake) writeFileSync(path.join(project, "flake.nix"), "{}\n");
  for (const tool of tools) {
    const found = which(tool);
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
if [ "$1" = node ]; then shift; [ -n "$STUB_CLASSIFIER_SILENT" ] && exit 0; exec "${process.execPath}" "$@"; fi
${verify}
`,
    );
    chmodSync(path.join(bin, "nix"), 0o755);
  }
  return { bin, project, log };
}

// `sh -c <registered command>` with CLAUDE_PROJECT_DIR set, like Claude Code does.
function run(env, command, extraEnv = {}, hook = registered, description = "") {
  return spawnSync(sh, ["-c", hook.command], {
    input: JSON.stringify({ tool_name: "Bash", tool_input: { command, description } }),
    encoding: "utf8",
    env: { PATH: env.bin, CLAUDE_PROJECT_DIR: env.project, ...extraEnv },
  });
}

const nixCalls = (env) => (existsSync(env.log) ? readFileSync(env.log, "utf8").trim().split("\n") : []);

test("the registered hook commands start bash explicitly and quote the project path", () => {
  for (const hook of [registered, sessionStart]) {
    assert.match(hook.command, /^bash "\$CLAUDE_PROJECT_DIR\/\.claude\/hooks\/[\w-]+\.sh"$/);
  }
  assert.ok(registered.timeout > 0);
});

test("the hook scripts use an env shebang (no /bin/bash on NixOS)", () => {
  for (const file of ["pre-push-verify.sh", "session-start.sh"]) {
    assert.equal(readFileSync(path.join(hooksDir, file), "utf8").split("\n")[0], "#!/usr/bin/env bash");
  }
});

test("registered command, path with spaces, no node and no nix: a push is blocked with a clear message", () => {
  const result = run(setup({ withNix: false }), "git push");
  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /Push blocked/);
});

test("without node and nix, text patterns that look like a push are blocked, even with spaces and global options", () => {
  const env = setup({ withNix: false });
  for (const command of [
    "git push -u origin b",
    'git -C "/a b" push',
    "git -C /a\\ b push",
    "git -c user.name=x push",
    'git commit -m "x" && git push',
    "cd x; git push origin main",
  ]) {
    assert.equal(run(env, command).status, 2, command);
  }
});

test("without node and nix, commands that are no push are not blocked (and never start nix)", () => {
  const env = setup({ withNix: false });
  for (const command of [
    "git log --grep=push",
    "git log --oneline -5",
    "git status",
    "ls -la",
    "digit push",
    "git pull --rebase",
    "git config alias.push-all push",
    "echo pushing",
  ]) {
    const result = run(env, command);
    assert.equal(result.status, 0, `${command}: ${result.stderr}`);
  }
});

test("the description field is not searched for pushes", () => {
  const result = run(setup({ withNix: false }), "git log --oneline", {}, registered, "show history before git push");
  assert.equal(result.status, 0, result.stderr);
});

test("without node and without a flake.nix the push is blocked", () => {
  const result = run(setup({ withNix: true, withFlake: false }), "git push");
  assert.equal(result.status, 2);
});

test("without node, a push is classified and verified through nix develop; passing verify lets it through", () => {
  const env = setup({ withNix: true });
  const result = run(env, "git push -u origin b");
  assert.equal(result.status, 0, result.stderr);
  const calls = nixCalls(env);
  assert.equal(calls.length, 2);
  assert.match(calls[0], new RegExp(`^develop ${env.project} -c node .*is-git-push\\.mjs$`));
  assert.match(calls[1], new RegExp(`^develop ${env.project} -c npm run --silent verify:changed$`));
});

test("without node, a failing verify blocks the push", () => {
  const result = run(setup({ withNix: true, verify: "exit 1" }), "git push");
  assert.equal(result.status, 2);
  assert.match(result.stderr, /verify:changed. failed/);
});

test("a verify that outlives the internal time limit blocks the push (a hook timeout would let it through)", () => {
  const started = Date.now();
  const result = run(setup({ withNix: true, verify: "sleep 30" }), "git push", { PRE_PUSH_VERIFY_TIMEOUT: "1" });
  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /timed out/);
  assert.ok(Date.now() - started < 15_000);
});

test("without node, a non-push mentioning push in quotes is classified by is-git-push.mjs through nix and passes", () => {
  const env = setup({ withNix: true });
  const result = run(env, 'git commit -m "fix before git push"');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(nixCalls(env).length, 1); // only the classification, no verify
});

test("a command without any push never starts nix", () => {
  const env = setup({ withNix: true });
  assert.equal(run(env, "git log --grep=push").status, 0);
  assert.equal(nixCalls(env).length, 0);
});

test("a delete-only push is classified as no push through nix", () => {
  const env = setup({ withNix: true });
  assert.equal(run(env, "git push origin --delete old").status, 0);
  assert.equal(nixCalls(env).length, 1);
});

test("a classifier that prints nothing is no reason to let a push through", () => {
  const result = run(setup({ withNix: true }), "git push", { STUB_CLASSIFIER_SILENT: "1" });
  assert.equal(result.status, 2);
  assert.match(result.stderr, /gave no answer/);
});
