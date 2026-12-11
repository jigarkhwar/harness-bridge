import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { test } from "node:test";

import { ancestryFrom, findBlockedExecutable, findExecutable, run } from "../core/src/proc.mjs";
import { posixOnly, tempDir } from "./support.mjs";

test("findExecutable skips PATH entries it cannot use", {
  skip: posixOnly("execute bits and folder permissions"),
}, (t) => {
  const root = tempDir(t);
  const notADir = path.join(root, "file");
  fs.writeFileSync(notADir, "");
  const locked = path.join(root, "locked");
  fs.mkdirSync(locked);
  const bin = path.join(root, "bin");
  fs.mkdirSync(bin);
  fs.writeFileSync(path.join(bin, "tool"), "#!/bin/sh\n");
  fs.chmodSync(path.join(bin, "tool"), 0o755);
  fs.writeFileSync(path.join(bin, "plain"), "");

  const PATH = ["", notADir, locked, path.join(root, "missing"), bin].join(path.delimiter);
  fs.chmodSync(locked, 0o000);
  try {
    assert.equal(findExecutable("tool", { PATH }), path.join(bin, "tool"));
    assert.equal(findExecutable("plain", { PATH }), null);
    assert.equal(findExecutable("tool", {}), null);
  } finally {
    // Unlock before tempDir's cleanup removes the tree.
    fs.chmodSync(locked, 0o755);
  }
});

test("findExecutable on Windows tries PATHEXT and needs no execute bit", (t) => {
  const a = tempDir(t);
  const b = tempDir(t);
  fs.writeFileSync(path.join(a, "claude.txt"), "");
  fs.writeFileSync(path.join(b, "claude.exe"), "");
  fs.writeFileSync(path.join(b, "codex.cmd"), "");
  const env = { PATH: `${a};${b}`, PATHEXT: ".COM;.EXE;.BAT;.CMD" };
  assert.equal(findExecutable("claude", env, "win32"), path.join(b, "claude.exe"));
  assert.equal(findExecutable("codex", env, "win32"), path.join(b, "codex.cmd"));
  assert.equal(findExecutable("agy", env, "win32"), null);
  // Without PATHEXT, Windows' own default list applies.
  assert.equal(findExecutable("claude", { PATH: b }, "win32"), path.join(b, "claude.exe"));
  // Elsewhere a file without the execute bit is not a match.
  assert.equal(findExecutable("claude.exe", { PATH: b }, "linux"), null);
});

test("run collects output and the exit code", async () => {
  const result = await run(process.execPath, [
    "-e",
    "console.log('out'); console.error('err'); process.exit(3)",
  ]);
  assert.deepEqual(result, { code: 3, stdout: "out\n", stderr: "err\n", timedOut: false });
});

test("run reports a command that cannot start", async () => {
  const result = await run("/no/such/command", []);
  assert.equal(result.code, null);
  assert.match(result.error, /ENOENT/);
});

test("run settles on timeout even when the command ignores SIGTERM", async () => {
  const started = Date.now();
  const result = await run(
    process.execPath,
    ["-e", "process.on('SIGTERM', () => {}); console.log('up'); setInterval(() => {}, 1000)"],
    { timeoutMs: 200, graceMs: 200 },
  );
  assert.equal(result.code, null);
  assert.equal(result.timedOut, true);
  assert.ok(Date.now() - started < 5_000);
});

test("ancestryFrom walks parents up, keeping spaces in paths", () => {
  const ps = [
    "    1     0 /sbin/launchd",
    " 5304     1 /Applications/Claude.app/Contents/MacOS/Claude",
    "91925  5304 /Users/me/Library/Application Support/Claude/claude.app/Contents/MacOS/claude",
    "99246 91925 /bin/zsh",
    "99300 99246 node",
  ].join("\n");
  assert.deepEqual(ancestryFrom(ps, 99246), [
    "/bin/zsh",
    "/Users/me/Library/Application Support/Claude/claude.app/Contents/MacOS/claude",
    "/Applications/Claude.app/Contents/MacOS/Claude",
    "/sbin/launchd",
  ]);
  assert.deepEqual(ancestryFrom(ps, 4242), []);
  assert.deepEqual(ancestryFrom("  7  7 loop\n", 7), ["loop"]);
});

test("findBlockedExecutable names a link on PATH whose target this process may not open", {
  skip: posixOnly("folder permissions deny a link's target"),
}, (t) => {
  const root = tempDir(t);
  const share = path.join(root, "share");
  fs.mkdirSync(share);
  fs.writeFileSync(path.join(share, "tool"), "#!/bin/sh\n", { mode: 0o755 });
  const bin = path.join(root, "bin");
  fs.mkdirSync(bin);
  fs.symlinkSync(path.join(share, "tool"), path.join(bin, "tool"));
  fs.symlinkSync(path.join(root, "nowhere"), path.join(bin, "dangling"));
  const env = { PATH: bin };
  fs.chmodSync(share, 0o000);
  try {
    assert.equal(findExecutable("tool", env), null);
    assert.equal(findBlockedExecutable("tool", env), path.join(bin, "tool"));
    assert.equal(findBlockedExecutable("dangling", env), null);
    assert.equal(findBlockedExecutable("absent", env), null);
    // An entry that is a file, or a folder that may not be entered, is no match and no crash.
    const file = path.join(root, "plain-file");
    fs.writeFileSync(file, "");
    assert.equal(findBlockedExecutable("tool", { PATH: `${file}${path.delimiter}${share}` }), null);
  } finally {
    fs.chmodSync(share, 0o755);
  }
});
