import assert from "node:assert/strict";
import { test } from "node:test";

import { HARNESSES, probe } from "../core/src/harness/index.mjs";
import { codexSandbox, detectHost } from "../core/src/host.mjs";

/** A run() that answers by "<binary> <args>" and records every call. */
function scriptedRun(answers) {
  const calls = [];
  const run = async (command, args) => {
    const key = `${command.split("/").at(-1)} ${args.join(" ")}`;
    calls.push(key);
    return answers[key] ?? { code: null, stdout: "", stderr: "", error: "not scripted" };
  };
  return { run, calls };
}

const installed = (name) => `/fake/bin/${name}`;

const cases = {
  claude: {
    version: ["claude --version", "2.1.280 (Claude Code)\n", "2.1.280"],
    signedIn: ["claude auth status --json", { code: 0, stdout: '{"loggedIn":true}' }],
    signedOut: ["claude auth status --json", { code: 1, stdout: '{"loggedIn":false}' }],
  },
  codex: {
    version: ["codex --version", "codex-cli 0.167.2\n", "0.167.2"],
    signedIn: ["codex login status", { code: 0, stdout: "Logged in using ChatGPT\n" }],
    signedOut: ["codex login status", { code: 1, stdout: "", stderr: "Not logged in\n" }],
  },
  agy: {
    version: ["agy --version", "1.5.24\n", "1.5.24"],
    signedIn: ["agy usage --json", { code: 0, stdout: '{"status":"SUCCESS"}' }],
    signedOut: ["agy usage --json", { code: 1, stdout: '{"status":"ERROR"}' }],
  },
};

for (const [name, c] of Object.entries(cases)) {
  const harness = HARNESSES[name];
  const [versionCall, versionOut, version] = c.version;

  test(`${name}: signed in`, async () => {
    const { run, calls } = scriptedRun({
      [versionCall]: { code: 0, stdout: versionOut, stderr: "" },
      [c.signedIn[0]]: { stderr: "", ...c.signedIn[1] },
    });
    const status = await probe(harness, { env: {}, run, findExecutable: installed });
    assert.deepEqual(status, {
      name,
      installed: true,
      path: `/fake/bin/${name}`,
      version,
      loggedIn: true,
      blocked: null,
    });
    assert.deepEqual(calls.sort(), [versionCall, c.signedIn[0]].sort());
  });

  test(`${name}: signed out`, async () => {
    const { run } = scriptedRun({
      [versionCall]: { code: 0, stdout: versionOut, stderr: "" },
      [c.signedOut[0]]: { stderr: "", ...c.signedOut[1] },
    });
    const status = await probe(harness, { env: {}, run, findExecutable: installed });
    assert.equal(status.loggedIn, false);
  });

  test(`${name}: status command cannot run`, async () => {
    const { run } = scriptedRun({ [versionCall]: { code: 0, stdout: versionOut, stderr: "" } });
    const status = await probe(harness, { env: {}, run, findExecutable: installed });
    assert.equal(status.loggedIn, null);
  });

  test(`${name}: not installed runs nothing`, async () => {
    const { run, calls } = scriptedRun({});
    const status = await probe(harness, { env: {}, run, findExecutable: () => null });
    assert.deepEqual(status, {
      name,
      installed: false,
      path: null,
      version: null,
      loggedIn: null,
      blocked: null,
    });
    assert.deepEqual(calls, []);
  });

  test(`${name}: a sandbox that hides the CLI makes it unknown, not missing`, async () => {
    const { run, calls } = scriptedRun({});
    const status = await probe(harness, {
      env: {},
      run,
      findExecutable: () => null,
      findBlockedExecutable: (binary) => `/home/me/.local/bin/${binary}`,
    });
    assert.equal(status.installed, null);
    assert.equal(status.path, `/home/me/.local/bin/${name}`);
    assert.match(status.blocked, /is there, but this shell may not open it/);
    assert.deepEqual(calls, []);
  });

  test(`${name}: a status command denied its files is unknown, not signed out`, async () => {
    const { run } = scriptedRun({
      [versionCall]: { code: 0, stdout: versionOut, stderr: "" },
      [c.signedOut[0]]: {
        code: 1,
        stdout: "",
        stderr:
          "Error loading configuration: Failed to read config file: Operation not permitted (os error 1)",
      },
    });
    const status = await probe(harness, { env: {}, run, findExecutable: installed });
    assert.equal(status.loggedIn, null);
    assert.match(status.blocked, /may not read its own files/);
  });
}

test("detectHost: the nearest harness process wins over inherited variables", () => {
  const env = { CLAUDECODE: "1", CODEX_THREAD_ID: "t" };
  const ancestry = [
    "/bin/zsh",
    "/opt/homebrew/Caskroom/codex/0.167.2/bin/codex",
    "/bin/zsh",
    "/x/MacOS/claude",
  ];
  assert.equal(detectHost(env, ancestry), "codex");
  assert.equal(detectHost(env, ["/bin/zsh", "/x/claude.app/Contents/MacOS/claude"]), "claude");
});

test("detectHost: the Claude desktop app is not Claude Code", () => {
  assert.equal(detectHost({}, ["/bin/zsh", "/Applications/Claude.app/Contents/MacOS/Claude"]), null);
});

test("detectHost: without a harness process, one harness's variables decide", () => {
  assert.equal(detectHost({ CLAUDECODE: "1" }), "claude");
  assert.equal(detectHost({ CODEX_THREAD_ID: "t" }, ["/bin/zsh"]), "codex");
  assert.equal(detectHost({ ANTIGRAVITY_CONVERSATION_ID: "c" }), "agy");
});

test("detectHost: variables of two harnesses and no process say nothing", () => {
  assert.equal(detectHost({ CLAUDECODE: "1", ANTIGRAVITY_AGENT: "a" }), null);
  assert.equal(detectHost({}), null);
});

test("detectHost: BRIDGE_HOST wins, unknown values are ignored", () => {
  assert.equal(detectHost({ CLAUDECODE: "1", BRIDGE_HOST: "agy" }, ["/bin/codex"]), "agy");
  assert.equal(detectHost({ BRIDGE_HOST: "toString" }), null);
});

test("codexSandbox reads Codex's sandbox variables", () => {
  assert.equal(codexSandbox({}), null);
  assert.deepEqual(codexSandbox({ CODEX_SANDBOX: "seatbelt", CODEX_SANDBOX_NETWORK_DISABLED: "1" }), {
    kind: "seatbelt",
    networkDisabled: true,
  });
});
