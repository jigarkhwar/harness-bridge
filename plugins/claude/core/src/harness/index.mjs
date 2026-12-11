import { childEnvironment } from "../child.mjs";
import { agy } from "./agy.mjs";
import { claude } from "./claude.mjs";
import { codex } from "./codex.mjs";

/** The harnesses a plugin can call, by name. Each is one adapter at the harness seam. */
export const HARNESSES = { claude, codex, agy };
export const HARNESS_NAMES = Object.keys(HARNESSES);

/**
 * Finds a harness's CLI and asks it for its version and sign-in state.
 * Runs only version and status commands: it never starts a model turn. The CLI runs
 * in the child environment, as every harness the bridge starts does.
 *
 * `blocked` says what this process was not allowed to read, when a sandbox around
 * it hid the CLI or its sign-in; `installed` or `loggedIn` is then null, not false.
 */
export async function probe(
  harness,
  { env, platform, run, findExecutable, findBlockedExecutable = () => null },
) {
  const path = findExecutable(harness.binary, env, platform);
  if (path === null) {
    const hidden = findBlockedExecutable(harness.binary, env, platform);
    return {
      name: harness.name,
      installed: hidden === null ? false : null,
      path: hidden,
      version: null,
      loggedIn: null,
      blocked: hidden === null ? null : `${hidden} is there, but this shell may not open it`,
    };
  }
  const child = childEnvironment(env);
  const [version, auth] = await Promise.all([
    run(path, harness.versionArgs, { env: child }),
    run(path, harness.authArgs, { env: child }),
  ]);
  // Codex in agy's sandbox: "Failed to read config file …/config.toml: Operation not permitted".
  const denied = auth.code !== 0 && /operation not permitted/i.test(`${auth.stdout}\n${auth.stderr}`);
  return {
    name: harness.name,
    installed: true,
    path,
    version: version.code === 0 ? harness.parseVersion(version.stdout) : null,
    loggedIn: denied ? null : harness.parseAuth(auth),
    blocked: denied ? `\`${harness.binary} ${harness.authArgs.join(" ")}\` may not read its own files` : null,
  };
}

// An installer downloads and unpacks a CLI: give it far longer than a status check.
const INSTALL_TIMEOUT_MS = 600_000;
const INSTALL_OUTPUT_LINES = 20;

// How an install command runs: Windows has PowerShell, every other system has sh.
const SHELLS = {
  posix: { binary: "sh", args: (command) => ["-c", command], unset: [] },
  win32: {
    binary: "powershell",
    args: (command) => ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", command],
    // Started from PowerShell 7, Windows PowerShell inherits PS 7's module path and
    // cannot load its own modules: Claude Code's installer failed on `Get-FileHash`
    // in CI. Without the variable it builds its default path.
    unset: ["PSModulePath"],
  },
};

// The vendors' installers cover macOS, Linux and Windows; another OS has none here.
const FAMILIES = { darwin: "posix", linux: "posix", win32: "win32" };

function installFor(harness, platform) {
  const family = FAMILIES[platform];
  return family === undefined ? undefined : harness.install?.[family];
}

/** What to run to install `harness` on `platform`, for a person to read. */
export function installHint(harness, platform) {
  if (harness.install === null) return harness.installHint;
  const install = installFor(harness, platform);
  return install === undefined
    ? `Install ${harness.title} by its own documentation: the bridge has no installer for ${platform}`
    : `Install ${harness.title}: ${install.command}`;
}

/**
 * How to install `harness` here, when this process can: the harness has an install
 * command for this platform, and its shell and every tool it needs are on PATH.
 * Returns { command, executable, args, unset }: the shell, what to pass it and the
 * variables to keep from it. Otherwise null.
 */
export function installer(harness, { env, findExecutable, platform }) {
  const install = installFor(harness, platform);
  if (install === undefined) return null;
  const shell = SHELLS[FAMILIES[platform]];
  const executable = findExecutable(shell.binary, env, platform);
  const ready = install.needs.every((tool) => findExecutable(tool, env, platform) !== null);
  if (executable === null || !ready) return null;
  return { command: install.command, executable, args: shell.args(install.command), unset: shell.unset };
}

/**
 * Runs a plan from `installer` in the child environment, less the variables the plan
 * unsets. Returns { command, code, output }, `output` being the installer's last lines.
 */
export async function runInstall({ command, executable, args, unset }, { env, run }) {
  const names = new Set(unset.map((name) => name.toLowerCase()));
  const child = Object.fromEntries(
    Object.entries(childEnvironment(env)).filter(([name]) => !names.has(name.toLowerCase())),
  );
  const result = await run(executable, args, {
    env: child,
    timeoutMs: INSTALL_TIMEOUT_MS,
  });
  const lines = `${result.stdout}${result.stderr}${result.error ?? ""}`.trimEnd().split("\n");
  return { command, code: result.code, output: lines.slice(-INSTALL_OUTPUT_LINES).join("\n") };
}
