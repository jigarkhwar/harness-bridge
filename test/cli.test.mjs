import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";

import { EXIT_OK, EXIT_USAGE, main } from "../core/src/cli.mjs";
import { capture, fakePath, runBridge, tempDir } from "./support.mjs";

function io(overrides = {}) {
  return {
    env: {},
    stdout: capture(),
    stderr: capture(),
    nodeVersion: "25.9.0",
    platform: "darwin",
    processAncestry: () => [],
    ...overrides,
  };
}

test("no command prints usage and fails", async () => {
  const streams = io();
  assert.equal(await main([], streams), EXIT_USAGE);
  assert.match(streams.stdout.text, /Usage: bridge setup/);
});

test("help succeeds", async () => {
  assert.equal(await main(["--help"], io()), EXIT_OK);
});

for (const argv of [["review"], ["setup", "--target", "gemini"], ["setup", "--bogus"], ["setup", "extra"]]) {
  test(`usage error: ${argv.join(" ")}`, async () => {
    const streams = io({ findExecutable: () => null });
    assert.equal(await main(argv, streams), EXIT_USAGE);
    assert.match(streams.stderr.text, /^bridge: /);
    assert.equal(streams.stdout.text, "");
  });
}

test("setup reports a missing harness with its install hint", async () => {
  const streams = io({ findExecutable: () => null });
  assert.equal(await main(["setup", "--target", "codex", "--json"], streams), EXIT_OK);
  const report = JSON.parse(streams.stdout.text);
  assert.equal(report.ready, false);
  assert.deepEqual(
    report.harnesses.map((h) => [h.name, h.installed, h.ready]),
    [["codex", false, false]],
  );
  assert.match(report.harnesses[0].nextSteps[0], /chatgpt\.com\/codex\/install\.sh/);
});

test("setup refuses an old Node.js", async () => {
  const streams = io({
    nodeVersion: "18.20.0",
    findExecutable: (name) => `/fake/${name}`,
    run: async (_command, args) =>
      args[0] === "--version"
        ? { code: 0, stdout: "codex-cli 0.167.2\n", stderr: "" }
        : { code: 0, stdout: "Logged in using ChatGPT\n", stderr: "" },
  });
  await main(["setup", "--target", "codex"], streams);
  assert.match(streams.stdout.text, /node {5}18\.20\.0 \(needs 20 or later\)/);
  assert.match(streams.stdout.text, /ready {6}no/);
});

test("inside Codex's sandbox a failed sign-in check is not taken as signed out", async () => {
  const streams = io({
    env: { CODEX_SANDBOX: "seatbelt", CODEX_SANDBOX_NETWORK_DISABLED: "1" },
    findExecutable: (name) => `/fake/${name}`,
    run: async (_command, args) =>
      args[0] === "--version"
        ? { code: 0, stdout: "2.1.280 (Claude Code)\n", stderr: "" }
        : { code: 1, stdout: '{"loggedIn":false}', stderr: "" },
  });
  await main(["setup", "--target", "claude", "--json"], streams);
  const report = JSON.parse(streams.stdout.text);
  assert.deepEqual(report.codexSandbox, { kind: "seatbelt", networkDisabled: true });
  assert.equal(report.harnesses[0].loggedIn, null);
  assert.equal(report.harnesses[0].ready, false);
  assert.match(
    report.harnesses[0].nextSteps[0],
    /Codex ran this check in its sandbox \(seatbelt, network off\)/,
  );
  assert.doesNotMatch(report.harnesses[0].nextSteps.join("\n"), /claude auth login/);
});

test("inside agy's terminal sandbox a hidden CLI is reported as hidden, with what to do", async () => {
  const streams = io({
    env: { BRIDGE_HOST: "agy" },
    findExecutable: () => null,
    findBlockedExecutable: (name) => `/home/me/.local/bin/${name}`,
    run: async () => assert.fail("nothing runs"),
  });
  const json = { ...streams, stdout: capture() };
  await main(["setup", "--target", "claude", "--json"], json);
  const report = JSON.parse(json.stdout.text);
  assert.equal(report.harnesses[0].ready, false);
  assert.equal(report.ready, false);
  await main(["setup", "--target", "claude"], streams);
  assert.match(streams.stdout.text, /installed {2}unknown, \/home\/me\/\.local\/bin\/claude/);
  assert.match(streams.stdout.text, /signed in {2}unknown/);
  assert.match(
    streams.stdout.text,
    /next: .*may not open it: agy's terminal sandbox \(setting enableTerminalSandbox\) hides files outside the workspace/,
  );
  assert.match(streams.stdout.text, /enableTerminalSandbox/);
  assert.doesNotMatch(streams.stdout.text, /Install Claude Code/);
});

test("end to end: setup checks every harness and spends no quota", (t) => {
  const log = path.join(tempDir(t), "calls.log");
  const env = { PATH: fakePath(t, ["claude", "codex", "agy"]), FAKE_LOG: log, FAKE_LOGGED_OUT: "agy" };
  const result = runBridge(["setup", "--json"], env);
  assert.equal(result.code, 0, result.stderr);

  const report = JSON.parse(result.stdout);
  assert.deepEqual(
    report.harnesses.map((h) => [h.name, h.version, h.loggedIn, h.ready]),
    [
      ["claude", "2.1.280", true, true],
      ["codex", "0.167.2", true, true],
      ["agy", "1.5.24", false, false],
    ],
  );
  assert.equal(report.ready, false);

  const calls = fs.readFileSync(log, "utf8").trim().split("\n").sort();
  assert.deepEqual(calls, [
    "agy --version",
    "agy usage --json",
    "claude --version",
    "claude auth status --json",
    "codex --version",
    "codex login status",
  ]);
});

test("end to end: inside Claude Code, calling Claude is flagged", (t) => {
  const env = { PATH: fakePath(t, ["claude"]), CLAUDECODE: "1" };
  const result = runBridge(["setup", "--target", "claude"], env);
  assert.equal(result.code, 0, result.stderr);
  assert.match(result.stdout, /You are in Claude Code already/);
});
