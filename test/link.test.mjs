import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";

import { SHIM_MARKER, shimText } from "../core/src/commands/link.mjs";
import { fakePath, REPO_ROOT, runBridge, tempDir } from "./support.mjs";

const ENTRY = path.join(REPO_ROOT, "core", "bin", "bridge.mjs");

function setupLink(t, args, extraEnv = {}) {
  const binDir = path.join(tempDir(t), "bin");
  const env = { PATH: fakePath(t, ["codex"]), HOME: tempDir(t), ...extraEnv };
  const run = (more) => runBridge(["setup", ...more, "--bin-dir", binDir], env);
  return { binDir, env, run, first: args ? run(args) : null };
}

test("--link creates an executable bridge that runs this copy", (t) => {
  const { binDir, env, first } = setupLink(t, ["--link"]);
  assert.equal(first.code, 0, first.stderr);
  const shim = path.join(binDir, "bridge");
  assert.match(first.stdout, new RegExp(`^Created ${shim}; it runs ${ENTRY}\\.`));
  assert.match(first.stdout, /is not on your PATH/);
  assert.equal(fs.statSync(shim).mode & 0o111, 0o111);

  const ran = spawnSync(shim, ["setup", "--target", "codex", "--json"], { env, encoding: "utf8" });
  assert.equal(ran.status, 0, ran.stderr);
  assert.equal(JSON.parse(ran.stdout).ready, true);
});

test("--link again replaces our own bridge, and finds it on PATH", (t) => {
  const binDir = path.join(tempDir(t), "bin");
  const env = { PATH: `${fakePath(t, ["codex"])}${path.delimiter}${binDir}` };
  runBridge(["setup", "--link", "--bin-dir", binDir], env);
  const again = runBridge(["setup", "--link", "--bin-dir", binDir, "--json"], env);
  assert.equal(again.code, 0, again.stderr);
  const result = JSON.parse(again.stdout);
  assert.equal(result.action, "replaced");
  assert.equal(result.onPath, true);
});

test("--link and --unlink leave a bridge that is not ours alone", (t) => {
  const { binDir, run } = setupLink(t, null);
  fs.mkdirSync(binDir, { recursive: true });
  const foreign = path.join(binDir, "bridge");
  fs.writeFileSync(foreign, "#!/bin/sh\necho someone else's bridge\n");
  for (const flag of ["--link", "--unlink"]) {
    const result = run([flag]);
    assert.equal(result.code, 1);
    assert.match(result.stderr, /is not harness-bridge's: left alone/);
    assert.equal(fs.readFileSync(foreign, "utf8"), "#!/bin/sh\necho someone else's bridge\n");
  }
});

test("--unlink removes our bridge, and says when there is none", (t) => {
  const { binDir, run } = setupLink(t, ["--link"]);
  const removed = run(["--unlink"]);
  assert.equal(removed.code, 0, removed.stderr);
  assert.match(removed.stdout, /^Removed /);
  assert.equal(fs.existsSync(path.join(binDir, "bridge")), false);
  const again = run(["--unlink"]);
  assert.equal(again.code, 0);
  assert.match(again.stdout, /^Nothing to remove/);
});

test("a bridge whose copy is gone says what to do", (t) => {
  const dir = tempDir(t);
  const shim = path.join(dir, "bridge");
  fs.writeFileSync(shim, shimText(path.join(dir, "it's gone", "bridge.mjs")), { mode: 0o755 });
  const ran = spawnSync(shim, ["setup"], { encoding: "utf8" });
  assert.equal(ran.status, 1);
  assert.match(ran.stderr, /it's gone\/bridge\.mjs is gone .* run the setup skill with --link again/);
  assert.ok(shimText("/x").includes(SHIM_MARKER));
});

for (const args of [
  ["--link", "--unlink"],
  ["--link", "--target", "codex"],
  ["--bin-dir", "/tmp/x"],
]) {
  test(`usage error: setup ${args.join(" ")}`, (t) => {
    const result = runBridge(["setup", ...args], { PATH: fakePath(t, []) });
    assert.equal(result.code, 64);
    assert.match(result.stderr, /^bridge: /);
  });
}
