import { spawn, spawnSync } from "node:child_process";
import { lstatSync, statSync } from "node:fs";
import path from "node:path";
import process from "node:process";

// Windows finds a command by its extension: PATHEXT lists them, and this is its default.
const WINDOWS_PATHEXT = ".COM;.EXE;.BAT;.CMD";

/** The paths `name` would have in each PATH entry, in order. */
function* pathCandidates(name, env, platform) {
  const windows = platform === "win32";
  const extensions = windows ? (env.PATHEXT || WINDOWS_PATHEXT).split(";").filter((ext) => ext !== "") : [""];
  for (const dir of (env.PATH ?? "").split(windows ? ";" : ":")) {
    if (dir === "") continue;
    for (const ext of extensions) yield path.join(dir, `${name}${ext.toLowerCase()}`);
  }
}

/** Finds an executable on PATH without running a shell. Returns its path, or null. */
export function findExecutable(name, env, platform = process.platform) {
  for (const candidate of pathCandidates(name, env, platform)) {
    if (isExecutableFile(candidate, platform)) return candidate;
  }
  return null;
}

// A PATH entry may name a file or a directory we cannot read; stat then throws
// ENOTDIR or EACCES, and the entry is simply not a match. Windows has no execute
// bit: the extension made it a candidate.
function isExecutableFile(candidate, platform) {
  try {
    const stat = statSync(candidate);
    return stat.isFile() && (platform === "win32" || (stat.mode & 0o111) !== 0);
  } catch {
    return false;
  }
}

/**
 * The first PATH entry named `name` that exists but this process may not open, or null.
 * agy's terminal sandbox lets a command see ~/.local/bin/claude but not the file in
 * ~/.local/share it links to (seen live on 2026-12-11): findExecutable skips it.
 */
export function findBlockedExecutable(name, env, platform = process.platform) {
  for (const candidate of pathCandidates(name, env, platform)) {
    if (isDeniedLink(candidate)) return candidate;
  }
  return null;
}

// The entry itself can be listed, but what it points to may not be opened. An entry
// we cannot even list (a file on PATH, a folder the sandbox denies) is not a match.
function isDeniedLink(candidate) {
  try {
    if (lstatSync(candidate, { throwIfNoEntry: false }) === undefined) return false;
  } catch {
    return false;
  }
  try {
    statSync(candidate);
    return false;
  } catch (error) {
    return error.code === "EPERM" || error.code === "EACCES";
  }
}

/** The executables of this process's ancestors, parent first; empty when `ps` fails. */
export function processAncestry(startPid = process.ppid) {
  const ps = spawnSync("ps", ["-A", "-o", "pid=,ppid=,comm="], { encoding: "utf8" });
  return ps.status === 0 ? ancestryFrom(ps.stdout, startPid) : [];
}

/** Walks `ps -o pid=,ppid=,comm=` output up from `startPid`. */
export function ancestryFrom(psOutput, startPid) {
  const table = new Map();
  for (const line of psOutput.split("\n")) {
    const match = line.match(/^\s*(\d+)\s+(\d+)\s+(.+?)\s*$/);
    if (match) table.set(Number(match[1]), { ppid: Number(match[2]), command: match[3] });
  }
  const ancestry = [];
  const seen = new Set();
  for (let pid = startPid; table.has(pid) && !seen.has(pid); pid = table.get(pid).ppid) {
    seen.add(pid);
    ancestry.push(table.get(pid).command);
  }
  return ancestry;
}

/**
 * Runs a command and collects its output. It never rejects: a command that cannot
 * start, or that runs out of time, comes back with `code: null`. On timeout the
 * command gets SIGTERM, then SIGKILL after `graceMs`, and the promise settles then
 * even if the process tree still holds its pipes.
 */
export function run(command, args, { env, cwd, timeoutMs = 20_000, graceMs = 2_000 } = {}) {
  return new Promise((resolve) => {
    let child;
    try {
      child = spawnChild(command, args, { env, cwd, stdio: ["ignore", "pipe", "pipe"] });
    } catch (error) {
      resolve({ stdout: "", stderr: "", timedOut: false, code: null, error: error.message });
      return;
    }
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    let settled = false;
    let killTimer;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      clearTimeout(killTimer);
      resolve({ stdout, stderr, timedOut, ...result });
    };
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGTERM");
      killTimer = setTimeout(() => {
        child.kill("SIGKILL");
        finish({ code: null });
      }, graceMs);
    }, timeoutMs);
    child.stdout.setEncoding("utf8").on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.setEncoding("utf8").on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("error", (error) => finish({ code: null, error: error.message }));
    child.on("close", (code) => finish({ code }));
  });
}

// Windows starts a .cmd or .bat file (npm's shims) only through cmd.exe, and Node
// refuses to spawn one without a shell, which joins the arguments as they are.
function spawnChild(command, args, options) {
  if (process.platform === "win32" && /\.(cmd|bat)$/i.test(command)) {
    return spawn(`"${command}"`, args.map(quoteForCmd), { ...options, shell: true });
  }
  return spawn(command, args, options);
}

/**
 * `argument` as cmd.exe hands it on unchanged. A review prompt and a --focus text are
 * the user's words, so what quoting cannot carry is refused rather than run: a quote,
 * `%` and `!` (expanded inside quotes) and a line break.
 */
export function quoteForCmd(argument) {
  if (/["%!\r\n]/.test(argument)) {
    throw new Error(
      'cmd.exe cannot pass this to a .cmd file: it holds ", %, ! or a line break. Install the CLI with its native installer.',
    );
  }
  // A trailing backslash would escape the closing quote.
  return `"${argument.replace(/(\\+)$/, "$1$1")}"`;
}
