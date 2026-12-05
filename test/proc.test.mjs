import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { test } from "node:test";

import { findExecutable, run } from "../core/src/proc.mjs";
import { tempDir } from "./support.mjs";

test("findExecutable skips PATH entries it cannot use", (t) => {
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
