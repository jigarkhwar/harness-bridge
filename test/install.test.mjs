import assert from "node:assert/strict";
import { test } from "node:test";

import { EXIT_OK, EXIT_REFUSED, EXIT_USAGE, main } from "../core/src/cli.mjs";
import { capture } from "./support.mjs";

const CLAUDE_SH = "curl -fsSL https://claude.ai/install.sh | bash";
const CLAUDE_PS = "irm https://claude.ai/install.ps1 | iex";
const CODEX_SH = "curl -fsSL https://chatgpt.com/codex/install.sh | sh";
const CODEX_PS = "irm https://chatgpt.com/codex/install.ps1 | iex";
const AGY_SH = "curl -fsSL https://antigravity.google/cli/install.sh | bash";
const AGY_PS = "irm https://antigravity.google/cli/install.ps1 | iex";
const SHELLS = new Set(["/bin/sh", "/bin/powershell"]);

/**
 * A machine on `platform` where `onPath` lists what is installed and `hidden` what a
 * sandbox hides. Running an install command puts `installs` on PATH (or not, when the
 * install fails), as a real installer would. Any file effect fails the test.
 */
function machine({
  onPath,
  hidden = [],
  platform = "darwin",
  installs = null,
  installsHidden = false,
  installCode = 0,
  env = {},
}) {
  const path = new Set(onPath);
  const hiddenNow = new Set(hidden);
  const calls = [];
  const lookups = [];
  const envs = [];
  const files = new Proxy(
    {},
    {
      get: (_target, name) => () => assert.fail(`a test touched the file system: ${String(name)}`),
    },
  );
  const streams = {
    env,
    platform,
    stdout: capture(),
    stderr: capture(),
    nodeVersion: "25.9.0",
    processAncestry: () => [],
    files,
    findExecutable: (name, _env, lookupPlatform) => {
      lookups.push(lookupPlatform);
      return path.has(name) ? `/bin/${name}` : null;
    },
    findBlockedExecutable: (name, _env, lookupPlatform) => {
      lookups.push(lookupPlatform);
      return hiddenNow.has(name) ? `/bin/${name}` : null;
    },
    run: async (command, args, options) => {
      calls.push([command, ...args]);
      envs.push(options?.env);
      if (SHELLS.has(command)) {
        if (installCode === 0 && installs !== null) (installsHidden ? hiddenNow : path).add(installs);
        return {
          code: installCode,
          stdout: "installing\ndone\n",
          stderr: installCode === 0 ? "" : "network down\n",
        };
      }
      if (args[0] === "--version") return { code: 0, stdout: "2.1.280 (Claude Code)\n", stderr: "" };
      return { code: 0, stdout: '{"loggedIn": true}', stderr: "" };
    },
  };
  return { streams, calls, lookups, envs, installs: () => calls.filter(([command]) => SHELLS.has(command)) };
}

async function report(streams, argv, code = EXIT_OK) {
  assert.equal(await main(["setup", ...argv, "--json"], streams), code);
  return JSON.parse(streams.stdout.text).harnesses[0];
}

const offered = {
  "Claude Code on macOS": {
    platform: "darwin",
    onPath: ["sh", "curl", "bash"],
    target: "claude",
    command: CLAUDE_SH,
  },
  "Claude Code on Linux": {
    platform: "linux",
    onPath: ["sh", "curl", "bash"],
    target: "claude",
    command: CLAUDE_SH,
  },
  "Claude Code on Windows": {
    platform: "win32",
    onPath: ["powershell"],
    target: "claude",
    command: CLAUDE_PS,
  },
  "Codex on macOS": { platform: "darwin", onPath: ["sh", "curl"], target: "codex", command: CODEX_SH },
  "Codex on Linux": { platform: "linux", onPath: ["sh", "curl"], target: "codex", command: CODEX_SH },
  "Codex on Windows": { platform: "win32", onPath: ["powershell"], target: "codex", command: CODEX_PS },
  "Antigravity on macOS": {
    platform: "darwin",
    onPath: ["sh", "curl", "bash"],
    target: "agy",
    command: AGY_SH,
  },
  "Antigravity on Linux": {
    platform: "linux",
    onPath: ["sh", "curl", "bash"],
    target: "agy",
    command: AGY_SH,
  },
  "Antigravity on Windows": { platform: "win32", onPath: ["powershell"], target: "agy", command: AGY_PS },
};

for (const [name, { platform, onPath, target, command }] of Object.entries(offered)) {
  test(`${name}: the official installer is offered, and nothing runs without --install`, async () => {
    const { streams, installs } = machine({ platform, onPath });
    const harness = await report(streams, ["--target", target]);
    assert.equal(harness.installed, false);
    assert.equal(harness.installCommand, command);
    assert.equal(harness.installRun, null);
    assert.match(harness.nextSteps[0], new RegExp(`: ${command.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`));
    assert.deepEqual(installs(), []);
  });
}

test("the text report says the bridge can run the install", async () => {
  const { streams } = machine({ onPath: ["sh", "curl"] });
  assert.equal(await main(["setup", "--target", "codex"], streams), EXIT_OK);
  assert.match(streams.stdout.text, /install {4}the bridge can run it: add --install/);
  assert.match(streams.stdout.text, /chatgpt\.com\/codex\/install\.sh/);
});

test("--install runs the command with sh, checks again and reports the run", async () => {
  const { streams, installs } = machine({
    platform: "linux",
    onPath: ["sh", "curl", "bash"],
    installs: "claude",
  });
  const claude = await report(streams, ["--target", "claude", "--install"]);
  assert.deepEqual(installs(), [["/bin/sh", "-c", CLAUDE_SH]]);
  assert.equal(claude.installed, true);
  assert.equal(claude.ready, true);
  assert.equal(claude.installCommand, null);
  assert.deepEqual(claude.installRun, {
    command: CLAUDE_SH,
    code: 0,
    output: "installing\ndone",
    found: true,
  });
});

test("an install that exits 0 but leaves no CLI is not reported as done", async () => {
  // `curl … | sh` exits 0 when curl fails: sh reads nothing and succeeds.
  const { streams } = machine({ onPath: ["sh", "curl", "bash"], installs: null });
  assert.equal(await main(["setup", "--target", "claude", "--install"], streams), EXIT_REFUSED);
  const text = streams.stdout.text;
  assert.match(
    text,
    /install {4}ran `curl -fsSL https:\/\/claude\.ai\/install\.sh \| bash`: exit 0, but `claude` is still not found on PATH/,
  );
  assert.doesNotMatch(text, /: done/);
  assert.match(text, /installed {2}no/);
  // Seen live: the installer put claude in ~/.local/bin, which was not on PATH. A failed
  // download looks the same from here, so the step covers both.
  assert.match(
    text,
    /next: The installer exited 0, but `claude` is not on PATH\. If its output above names a folder, add it to PATH and open a new terminal; if not, install Claude Code yourself: curl -fsSL https:\/\/claude\.ai\/install\.sh \| bash/,
  );
});

test("a CLI a sandbox hides after the install is not reported as done", async () => {
  const { streams } = machine({ onPath: ["sh", "curl", "bash"], installs: "claude", installsHidden: true });
  const claude = await report(streams, ["--target", "claude", "--install"], EXIT_REFUSED);
  assert.equal(claude.installed, null);
  assert.equal(claude.installRun.found, false);
});

test("every lookup uses the platform setup was given", async () => {
  const { streams, lookups, installs } = machine({
    platform: "win32",
    onPath: ["powershell"],
    installs: "claude",
  });
  await report(streams, ["--target", "claude", "--install"]);
  assert.equal(installs().length, 1);
  assert.ok(lookups.length > 0);
  assert.deepEqual([...new Set(lookups)], ["win32"]);
});

test("on Windows --install runs the command with PowerShell", async () => {
  const { streams, installs } = machine({ platform: "win32", onPath: ["powershell"], installs: "codex" });
  const codex = await report(streams, ["--target", "codex", "--install"]);
  assert.deepEqual(installs(), [
    ["/bin/powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", CODEX_PS],
  ]);
  assert.equal(codex.installed, true);
});

test("on Windows the installer does not inherit PowerShell 7's module path", async () => {
  const { streams, calls, envs } = machine({
    platform: "win32",
    onPath: ["powershell"],
    installs: "claude",
    env: { PSModulePath: "C:\\Program Files\\PowerShell\\7\\Modules", Path: "C:\\bin" },
  });
  await report(streams, ["--target", "claude", "--install"]);
  const shell = calls.findIndex(([command]) => SHELLS.has(command));
  assert.notEqual(shell, -1);
  assert.equal(envs[shell].PSModulePath, undefined);
  assert.equal(envs[shell].Path, "C:\\bin");
  // Only the installer's shell loses it: the status checks keep it.
  assert.ok(envs.every((env, index) => index === shell || env.PSModulePath !== undefined));
});

test("a failed install is reported with its output and not offered again", async () => {
  const { streams, installs } = machine({ onPath: ["sh", "curl"], installCode: 1 });
  assert.equal(await main(["setup", "--target", "codex", "--install"], streams), EXIT_REFUSED);
  assert.equal(installs().length, 1);
  const text = streams.stdout.text;
  assert.match(
    text,
    /install {4}ran `curl -fsSL https:\/\/chatgpt\.com\/codex\/install\.sh \| sh`: failed, exit 1/,
  );
  assert.match(text, /\| network down/);
  assert.doesNotMatch(text, /add --install/);
  assert.match(text, /ready {6}no/);
});

const nothingOffered = {
  "the CLI is installed": { onPath: ["sh", "curl", "bash", "claude"], target: "claude" },
  "a sandbox hides the CLI": { onPath: ["sh", "curl", "bash"], hidden: ["claude"], target: "claude" },
  "a tool the command needs is missing": { onPath: ["sh", "curl"], target: "claude" },
  "no sh": { onPath: ["curl", "bash"], target: "codex" },
  "Windows without PowerShell": { platform: "win32", onPath: ["sh", "curl", "bash"], target: "claude" },
  "the OS has no installer (FreeBSD)": {
    platform: "freebsd",
    onPath: ["sh", "curl", "bash"],
    target: "claude",
  },
  "inside Codex's sandbox": {
    onPath: ["sh", "curl"],
    target: "codex",
    env: { CODEX_SANDBOX: "seatbelt", CODEX_SANDBOX_NETWORK_DISABLED: "1" },
  },
};

for (const [name, { onPath, hidden, target, env, platform }] of Object.entries(nothingOffered)) {
  test(`no install is offered or run when ${name}`, async () => {
    const { streams, installs } = machine({ onPath, hidden, env, platform });
    const harness = await report(streams, ["--target", target, "--install"]);
    assert.equal(harness.installCommand, null);
    assert.equal(harness.installRun, null);
    assert.deepEqual(installs(), []);
  });
}

for (const argv of [
  ["setup", "--install"],
  ["setup", "--link", "--install"],
  ["setup", "--unlink", "--install"],
]) {
  test(`usage error: ${argv.join(" ")}`, async () => {
    const { streams, installs } = machine({ onPath: ["sh", "curl", "bash"] });
    assert.equal(await main(argv, streams), EXIT_USAGE);
    assert.match(streams.stderr.text, /^bridge: .*--install/);
    assert.deepEqual(installs(), []);
  });
}

for (const flag of ["--link", "--unlink"]) {
  test(`${flag} is refused on Windows: the command it writes is a sh script`, async () => {
    const { streams } = machine({ platform: "win32", onPath: [] });
    assert.equal(await main(["setup", flag, "--bin-dir", "C:\\bin"], streams), EXIT_REFUSED);
    assert.match(streams.stderr.text, /^bridge: .*Windows/);

    const json = machine({ platform: "win32", onPath: [] }).streams;
    assert.equal(await main(["setup", flag, "--json"], json), EXIT_REFUSED);
    const refusal = JSON.parse(json.stderr.text);
    assert.equal(refusal.ok, false);
    assert.match(refusal.message, /Windows/);
  });
}

test("an OS without an installer gets a hint, not a command", async () => {
  const { streams } = machine({ platform: "freebsd", onPath: ["sh", "curl", "bash"] });
  const claude = await report(streams, ["--target", "claude"]);
  assert.equal(
    claude.nextSteps[0],
    "Install Claude Code by its own documentation: the bridge has no installer for freebsd",
  );
});

test("agy that says to sign in is signed out, not unknown", async () => {
  const { streams } = machine({ onPath: ["agy"] });
  const run = streams.run;
  streams.run = async (command, args, options) =>
    args[0] === "usage"
      ? { code: 1, stdout: "", stderr: "Error: Please sign in to view account usage.\n" }
      : run(command, args, options);
  const agy = await report(streams, ["--target", "agy"]);
  assert.equal(agy.loggedIn, false);
});
