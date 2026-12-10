import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/** The line that marks a `bridge` file on PATH as ours, so we only ever replace or remove ours. */
export const SHIM_MARKER = "# harness-bridge shim";

/** Where `--link` puts `bridge` unless told otherwise. */
export function defaultBinDir(env) {
  return path.join(env.HOME ?? os.homedir(), ".local", "bin");
}

/**
 * A shell script that runs one installed copy of the bridge. A harness keeps a plugin
 * in a folder named by its version, so an update can remove that copy: the script
 * then says so instead of failing obscurely.
 */
export function shimText(entry) {
  const quoted = `'${entry.replaceAll("'", `'"'"'`)}'`;
  return `#!/bin/sh
${SHIM_MARKER}: made by \`bridge setup --link\`; \`bridge setup --unlink\` removes it.
entry=${quoted}
if [ ! -f "$entry" ]; then
  echo "bridge: $entry is gone (the plugin was updated or removed); run the setup skill with --link again" >&2
  exit 1
fi
exec node "$entry" "$@"
`;
}

/** Puts `bridge` into `binDir`, unless a file there that is not ours has the name. */
export function link({ binDir, entry, env }) {
  const target = path.join(binDir, "bridge");
  const existing = ownership(target);
  if (existing === "foreign") {
    return { ok: false, path: target, message: `${target} exists and is not harness-bridge's: left alone` };
  }
  fs.mkdirSync(binDir, { recursive: true });
  fs.writeFileSync(target, shimText(entry), { mode: 0o755 });
  fs.chmodSync(target, 0o755);
  const onPath = (env.PATH ?? "")
    .split(path.delimiter)
    .some((dir) => dir !== "" && path.resolve(dir) === path.resolve(binDir));
  return {
    ok: true,
    action: existing === "ours" ? "replaced" : "created",
    path: target,
    entry,
    onPath,
  };
}

/** Removes `bridge` from `binDir` if it is ours. */
export function unlink({ binDir }) {
  const target = path.join(binDir, "bridge");
  const existing = ownership(target);
  if (existing === "foreign") {
    return { ok: false, path: target, message: `${target} is not harness-bridge's: left alone` };
  }
  if (existing === "ours") fs.rmSync(target);
  return { ok: true, action: existing === "ours" ? "removed" : "absent", path: target };
}

export function renderLink(result) {
  if (!result.ok) return `bridge: ${result.message}\n`;
  const lines = [];
  if (result.action === "removed") lines.push(`Removed ${result.path}.`);
  if (result.action === "absent") lines.push(`Nothing to remove: ${result.path} does not exist.`);
  if (result.action === "created" || result.action === "replaced") {
    lines.push(
      `${result.action === "created" ? "Created" : "Replaced"} ${result.path}; it runs ${result.entry}.`,
    );
    if (!result.onPath)
      lines.push(`${path.dirname(result.path)} is not on your PATH: add it, or call ${result.path}.`);
  }
  return `${lines.join("\n")}\n`;
}

// "absent", "ours", or "foreign" (anything else with that name, a folder included).
function ownership(target) {
  const stat = fs.lstatSync(target, { throwIfNoEntry: false });
  if (stat === undefined) return "absent";
  if (!stat.isFile()) return "foreign";
  const head = fs.readFileSync(target, "utf8").split("\n", 3);
  return head.some((line) => line.startsWith(SHIM_MARKER)) ? "ours" : "foreign";
}
