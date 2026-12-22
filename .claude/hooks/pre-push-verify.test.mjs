// Tests pre-push-verify.sh the way Claude Code runs it: with the exact command string
// registered in .claude/settings.json, from a project directory whose path contains
// spaces, and with a PATH that has no /bin/bash and (mostly) no `node`.
// `nix` is a stub that records its arguments and runs the command with the real Node.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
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
const flockBin = which("flock");

// `playwright` is what `verify:changed --needs-playwright` answers; `withFlock` puts flock and date on the PATH.
function setup(t, { withNix = false, withNode = false, withFlake = true, verify = "exit 0", classify = "", playwright = "no", withFlock = false }) {
  const root = mkdtempSync(path.join(tmpdir(), "golist hook test-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const bin = path.join(root, "bin");
  const project = path.join(root, "my project");
  mkdirSync(bin);
  mkdirSync(path.join(project, ".claude"), { recursive: true });
  mkdirSync(path.join(project, "scripts"), { recursive: true });
  cpSync(hooksDir, path.join(project, ".claude", "hooks"), { recursive: true });
  if (withFlake) writeFileSync(path.join(project, "flake.nix"), "{}\n");
  // The real lock library, as the hook finds it in the project.
  cpSync(path.join(hooksDir, "..", "..", "scripts", "playwright-lock.sh"), path.join(project, "scripts", "playwright-lock.sh"), { recursive: true });
  for (const tool of withFlock ? [...tools, "flock", "date"] : tools) {
    const found = tool === "flock" ? flockBin : which(tool);
    if (found) symlinkSync(found, path.join(bin, tool));
  }
  const log = path.join(root, "nix.log");
  if (withNode) {
    // The real Node, and an `npm` stub standing in for `npm run verify:changed`.
    symlinkSync(process.execPath, path.join(bin, "node"));
    writeFileSync(
      path.join(bin, "npm"),
      `#!${bash}\necho "npm $*" >> "${log}"\ncase "$*" in *--needs-playwright*) echo ${playwright}; exit 0;; esac\n${verify}\n`,
    );
    chmodSync(path.join(bin, "npm"), 0o755);
  }
  if (withNix) {
    writeFileSync(
      path.join(bin, "nix"),
      `#!${bash}
echo "$*" >> "${log}"
[ "$1" = develop ] || exit 64
shift 3 # develop <dir> -c
case "$*" in *--needs-playwright*) echo ${playwright}; exit 0;; esac
${classify}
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

// Like run(), without blocking the event loop (a helper process is running meanwhile).
function runAsync(env, command, extraEnv = {}) {
  return new Promise((resolve) => {
    const child = spawn(sh, ["-c", registered.command], { env: { PATH: env.bin, CLAUDE_PROJECT_DIR: env.project, ...extraEnv } });
    let stderr = "";
    child.stderr.on("data", (chunk) => (stderr += chunk));
    child.stdout.resume();
    child.on("close", (status) => resolve({ status, stderr }));
    child.stdin.end(JSON.stringify({ tool_name: "Bash", tool_input: { command, description: "" } }));
  });
}

const nixCalls = (env) => (existsSync(env.log) ? readFileSync(env.log, "utf8").trim().split("\n") : []);

test("the registered hook commands start bash explicitly and quote the project path", (t) => {
  for (const hook of [registered, sessionStart]) {
    assert.match(hook.command, /^bash "\$CLAUDE_PROJECT_DIR\/\.claude\/hooks\/[\w-]+\.sh"$/);
  }
  assert.ok(registered.timeout > 0);
});

test("the hook scripts use an env shebang (no /bin/bash on NixOS)", (t) => {
  for (const file of ["pre-push-verify.sh", "session-start.sh"]) {
    assert.equal(readFileSync(path.join(hooksDir, file), "utf8").split("\n")[0], "#!/usr/bin/env bash");
  }
});

test("registered command, path with spaces, no node and no nix: a push is blocked with a clear message", (t) => {
  const result = run(setup(t, { withNix: false }), "git push");
  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /Push blocked/);
});

// Pushes the real classifier (is-git-push.mjs) recognises, including quoted/escaped option values.
const pushes = [
  "git push",
  "git push -u origin b",
  'git -C "/a b" push',
  "git -C /a\\ b push",
  "git -c user.name=x push",
  'git -c user.name="John Doe" push',
  "git -c core.sshCommand='ssh -i /key' push",
  'git -c http.extraHeader="Authorization: Bearer tok" push',
  'git --git-dir="/tmp/my repo" push',
  'git --work-tree="/tmp/my repo" push',
  "git --git-dir=/a\\ b push",
  'git -C /a/"b c" push',
  'git -C "/a \\"b\\"" push',
  'git commit -m "x" && git push',
  "cd x; git push origin main",
  "/usr/bin/git push origin main",
  "git --no-pager push",
  "(git push)",
  "env X=1 git push",
  "cat > a <<'EOF' && git push\nbody\nEOF",
];

test("stage 2 (no node, no nix): the structured pattern blocks every push of the matrix, even with spaces and quotes in option values", (t) => {
  const env = setup(t, {});
  for (const command of pushes) {
    const result = run(env, command);
    assert.equal(result.status, 2, `${command}: ${result.stderr}`);
  }
});

test("stage 1 (with nix): the broad prefilter never lets a push of the matrix through without classification", (t) => {
  // verify fails, so exit 2 proves the classifier ran and said yes; the log proves it ran at all.
  for (const command of pushes) {
    const env = setup(t, { withNix: true, verify: "exit 1" });
    const result = run(env, command);
    assert.equal(result.status, 2, `${command}: ${result.stderr}`);
    assert.match(nixCalls(env)[0], /is-git-push\.mjs$/, command);
  }
});

test("stage 1 (with node on PATH): the matrix is classified by Node and verified", (t) => {
  for (const command of pushes) {
    const env = setup(t, { withNode: true, verify: "exit 1" });
    const result = run(env, command);
    assert.equal(result.status, 2, `${command}: ${result.stderr}`);
    assert.match(readFileSync(env.log, "utf8"), /npm run --silent verify:changed/, command);
  }
});

test("without node and nix, commands that are no push are not blocked (and never start nix)", (t) => {
  const env = setup(t, { withNix: false });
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

test("the description field is not searched for pushes", (t) => {
  const result = run(setup(t, { withNix: false }), "git log --oneline", {}, registered, "show history before git push");
  assert.equal(result.status, 0, result.stderr);
});

test("without node and without a flake.nix the push is blocked", (t) => {
  const result = run(setup(t, { withNix: true, withFlake: false }), "git push");
  assert.equal(result.status, 2);
});

test("without node, a push is classified and verified through nix develop; passing verify lets it through", (t) => {
  const env = setup(t, { withNix: true });
  const result = run(env, "git push -u origin b");
  assert.equal(result.status, 0, result.stderr);
  const calls = nixCalls(env);
  assert.equal(calls.length, 3);
  assert.match(calls[0], new RegExp(`^develop ${env.project} -c node .*is-git-push\\.mjs$`));
  assert.match(calls[1], new RegExp(`^develop ${env.project} -c npm run --silent verify:changed -- --needs-playwright$`));
  assert.match(calls[2], new RegExp(`^develop ${env.project} -c npm run --silent verify:changed$`));
});

test("without node, a failing verify blocks the push", (t) => {
  const result = run(setup(t, { withNix: true, verify: "exit 1" }), "git push");
  assert.equal(result.status, 2);
  assert.match(result.stderr, /verify:changed. failed/);
});

test("a verify that outlives the internal time limit blocks the push (a hook timeout would let it through)", (t) => {
  const started = Date.now();
  const result = run(setup(t, { withNix: true, verify: "sleep 30" }), "git push", { PRE_PUSH_VERIFY_TIMEOUT: "1" });
  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /timed out/);
  assert.ok(Date.now() - started < 15_000);
});

test("without node, a non-push mentioning push in quotes is classified by is-git-push.mjs through nix and passes", (t) => {
  const env = setup(t, { withNix: true });
  const result = run(env, 'git commit -m "fix before git push"');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(nixCalls(env).length, 1); // only the classification, no verify
});

test("commands without the words git and push never start nix", (t) => {
  const env = setup(t, { withNix: true });
  for (const command of ["git log --oneline", "git status", "ls -la", "git pull", "echo push"]) {
    assert.equal(run(env, command).status, 0, command);
  }
  assert.equal(nixCalls(env).length, 0);
});

test("with nix, `git log --grep=push` is classified (not a push) and passes", (t) => {
  const env = setup(t, { withNix: true });
  assert.equal(run(env, "git log --grep=push").status, 0);
  assert.equal(nixCalls(env).length, 1);
});

test("a delete-only push is classified as no push through nix", (t) => {
  const env = setup(t, { withNix: true });
  assert.equal(run(env, "git push origin --delete old").status, 0);
  assert.equal(nixCalls(env).length, 1);
});

test("a classifier that prints nothing is no reason to let a push through", (t) => {
  const result = run(setup(t, { withNix: true }), "git push", { STUB_CLASSIFIER_SILENT: "1" });
  assert.equal(result.status, 2);
  assert.match(result.stderr, /gave no answer/);
});

test("a classification that hangs (cold Nix) is cut off by the shared time budget and blocks the push", (t) => {
  const started = Date.now();
  const env = setup(t, { withNix: true, classify: '[ "$1" = node ] && sleep 30' });
  const result = run(env, "git push", { PRE_PUSH_VERIFY_TIMEOUT: "1" });
  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /classifying the command.*timed out/);
  assert.ok(Date.now() - started < 10_000, `took ${Date.now() - started} ms`);
});

test("classification and verification share one budget", (t) => {
  // Classification takes ~2 s of a 3 s budget; verify then hangs and must be cut after ~1 s, not 3 s.
  const env = setup(t, { withNix: true, classify: '[ "$1" = node ] && sleep 2', verify: "sleep 30" });
  const started = Date.now();
  const result = run(env, "git push", { PRE_PUSH_VERIFY_TIMEOUT: "3" });
  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /verify:changed. did not finish/);
  assert.ok(Date.now() - started < 4800, `took ${Date.now() - started} ms`);
});

// --- Playwright lock (scripts/playwright-lock.sh) -----------------------------------------------

// Holds the lock file the way another agent's Playwright run does, until the returned child is killed.
async function holdLock(t, lockPath, seconds = 60) {
  // Own process group: killing the group ends `sleep` too, which is what really holds the descriptor.
  const holder = spawn(flockBin, [lockPath, "sleep", String(seconds)], { stdio: "ignore", detached: true });
  holder.release = () => {
    try {
      process.kill(-holder.pid);
    } catch {}
  };
  t.after(holder.release);
  for (let i = 0; i < 100; i++) {
    if (spawnSync(flockBin, ["-n", lockPath, "true"]).status !== 0) return holder; // busy = held
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error("the helper process never took the lock");
}
const lockTest = flockBin ? test : test.skip;
const lockFile = (env) => path.join(path.dirname(env.bin), "pw.lock");
const lockEnv = (env, extra = {}) => ({ GOLIST_PLAYWRIGHT_LOCK: lockFile(env), ...extra });
const isLocked = (env) => spawnSync(flockBin, ["-n", lockFile(env), "true"]).status !== 0;

lockTest("a push whose verify needs Playwright runs it with the lock held, even through nix", (t) => {
  for (const withNode of [true, false]) {
    // verify:changed -> test:e2e must see the inherited lock (GOLIST_PLAYWRIGHT_LOCK_HELD_BY) and not wait for it again.
    const env = setup(t, { withFlock: true, withNode, withNix: !withNode, playwright: "yes", verify: 'echo "held-by=${GOLIST_PLAYWRIGHT_LOCK_HELD_BY:-none}" >> "$LOG"' });
    const result = run(env, "git push", lockEnv(env, { LOG: env.log }));
    assert.equal(result.status, 0, result.stderr);
    assert.match(readFileSync(env.log, "utf8"), /held-by=\d+/, "verify:changed gets GOLIST_PLAYWRIGHT_LOCK_HELD_BY");
    assert.equal(isLocked(env), false, "the lock is released when the hook ends");
  }
});

lockTest("the lock is really held while verify:changed runs", (t) => {
  const env = setup(t, { withFlock: true, withNode: true, playwright: "yes" });
  writeFileSync(
    path.join(env.bin, "npm"),
    `#!${bash}\ncase "$*" in *--needs-playwright*) echo yes; exit 0;; esac\n${flockBin} -n "${lockFile(env)}" true && echo FREE >> "${env.log}" || echo BUSY >> "${env.log}"\n`,
  );
  chmodSync(path.join(env.bin, "npm"), 0o755);
  assert.equal(run(env, "git push", lockEnv(env)).status, 0);
  assert.equal(readFileSync(env.log, "utf8").trim(), "BUSY");
});

lockTest("the lock does not outlive the hook through a leaked child process", (t) => {
  const env = setup(t, { withFlock: true, withNode: true, playwright: "yes" });
  writeFileSync(
    path.join(env.bin, "npm"),
    `#!${bash}\ncase "$*" in *--needs-playwright*) echo yes; exit 0;; esac\nsleep 20 >/dev/null 2>&1 &\nexit 0\n`,
  );
  chmodSync(path.join(env.bin, "npm"), 0o755);
  assert.equal(run(env, "git push", lockEnv(env)).status, 0);
  assert.equal(isLocked(env), false, "a leaked dev server must not keep the machine-wide lock");
});

lockTest("a held lock: the hook prints that it waits, then runs verify once the lock is free", async (t) => {
  const env = setup(t, { withFlock: true, withNode: true, playwright: "yes" });
  const holder = await holdLock(t, lockFile(env));
  setTimeout(holder.release, 1500);
  const result = await runAsync(env, "git push", lockEnv(env));
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stderr, /waiting for the Playwright lock held by/);
  assert.match(result.stderr, /acquired the Playwright lock after waiting [12]s/);
  assert.match(readFileSync(env.log, "utf8"), /npm run --silent verify:changed$/m);
});

lockTest("waiting for the lock does not use up the verify budget", async (t) => {
  // Waits ~2 s for the lock with a 3 s verify budget; verify itself takes 2 s. If the wait counted, verify would time out.
  const env = setup(t, { withFlock: true, withNode: true, playwright: "yes", verify: "sleep 2" });
  const holder = await holdLock(t, lockFile(env));
  setTimeout(holder.release, 2000);
  const result = await runAsync(env, "git push", lockEnv(env, { PRE_PUSH_VERIFY_TIMEOUT: "3" }));
  assert.equal(result.status, 0, result.stderr);
});

lockTest("a lock that stays held beyond its own cap BLOCKS the push and verify never runs", async (t) => {
  const env = setup(t, { withFlock: true, withNode: true, playwright: "yes" });
  await holdLock(t, lockFile(env));
  const started = Date.now();
  const result = await runAsync(env, "git push", lockEnv(env, { PRE_PUSH_LOCK_TIMEOUT: "2" }));
  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /Push blocked: the Playwright lock was not free within 2s/);
  assert.match(result.stderr, /gave up after 2s/);
  assert.ok(Date.now() - started < 10_000, `took ${Date.now() - started} ms`);
  assert.doesNotMatch(readFileSync(env.log, "utf8"), /verify:changed$/m, "verify must not run without the lock");
});

lockTest("no Playwright needed: no lock is taken, a held lock does not matter", async (t) => {
  const env = setup(t, { withFlock: true, withNode: true, playwright: "no" });
  await holdLock(t, lockFile(env));
  const result = await runAsync(env, "git push", lockEnv(env, { PRE_PUSH_LOCK_TIMEOUT: "1" }));
  assert.equal(result.status, 0, result.stderr);
  assert.doesNotMatch(result.stderr, /Playwright lock/);
});

lockTest("CI=true: no lock even when verify needs Playwright", async (t) => {
  const env = setup(t, { withFlock: true, withNode: true, playwright: "yes" });
  await holdLock(t, lockFile(env));
  const result = await runAsync(env, "git push", lockEnv(env, { CI: "true", PRE_PUSH_LOCK_TIMEOUT: "1" }));
  assert.equal(result.status, 0, result.stderr);
});

test("without flock the push is verified without a lock (and says so)", (t) => {
  const env = setup(t, { withFlock: false, withNode: true, playwright: "yes" });
  const result = run(env, "git push", lockEnv(env));
  assert.equal(result.status, 0, result.stderr);
  assert.match(readFileSync(env.log, "utf8"), /verify:changed$/m);
  // On exit 0 Claude Code shows no stderr, so read the notice from a push that is blocked for another reason.
  const failing = setup(t, { withFlock: false, withNode: true, playwright: "yes", verify: "exit 1" });
  const blocked = run(failing, "git push", lockEnv(failing));
  assert.equal(blocked.status, 2);
  assert.match(blocked.stderr, /flock not found; running without the machine-wide Playwright lock/);
});

test("a failing `--needs-playwright` query is treated as 'needs Playwright' (takes the lock instead of skipping it)", async (t) => {
  if (!flockBin) return t.skip("no flock");
  const env = setup(t, { withFlock: true, withNode: true });
  writeFileSync(path.join(env.bin, "npm"), `#!${bash}\ncase "$*" in *--needs-playwright*) exit 3;; esac\necho "npm $*" >> "${env.log}"\n`);
  chmodSync(path.join(env.bin, "npm"), 0o755);
  await holdLock(t, lockFile(env));
  const result = await runAsync(env, "git push", lockEnv(env, { PRE_PUSH_LOCK_TIMEOUT: "1" }));
  assert.equal(result.status, 2, result.stderr);
  assert.match(result.stderr, /Playwright lock was not free/);
});

test("the registered hook timeout leaves room for the lock wait cap plus the verify budget", () => {
  const source = readFileSync(path.join(hooksDir, "pre-push-verify.sh"), "utf8");
  const defaults = [...source.matchAll(/PRE_PUSH_(?:VERIFY|LOCK)_TIMEOUT:-(\d+)/g)].map((match) => Number(match[1]));
  assert.equal(defaults.length, 2);
  assert.ok(registered.timeout >= defaults[0] + defaults[1] + 120, `${registered.timeout} s is too small for ${defaults}`);
});
