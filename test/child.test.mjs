import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";

import { bridgeDepth, childEnvironment, nestedRefusal } from "../core/src/child.mjs";
import { EXIT_OK, EXIT_REFUSED, main } from "../core/src/cli.mjs";
import { capture, fakePath, runBridge, tempDir } from "./support.mjs";

// Variables seen live on 2026-12-11 in the three harnesses' command environments.
const INSIDE_ALL_THREE = {
  CLAUDECODE: "1",
  CLAUDE_CODE_SESSION_ID: "s",
  CLAUDE_CODE_ENTRYPOINT: "desktop",
  CLAUDE_PID: "1",
  CODEX_THREAD_ID: "t",
  CODEX_SESSION_ID: "t",
  CODEX_TOOL_CALL_ID: "exec-1",
  CODEX_SANDBOX: "seatbelt",
  CODEX_SANDBOX_NETWORK_DISABLED: "1",
  CODEX_COMPANION_SESSION_ID: "s",
  CLAUDE_CODE_CHILD_SESSION: "1",
  CLAUDE_CODE_MESSAGING_SOCKET: "/tmp/s",
  ANTIGRAVITY_CONVERSATION_ID: "c",
  ANTIGRAVITY_CSRF_TOKEN: "secret",
};
const USER_SETTINGS = {
  PATH: "/usr/bin",
  HOME: "/home/me",
  CODEX_HOME: "/home/me/.codex-work",
  CLAUDE_CONFIG_DIR: "/home/me/.claude-work",
  ANTHROPIC_BASE_URL: "https://proxy.example",
  CLAUDE_CODE_OAUTH_TOKEN: "token",
  CLAUDE_CODE_USE_BEDROCK: "1",
  CLAUDE_CODE_MAX_OUTPUT_TOKENS: "8000",
  ANTIGRAVITY_SOMETHING_UNSEEN: "kept",
};

test("the child environment drops every harness's variables and keeps the user's settings", () => {
  const child = childEnvironment({ ...INSIDE_ALL_THREE, ...USER_SETTINGS });
  assert.deepEqual(child, { ...USER_SETTINGS, BRIDGE_DEPTH: "1" });
});

test("the child is one bridge deeper, and the parent's environment is untouched", () => {
  const parent = { BRIDGE_DEPTH: "1", CLAUDECODE: "1" };
  assert.equal(childEnvironment(parent).BRIDGE_DEPTH, "2");
  assert.deepEqual(parent, { BRIDGE_DEPTH: "1", CLAUDECODE: "1" });
});

test("bridgeDepth reads only a positive whole number", () => {
  assert.equal(bridgeDepth({}), 0);
  assert.equal(bridgeDepth({ BRIDGE_DEPTH: "2" }), 2);
  assert.equal(bridgeDepth({ BRIDGE_DEPTH: "nope" }), 0);
  assert.equal(bridgeDepth({ BRIDGE_DEPTH: "-1" }), 0);
});

test("a harness the bridge started may not start another session", () => {
  assert.equal(nestedRefusal({}), null);
  assert.match(nestedRefusal({ BRIDGE_DEPTH: "1" }), /^refused: .*BRIDGE_DEPTH=1/);
});

test("main refuses a command that starts a session inside a called harness", async () => {
  const started = [];
  const commands = {
    review: { startsSession: true, run: async () => started.push("review") && EXIT_OK },
    setup: { startsSession: false, run: async () => started.push("setup") && EXIT_OK },
  };
  const io = (env) => ({ env, stdout: capture(), stderr: capture() });

  const nested = io({ BRIDGE_DEPTH: "1" });
  assert.equal(await main(["review"], nested, commands), EXIT_REFUSED);
  assert.match(nested.stderr.text, /^bridge: refused: .*BRIDGE_DEPTH=1/);
  assert.equal(await main(["setup"], io({ BRIDGE_DEPTH: "1" }), commands), EXIT_OK);
  assert.equal(await main(["review"], io({}), commands), EXIT_OK);
  assert.deepEqual(started, ["setup", "review"]);
});

test("end to end: setup still runs inside a called harness", (t) => {
  const result = runBridge(["setup", "--target", "codex", "--json"], {
    PATH: fakePath(t, ["codex"]),
    BRIDGE_DEPTH: "1",
  });
  assert.equal(result.code, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).ready, true);
});

test("end to end: the probed CLI gets the child environment", (t) => {
  const log = path.join(tempDir(t), "env.log");
  const result = runBridge(["setup", "--target", "claude"], {
    PATH: fakePath(t, ["claude"]),
    FAKE_ENV_LOG: log,
    CLAUDECODE: "1",
    CODEX_THREAD_ID: "t",
  });
  assert.equal(result.code, 0, result.stderr);
  const lines = fs.readFileSync(log, "utf8").trim().split("\n");
  assert.equal(lines.length, 2);
  for (const line of lines) {
    assert.match(line, /^claude BRIDGE_DEPTH=1 CLAUDECODE=- CODEX_THREAD_ID=- stdin=closed$/);
  }
});
