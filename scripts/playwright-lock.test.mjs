// Tests for scripts/with-playwright-lock.sh / playwright-lock.sh: run with `node --test scripts/playwright-lock.test.mjs`.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const scriptsDir = path.dirname(fileURLToPath(import.meta.url));
const wrapper = path.join(scriptsDir, "with-playwright-lock.sh");
const which = (tool) => spawnSync("sh", ["-c", `command -v ${tool}`], { encoding: "utf8" }).stdout.trim();
const flockBin = which("flock");
const bash = which("bash");
const lockTest = flockBin ? test : test.skip;

function setup(t) {
  const dir = mkdtempSync(path.join(tmpdir(), "golist-lock-test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return { dir, lock: path.join(dir, "pw.lock"), out: path.join(dir, "out.log") };
}

// Runs the wrapper; resolves with { status, stdout, stderr, signal }.
function wrap(env, args, extraEnv = {}) {
  const child = spawn(bash, [wrapper, ...args], {
    env: { PATH: process.env.PATH, GOLIST_PLAYWRIGHT_LOCK: env.lock, ...extraEnv },
    detached: true,
  });
  let stdout = "";
  let stderr = "";
  child.stdout.on("data", (chunk) => (stdout += chunk));
  child.stderr.on("data", (chunk) => (stderr += chunk));
  const done = new Promise((resolve) => child.on("close", (status, signal) => resolve({ status, signal, stdout, stderr })));
  return { child, done, stderr: () => stderr };
}

const isLocked = (lock) => spawnSync(flockBin, ["-n", lock, "true"]).status !== 0;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(condition, what) {
  for (let i = 0; i < 200; i++) {
    if (condition()) return;
    await sleep(25);
  }
  throw new Error(`timed out waiting for ${what}`);
}
// A command for the wrapper that logs "start"/"end" with timestamps around a pause.
const logged = (env, name, ms) => [bash, "-c", `echo "start ${name} $(date +%s%N)" >> "${env.out}"; sleep ${ms / 1000}; echo "end ${name} $(date +%s%N)" >> "${env.out}"`];

lockTest("two parallel runs execute one after the other, and the second one says it waited", async (t) => {
  const env = setup(t);
  const first = wrap(env, logged(env, "a", 1500));
  await until(() => existsSync(env.out), "the first run to start");
  const second = wrap(env, logged(env, "b", 300));
  const [a, b] = await Promise.all([first.done, second.done]);
  assert.equal(a.status, 0, a.stderr);
  assert.equal(b.status, 0, b.stderr);
  const events = readFileSync(env.out, "utf8").trim().split("\n").map((line) => line.split(" "));
  assert.deepEqual(events.map(([kind, name]) => `${kind} ${name}`), ["start a", "end a", "start b", "end b"], "no overlap");
  assert.ok(BigInt(events[1][2]) <= BigInt(events[2][2]), "b starts after a ended");
  assert.equal(a.stderr, "", "an uncontended run prints nothing");
  assert.match(b.stderr, /waiting for the Playwright lock held by pid=\d+ dir=\S+ since=[\d:]+ run=/);
  assert.match(b.stderr, /acquired the Playwright lock after waiting [12]s/);
  assert.equal(isLocked(env.lock), false, "released after both ended");
});

lockTest("the exit code of the command is passed through", async (t) => {
  const env = setup(t);
  const result = await wrap(env, [bash, "-c", "exit 7"]).done;
  assert.equal(result.status, 7);
  assert.equal(isLocked(env.lock), false);
});

lockTest("arguments with spaces and quotes reach the command unchanged", async (t) => {
  const env = setup(t);
  const result = await wrap(env, [bash, "-c", 'printf "%s|" "$@"', "x", "a b", "it's"]).done;
  assert.equal(result.stdout, "a b|it's|");
});

lockTest("the command runs with the lock held and GOLIST_PLAYWRIGHT_LOCK_HELD_BY set, and a nested wrapper does not wait for it", async (t) => {
  const env = setup(t);
  const inner = `${bash} ${wrapper} ${bash} -c 'echo nested ran'`;
  const result = await wrap(env, [bash, "-c", `[ -n "$GOLIST_PLAYWRIGHT_LOCK_HELD_BY" ] && ${flockBin} -n "${env.lock}" true; echo "locked-by-outer=$? held=$GOLIST_PLAYWRIGHT_LOCK_HELD_BY"; ${inner}`], {
    GOLIST_PLAYWRIGHT_LOCK_TIMEOUT: "2",
  }).done;
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /locked-by-outer=1 held=\d+/, "the flock probe inside fails, so the lock is held");
  assert.match(result.stdout, /nested ran/);
  assert.equal(result.stderr, "", "the nested wrapper neither waits nor complains");
});

lockTest("a lock that stays held is waited for with progress output, then the command is NOT run (exit 75)", async (t) => {
  const env = setup(t);
  const holder = wrap(env, [bash, "-c", "sleep 30"]);
  await until(() => isLocked(env.lock), "the holder to take the lock");
  const started = Date.now();
  const result = await wrap(env, logged(env, "never", 10), { GOLIST_PLAYWRIGHT_LOCK_TIMEOUT: "2" }).done;
  assert.equal(result.status, 75, result.stderr);
  assert.match(result.stderr, /waiting for the Playwright lock held by pid=\d+/);
  assert.match(result.stderr, /gave up after [23]s: the Playwright lock is still held by pid=\d+/);
  assert.ok(Date.now() - started < 8000);
  assert.equal(existsSync(env.out), false, "the command must not have run");
  process.kill(-holder.child.pid);
});

lockTest("CI=true: no lock, a held lock does not matter", async (t) => {
  const env = setup(t);
  const holder = wrap(env, [bash, "-c", "sleep 30"]);
  await until(() => isLocked(env.lock), "the holder to take the lock");
  const result = await wrap(env, [bash, "-c", "echo ran"], { CI: "true", GOLIST_PLAYWRIGHT_LOCK_TIMEOUT: "1" }).done;
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, "ran\n");
  assert.equal(result.stderr, "");
  process.kill(-holder.child.pid);
});

test("without flock the command runs anyway, with a notice", async (t) => {
  const env = setup(t);
  const bin = path.join(env.dir, "bin");
  mkdirSync(bin);
  for (const tool of ["bash", "dirname", "date", "sleep"]) symlinkSync(which(tool), path.join(bin, tool));
  const result = await wrap(env, [bash, "-c", "echo ran"], { PATH: bin }).done;
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, "ran\n");
  assert.match(result.stderr, /flock not found; running without the machine-wide Playwright lock/);
});

test("a lock file that cannot be opened does not stop the run", async (t) => {
  const env = setup(t);
  const result = await wrap({ ...env, lock: path.join(env.dir, "missing-dir", "pw.lock") }, [bash, "-c", "echo ran"]).done;
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, "ran\n");
  if (flockBin) assert.match(result.stderr, /cannot open .*running without the machine-wide Playwright lock/);
});

lockTest("the lock is gone the moment the wrapper is killed (SIGKILL), even if the command keeps running", async (t) => {
  const env = setup(t);
  const running = wrap(env, [bash, "-c", "sleep 30 >/dev/null 2>&1 & echo $! > " + path.join(env.dir, "child.pid") + "; wait"]);
  await until(() => existsSync(path.join(env.dir, "child.pid")) && isLocked(env.lock), "the run to hold the lock");
  running.child.kill("SIGKILL");
  await running.done;
  assert.equal(isLocked(env.lock), false, "no stale lock after SIGKILL");
  try {
    process.kill(Number(readFileSync(path.join(env.dir, "child.pid"), "utf8")));
  } catch {}
});

lockTest("a leaked background process of the command does not keep the lock after the command ended", async (t) => {
  const env = setup(t);
  const result = await wrap(env, [bash, "-c", "sleep 20 >/dev/null 2>&1 & echo started"]).done;
  assert.equal(result.status, 0, result.stderr);
  assert.equal(isLocked(env.lock), false, "the lock belongs to the wrapper, not to leftovers of the suite");
});

lockTest("Ctrl+C style signal to the process group ends the run and releases the lock", async (t) => {
  const env = setup(t);
  const running = wrap(env, [bash, "-c", "sleep 30"]);
  await until(() => isLocked(env.lock), "the run to hold the lock");
  process.kill(-running.child.pid, "SIGINT");
  const result = await running.done;
  assert.notEqual(result.status, 0);
  await until(() => !isLocked(env.lock), "the lock to be released");
});

test("no command is a usage error", async (t) => {
  const env = setup(t);
  const result = await wrap(env, []).done;
  assert.equal(result.status, 64);
  assert.match(result.stderr, /usage/);
});

test("the test:e2e and test:visual scripts of apps/web go through the lock wrapper", () => {
  const scripts = JSON.parse(readFileSync(path.join(scriptsDir, "..", "apps", "web", "package.json"), "utf8")).scripts;
  for (const name of ["test:e2e", "test:visual", "test:visual:baseline"]) {
    assert.match(scripts[name], /bash \.\.\/\.\.\/scripts\/with-playwright-lock\.sh playwright test/, name);
  }
});

test("verify.mjs --needs-playwright prints only yes/no (the pre-push hook takes the lock only for yes)", (t) => {
  const verify = path.join(scriptsDir, "verify.mjs");
  const answer = (args, cwd) => spawnSync(process.execPath, [verify, ...args, "--needs-playwright"], { cwd, encoding: "utf8" });
  assert.equal(answer(["--full"]).stdout, "yes\n");
  assert.equal(answer([]).stdout, "no\n");
  // --changed with nothing changed: no checks at all, so no Playwright and no other output.
  const repo = setup(t).dir;
  const git = (...args) => spawnSync("git", args, { cwd: repo, encoding: "utf8" });
  git("init", "-q");
  git("-c", "user.name=t", "-c", "user.email=t@example.com", "commit", "-q", "--allow-empty", "-m", "init");
  const unchanged = answer(["--changed", "--base", "HEAD"], repo);
  assert.equal(unchanged.status, 0, unchanged.stderr);
  assert.equal(unchanged.stdout, "no\n");
  // A changed Playwright spec selects the E2E check.
  mkdirSync(path.join(repo, "apps", "web", "e2e"), { recursive: true });
  writeFileSync(path.join(repo, "apps", "web", "e2e", "x.spec.ts"), "");
  assert.equal(answer(["--changed", "--base", "HEAD"], repo).stdout, "yes\n");
});
