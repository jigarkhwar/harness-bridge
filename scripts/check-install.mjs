#!/usr/bin/env node
// Live check of `bridge setup --install` on a machine without the target CLI, as CI
// runs it on each OS: setup must offer the install, run it, and find the CLI after.
//   node scripts/check-install.mjs <claude|codex|agy>
import { spawnSync } from "node:child_process";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const BRIDGE = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "core", "bin", "bridge.mjs");
const target = process.argv[2];

// setup exits 1 when an install leaves no CLI behind; the report then says why.
function setup(...args) {
  const result = spawnSync(process.execPath, [BRIDGE, "setup", "--target", target, ...args], {
    encoding: "utf8",
    timeout: 900_000,
  });
  process.stdout.write(result.stdout);
  process.stderr.write(result.stderr);
  const allowed = args.includes("--install") ? [0, 1] : [0];
  if (!allowed.includes(result.status)) fail(`setup ${args.join(" ")} exited ${result.status}`);
  return result.stdout;
}

function fail(message) {
  console.error(`check-install: ${message}`);
  process.exit(1);
}

if (!["claude", "codex", "agy"].includes(target)) fail("usage: check-install.mjs <claude|codex|agy>");

const before = JSON.parse(setup("--json")).harnesses[0];
if (before.installed !== false) fail(`${target} is already installed here: ${before.path}`);
if (before.installCommand === null) fail(`setup does not offer to install ${target} here`);

setup();
const after = JSON.parse(setup("--install", "--json")).harnesses[0];
const run = after.installRun;
if (run === null) fail("setup --install ran nothing");
console.log(run.output);
if (run.code !== 0) fail(`the installer exited ${run.code}`);
if (!run.found || after.installed !== true) fail(`${target} is not found after the install`);
setup();
console.log(`check-install: ${target} ${after.version} installed at ${after.path}`);
