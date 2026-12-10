import { parseArgs } from "node:util";

import { nestedRefusal } from "./child.mjs";
import { renderSetup, setup } from "./commands/setup.mjs";
import { HARNESS_NAMES } from "./harness/index.mjs";
import { codexSandbox, detectHost } from "./host.mjs";
import { findExecutable as findOnPath, processAncestry, run as runProcess } from "./proc.mjs";

export const EXIT_OK = 0;
export const EXIT_REFUSED = 1;
export const EXIT_USAGE = 64;

// Commands that start a harness session are refused inside a harness the bridge
// started (see nestedRefusal). setup only asks for versions and sign-in state.
const COMMANDS = { setup: { startsSession: false, run: runSetup } };

const USAGE = `Usage: bridge setup [--target ${HARNESS_NAMES.join("|")}] [--json]

  setup   Check that the target harness CLI is installed and signed in.
          Without --target, checks all of them.
`;

/**
 * The bridge command line. Every effect goes through `io`, so tests pass fakes:
 * { env, stdout, stderr, run?, findExecutable?, processAncestry?, nodeVersion? }.
 * Returns the exit code.
 */
export async function main(argv, io) {
  const [command, ...rest] = argv;
  if (command === undefined || command === "help" || command === "--help" || command === "-h") {
    io.stdout.write(USAGE);
    return command === undefined ? EXIT_USAGE : EXIT_OK;
  }
  if (!Object.hasOwn(COMMANDS, command)) {
    return usageError(io, `unknown command: ${command}`);
  }
  const refusal = COMMANDS[command].startsSession ? nestedRefusal(io.env) : null;
  if (refusal !== null) {
    io.stderr.write(`bridge: ${refusal}\n`);
    return EXIT_REFUSED;
  }
  return COMMANDS[command].run(rest, io);
}

async function runSetup(rest, io) {
  let options;
  try {
    ({ values: options } = parseArgs({
      args: rest,
      options: { target: { type: "string" }, json: { type: "boolean", default: false } },
      strict: true,
      allowPositionals: false,
    }));
  } catch (error) {
    return usageError(io, error.message);
  }
  if (options.target !== undefined && !HARNESS_NAMES.includes(options.target)) {
    return usageError(io, `unknown target: ${options.target}`);
  }

  const report = await setup({
    targets: options.target === undefined ? HARNESS_NAMES : [options.target],
    host: detectHost(io.env, (io.processAncestry ?? processAncestry)()),
    sandbox: codexSandbox(io.env),
    nodeVersion: io.nodeVersion ?? process.versions.node,
    env: io.env,
    run: io.run ?? runProcess,
    findExecutable: io.findExecutable ?? findOnPath,
  });
  io.stdout.write(options.json ? `${JSON.stringify(report, null, 2)}\n` : renderSetup(report));
  return EXIT_OK;
}

function usageError(io, message) {
  io.stderr.write(`bridge: ${message}\n\n${USAGE}`);
  return EXIT_USAGE;
}
