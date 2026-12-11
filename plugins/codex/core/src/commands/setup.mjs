import { HARNESSES, installer, installHint, probe, runInstall } from "../harness/index.mjs";

export const MIN_NODE_MAJOR = 20;

/**
 * Reports whether each target harness can be called: its CLI is on PATH and signed in.
 * Starts no model turn. `system` is how a harness is found and asked, as `probe` takes
 * it, plus the platform: { env, platform, run, findExecutable, findBlockedExecutable? }.
 *
 * A harness that is not installed carries `installCommand` when the bridge can install
 * it here. Only with `install` does setup run that command, then check again; the run
 * is in `installRun`.
 */
export async function setup({ targets, host, codexSandbox = null, nodeVersion, system, install = false }) {
  const nodeSupported = Number.parseInt(nodeVersion, 10) >= MIN_NODE_MAJOR;
  const harnesses = await Promise.all(
    targets.map(async (name) => {
      const harness = HARNESSES[name];
      let probed = await probe(harness, system);
      // Codex's sandbox keeps the network off and the home folder read-only: no install there.
      const plan = probed.installed === false && codexSandbox === null ? installer(harness, system) : null;
      let installRun = null;
      if (install && plan !== null) {
        const ran = await runInstall(plan, system);
        probed = await probe(harness, system);
        // An exit code alone is not enough: `curl … | sh` exits 0 when curl fails.
        installRun = { ...ran, found: probed.installed === true };
      }
      // Seen live: in Codex's workspace-write sandbox `claude auth status` says signed
      // out and `agy usage` cannot reach its server, though both are signed in.
      const status =
        codexSandbox !== null && probed.loggedIn === false ? { ...probed, loggedIn: null } : probed;
      return {
        ...status,
        title: harness.title,
        installCommand: installRun === null && plan !== null ? plan.command : null,
        installRun,
        nextSteps: nextSteps(harness, status, host, codexSandbox, system.platform, installRun),
      };
    }),
  );
  for (const harness of harnesses) {
    harness.ready = nodeSupported && harness.installed === true && harness.loggedIn === true;
  }
  return {
    host,
    codexSandbox,
    node: { version: nodeVersion, supported: nodeSupported },
    harnesses,
    ready: harnesses.every((harness) => harness.ready),
  };
}

function nextSteps(harness, status, host, codexSandbox, platform, installRun) {
  const steps = [];
  if (status.blocked !== null && status.blocked !== undefined) {
    steps.push(`${status.blocked}: ${blockedBy(host)}`);
  } else if (!status.installed && installRun?.code === 0) {
    // Either the CLI went to a folder not on PATH (seen live), or the download failed:
    // `curl … | sh` exits 0 then too. Only the installer's output tells them apart.
    steps.push(
      `The installer exited 0, but \`${harness.binary}\` is not on PATH. If its output above names a folder, add it to PATH and open a new terminal; if not, install ${harness.title} yourself: ${installRun.command}`,
    );
  } else if (!status.installed) {
    steps.push(installHint(harness, platform));
  } else if (codexSandbox !== null && status.loggedIn !== true) {
    steps.push(
      `Codex ran this check in its sandbox (${codexSandbox.kind}${codexSandbox.networkDisabled ? ", network off" : ""}), which can hide a sign-in: allow it to run outside the sandbox and check again.`,
    );
  } else if (status.loggedIn === false) {
    steps.push(harness.loginHint);
  } else if (status.loggedIn === null) {
    steps.push(
      `Could not tell whether you are signed in: run \`${harness.binary} ${harness.authArgs.join(" ")}\` yourself.`,
    );
  }
  if (host === harness.name) {
    steps.push(`You are in ${harness.title} already: calling it starts a fresh ${harness.title} session.`);
  }
  return steps;
}

// What hid a file from this check, and what to do about it.
function blockedBy(host) {
  if (host === "agy") {
    return "agy's terminal sandbox (setting enableTerminalSandbox) hides files outside the workspace, such as ~/.local/share and ~/.codex. Run this check in your own terminal, or let agy run it outside the sandbox.";
  }
  return "a sandbox around this shell hides it. Run this check in your own terminal.";
}

export function renderSetup(report) {
  const lines = [];
  const node = report.node.supported ? "ok" : `needs ${MIN_NODE_MAJOR} or later`;
  lines.push(`node     ${report.node.version} (${node})`);
  for (const harness of report.harnesses) {
    lines.push("");
    lines.push(`${harness.title} (${harness.name})`);
    lines.push(
      `  installed  ${harness.installed === null ? `unknown, ${harness.path}` : harness.installed ? `yes, ${harness.version ?? "unknown version"} at ${harness.path}` : "no"}`,
    );
    if (harness.installRun !== null) {
      const { command, code, output, found } = harness.installRun;
      lines.push(`  install    ran \`${command}\`: ${installOutcome(code, found, harness.name)}`);
      for (const line of output.split("\n")) lines.push(`             | ${line}`);
    }
    if (harness.installed !== false) lines.push(`  signed in  ${yesNo(harness.loggedIn)}`);
    lines.push(`  ready      ${harness.ready ? "yes" : "no"}`);
    for (const step of harness.nextSteps) lines.push(`  next: ${step}`);
    if (harness.installCommand !== null) lines.push("  install    the bridge can run it: add --install");
  }
  if (!report.node.supported) {
    lines.push("", `next: install Node.js ${MIN_NODE_MAJOR} or later`);
  }
  return `${lines.join("\n")}\n`;
}

function installOutcome(code, found, binary) {
  if (code !== 0) return `failed, exit ${code ?? "none"}`;
  return found ? "done" : `exit 0, but \`${binary}\` is still not found on PATH`;
}

function yesNo(value) {
  if (value === null) return "unknown";
  return value ? "yes" : "no";
}
