import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { nestedRefusal } from "./child.mjs";
import { defaultBinDir, link, nodeFiles, renderLink, unlink } from "./commands/link.mjs";
import { review } from "./commands/review.mjs";
import { renderSetup, setup } from "./commands/setup.mjs";
import { HARNESS_NAMES } from "./harness/index.mjs";
import { codexSandbox, detectHost } from "./host.mjs";
import {
  findBlockedExecutable,
  findExecutable as findOnPath,
  processAncestry,
  run as runProcess,
} from "./proc.mjs";

export const EXIT_OK = 0;
export const EXIT_REFUSED = 1;
export const EXIT_FINDINGS = 2;
export const EXIT_USAGE = 64;

// Commands that start a harness session are refused inside a harness the bridge
// started (see nestedRefusal). setup only asks for versions and sign-in state.
const COMMANDS = {
  setup: { startsSession: false, run: runSetup },
  review: { startsSession: true, run: runReview },
};

// The copy of the bridge that is running: what `setup --link` points `bridge` at.
const ENTRY = path.resolve(fileURLToPath(new URL("../bin/bridge.mjs", import.meta.url)));

const USAGE = `Usage: bridge setup [--target ${HARNESS_NAMES.join("|")} [--install]] [--json]
       bridge setup --link | --unlink [--bin-dir <dir>] [--json]
       bridge review --target ${HARNESS_NAMES.join("|")} [--base <ref> | --commit <sha>]
                     [--focus <text>] [--model <id>]

  setup           Check that the target harness CLI is installed and signed in.
                  Without --target, checks all of them.
  setup --install Install the target's CLI when it is missing and the bridge can run
                  its installer here, then check again.
  setup --link    Put a \`bridge\` command into --bin-dir (default ~/.local/bin) that runs
                  this copy of the bridge. Never replaces a file that is not its own.
  setup --unlink  Remove that command again.
  review          Ask the target to review the uncommitted changes of this repository,
                  or those since --base, or those of --commit. Starts one session there.
                  Exit 0 no findings, 2 findings, 1 failed.
`;

/**
 * The bridge command line. Every effect goes through `io`, so tests pass fakes:
 * { env, stdout, stderr, platform?, run?, findExecutable?, findBlockedExecutable?,
 *   processAncestry?, files?, nodeVersion?, exists?, scratch? }.
 * `commands` is the command table; tests pass their own. Returns the exit code.
 */
export async function main(argv, io, commands = COMMANDS) {
  const [command, ...rest] = argv;
  if (command === undefined || command === "help" || command === "--help" || command === "-h") {
    io.stdout.write(USAGE);
    return command === undefined ? EXIT_USAGE : EXIT_OK;
  }
  if (!Object.hasOwn(commands, command)) {
    return usageError(io, `unknown command: ${command}`);
  }
  const refusal = commands[command].startsSession ? nestedRefusal(io.env) : null;
  if (refusal !== null) {
    io.stderr.write(`bridge: ${refusal}\n`);
    return EXIT_REFUSED;
  }
  return commands[command].run(rest, io);
}

async function runSetup(rest, io) {
  let options;
  try {
    ({ values: options } = parseArgs({
      args: rest,
      options: {
        target: { type: "string" },
        json: { type: "boolean", default: false },
        link: { type: "boolean", default: false },
        unlink: { type: "boolean", default: false },
        install: { type: "boolean", default: false },
        "bin-dir": { type: "string" },
      },
      strict: true,
      allowPositionals: false,
    }));
  } catch (error) {
    return usageError(io, error.message);
  }
  if (options.link || options.unlink) return runLink(options, io);
  if (options.target !== undefined && !HARNESS_NAMES.includes(options.target)) {
    return usageError(io, `unknown target: ${options.target}`);
  }
  if (options.install && options.target === undefined) {
    return usageError(io, "--install needs --target");
  }
  if (options["bin-dir"] !== undefined) {
    return usageError(io, "--bin-dir goes with --link or --unlink");
  }

  const report = await setup({
    targets: options.target === undefined ? HARNESS_NAMES : [options.target],
    host: detectHost(io.env, (io.processAncestry ?? processAncestry)()),
    codexSandbox: codexSandbox(io.env),
    nodeVersion: io.nodeVersion ?? process.versions.node,
    install: options.install,
    system: {
      env: io.env,
      platform: io.platform ?? process.platform,
      run: io.run ?? runProcess,
      findExecutable: io.findExecutable ?? findOnPath,
      findBlockedExecutable: io.findBlockedExecutable ?? findBlockedExecutable,
    },
  });
  io.stdout.write(options.json ? `${JSON.stringify(report, null, 2)}\n` : renderSetup(report));
  // An install that leaves no CLI behind failed, whatever the installer's exit code.
  const failed = report.harnesses.some((harness) => harness.installRun !== null && !harness.installRun.found);
  return failed ? EXIT_REFUSED : EXIT_OK;
}

// A ref goes into git and into the reviewer's command line: no option, no spaces.
const REF = /^[A-Za-z0-9_][A-Za-z0-9_./@{}~^-]*$/;
// Model names also take ":" and "[1m]".
const MODEL = /^[A-Za-z0-9_][A-Za-z0-9_./:@[\]-]*$/;

// "a..b" is a range, not one ref.
function isName(option, value) {
  return option === "model" ? MODEL.test(value) : REF.test(value) && !value.includes("..");
}

async function runReview(rest, io) {
  let options;
  try {
    ({ values: options } = parseArgs({
      args: rest,
      options: {
        target: { type: "string" },
        base: { type: "string" },
        commit: { type: "string" },
        focus: { type: "string" },
        model: { type: "string" },
      },
      strict: true,
      allowPositionals: false,
    }));
  } catch (error) {
    return usageError(io, error.message);
  }
  if (options.target === undefined) return usageError(io, "review needs --target");
  if (!HARNESS_NAMES.includes(options.target)) return usageError(io, `unknown target: ${options.target}`);
  if (options.base !== undefined && options.commit !== undefined) {
    return usageError(io, "--base and --commit exclude each other");
  }
  for (const name of ["base", "commit", "model"]) {
    if (options[name] !== undefined && !isName(name, options[name])) {
      return usageError(io, `--${name} is not a ${name === "model" ? "model name" : "git ref"}`);
    }
  }

  const result = await review({
    ...options,
    system: {
      env: io.env,
      platform: io.platform ?? process.platform,
      run: io.run ?? runProcess,
      findExecutable: io.findExecutable ?? findOnPath,
      exists: io.exists,
      scratch: io.scratch,
    },
  });
  if (result.error !== undefined) {
    const sandbox = codexSandbox(io.env);
    const hint =
      result.ran && sandbox?.networkDisabled
        ? "\nCodex runs this in its sandbox, with the network off: allow it to run outside the sandbox."
        : "";
    io.stderr.write(`bridge: ${result.error}${hint}\n`);
    return EXIT_REFUSED;
  }
  if (result.empty) {
    io.stdout.write("Nothing to review: there are no changes.\n");
    return EXIT_OK;
  }
  io.stdout.write(`${result.text}\n\nResume: ${result.resume}\n`);
  for (const dir of result.missingSkills) {
    io.stderr.write(
      `bridge: no ${path.basename(dir)} skill in ${path.dirname(dir)}: the review may have run without it.\n`,
    );
  }
  if (result.findings === null) {
    io.stderr.write("bridge: the review gave no verdict; read it for findings.\n");
  }
  return result.findings === false ? EXIT_OK : EXIT_FINDINGS;
}

// setup --link | --unlink: the `bridge` command on PATH.
function runLink(options, io) {
  const other = options.target !== undefined ? "--target" : options.install ? "--install" : null;
  if (options.link && options.unlink) {
    return usageError(io, "--link and --unlink exclude each other");
  }
  if (other !== null) {
    return usageError(io, `${other} does not go with --link or --unlink`);
  }
  if ((io.platform ?? process.platform) === "win32") {
    const message =
      "--link and --unlink are not supported on Windows: the command they write is a sh script. Skills run the plugin's own copy there.";
    io.stderr.write(
      options.json ? `${JSON.stringify({ ok: false, message }, null, 2)}\n` : `bridge: ${message}\n`,
    );
    return EXIT_REFUSED;
  }
  const files = io.files ?? nodeFiles;
  const binDir = path.resolve(options["bin-dir"] ?? defaultBinDir(io.env, files));
  const result = options.link
    ? link({ binDir, entry: ENTRY, env: io.env, files })
    : unlink({ binDir, files });
  (result.ok ? io.stdout : io.stderr).write(
    options.json ? `${JSON.stringify(result, null, 2)}\n` : renderLink(result),
  );
  return result.ok ? EXIT_OK : EXIT_REFUSED;
}

function usageError(io, message) {
  io.stderr.write(`bridge: ${message}\n\n${USAGE}`);
  return EXIT_USAGE;
}
