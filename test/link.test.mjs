import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { main } from "../core/src/cli.mjs";
import { SHIM_MARKER, shimText } from "../core/src/commands/link.mjs";
import { capture, fakePath, posixOnly, REPO_ROOT, runBridge, tempDir } from "./support.mjs";

// --link writes a sh script, and Windows refuses it (tested in install.test.mjs).
const SKIP = posixOnly("--link writes a sh script, refused on Windows");

const ENTRY = path.join(REPO_ROOT, "core", "bin", "bridge.mjs");

function setupLink(t, args, extraEnv = {}) {
  const binDir = path.join(tempDir(t), "bin");
  const env = { PATH: fakePath(t, ["codex"]), HOME: tempDir(t), ...extraEnv };
  const run = (more) => runBridge(["setup", ...more, "--bin-dir", binDir], env);
  return { binDir, env, run, first: args ? run(args) : null };
}

test("--link creates an executable bridge that runs this copy", { skip: SKIP }, (t) => {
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

test("--link again replaces our own bridge, and finds it on PATH", { skip: SKIP }, (t) => {
  const binDir = path.join(tempDir(t), "bin");
  const env = { PATH: `${fakePath(t, ["codex"])}${path.delimiter}${binDir}` };
  runBridge(["setup", "--link", "--bin-dir", binDir], env);
  const again = runBridge(["setup", "--link", "--bin-dir", binDir, "--json"], env);
  assert.equal(again.code, 0, again.stderr);
  const result = JSON.parse(again.stdout);
  assert.equal(result.action, "replaced");
  assert.equal(result.onPath, true);
});

test("--link and --unlink leave a bridge that is not ours alone", { skip: SKIP }, (t) => {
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

test("--unlink removes our bridge, and says when there is none", { skip: SKIP }, (t) => {
  const { binDir, run } = setupLink(t, ["--link"]);
  const removed = run(["--unlink"]);
  assert.equal(removed.code, 0, removed.stderr);
  assert.match(removed.stdout, /^Removed /);
  assert.equal(fs.existsSync(path.join(binDir, "bridge")), false);
  const again = run(["--unlink"]);
  assert.equal(again.code, 0);
  assert.match(again.stdout, /^Nothing to remove/);
});

test("a bridge whose copy is gone says what to do", { skip: SKIP }, (t) => {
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

/** An in-memory folder for link and unlink: path -> text, plus files it may not read. */
function memoryFiles({ home = "/home/me", links = {}, unreadable = [] } = {}) {
  const store = new Map();
  const denied = new Set(unreadable);
  return {
    store,
    lstat: (file) => (store.has(file) || denied.has(file) ? { isFile: () => true } : undefined),
    readText(file) {
      if (denied.has(file)) throw Object.assign(new Error("EACCES"), { code: "EACCES" });
      return store.get(file);
    },
    writeExecutable: (file, text) => store.set(file, text),
    remove: (file) => store.delete(file),
    realpath: (file) => links[file] ?? file,
    homedir: () => home,
  };
}

async function setupWith(args, env, files) {
  const io = { env, stdout: capture(), stderr: capture(), files };
  const code = await main(["setup", ...args], io);
  return { code, out: io.stdout.text, err: io.stderr.text };
}

test("--link leaves a bridge it may not read alone", { skip: SKIP }, async () => {
  const files = memoryFiles({ unreadable: ["/home/me/.local/bin/bridge"] });
  const result = await setupWith(["--link"], { HOME: "/home/me" }, files);
  assert.equal(result.code, 1);
  assert.match(result.err, /\/home\/me\/\.local\/bin\/bridge exists and cannot be read: left alone/);
  assert.equal(files.store.size, 0);
});

test("--link with an empty HOME uses the home folder, not the current one", { skip: SKIP }, async () => {
  const files = memoryFiles({ home: "/home/real" });
  const result = await setupWith(["--link", "--json"], { HOME: "" }, files);
  assert.equal(JSON.parse(result.out).path, "/home/real/.local/bin/bridge");
  assert.ok(files.store.has("/home/real/.local/bin/bridge"));
});

test("--link sees its folder on PATH written with ~ or through a link", { skip: SKIP }, async () => {
  const home = { HOME: "/home/me" };
  const tilde = await setupWith(
    ["--link", "--json"],
    { ...home, PATH: "/usr/bin:~/.local/bin" },
    memoryFiles(),
  );
  assert.equal(JSON.parse(tilde.out).onPath, true);

  const linked = memoryFiles({ links: { "/home/me/bin": "/home/me/.local/bin" } });
  const viaLink = await setupWith(["--link", "--json"], { ...home, PATH: "/home/me/bin" }, linked);
  assert.equal(JSON.parse(viaLink.out).onPath, true);

  const elsewhere = await setupWith(["--link", "--json"], { ...home, PATH: "/usr/bin" }, memoryFiles());
  assert.equal(JSON.parse(elsewhere.out).onPath, false);
});
