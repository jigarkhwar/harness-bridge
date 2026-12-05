import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FAKE = path.join(REPO_ROOT, "test", "fakes", "fake-harness.mjs");

/** A writable that keeps what is written to it. */
export function capture() {
  return {
    text: "",
    write(chunk) {
      this.text += chunk;
      return true;
    },
  };
}

/** A temporary directory, removed when the test ends. */
export function tempDir(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "harness-bridge-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

/**
 * A PATH that holds only `node` and fake CLIs for the given harnesses, so no real
 * harness on this machine is ever reached.
 */
export function fakePath(t, harnesses) {
  const dir = tempDir(t);
  fs.symlinkSync(process.execPath, path.join(dir, "node"));
  for (const name of harnesses) {
    const bin = path.join(dir, name);
    fs.writeFileSync(bin, `#!/bin/sh\nexec "${process.execPath}" "${FAKE}" ${name} "$@"\n`);
    fs.chmodSync(bin, 0o755);
  }
  return dir;
}

/** Runs core/bin/bridge.mjs as a child process. */
export function runBridge(args, env) {
  const result = spawnSync(process.execPath, [path.join(REPO_ROOT, "core", "bin", "bridge.mjs"), ...args], {
    env,
    encoding: "utf8",
  });
  return { code: result.status, stdout: result.stdout, stderr: result.stderr };
}
