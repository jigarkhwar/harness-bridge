import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/** The line that marks a `bridge` file on PATH as ours, so we only ever replace or remove ours. */
export const SHIM_MARKER = "# harness-bridge shim";

/**
 * The file operations `--link` and `--unlink` need: the seam where tests put an
 * in-memory folder. `lstat` returns undefined for a missing file; the others throw.
 */
export const nodeFiles = {
  lstat: (file) => fs.lstatSync(file, { throwIfNoEntry: false }),
  readText: (file) => fs.readFileSync(file, "utf8"),
  writeExecutable(file, text) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text, { mode: 0o755 });
    fs.chmodSync(file, 0o755);
  },
  remove: (file) => fs.rmSync(file),
  realpath: (file) => fs.realpathSync(file),
  homedir: () => os.homedir(),
};

/** Where `--link` puts `bridge` unless told otherwise. */
export function defaultBinDir(env, files = nodeFiles) {
  return path.join(env.HOME || files.homedir(), ".local", "bin");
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
export function link({ binDir, entry, env, files = nodeFiles }) {
  const target = path.join(binDir, "bridge");
  const existing = ownership(target, files);
  if (existing !== "absent" && existing !== "ours") return refusal(target, existing);
  files.writeExecutable(target, shimText(entry));
  return {
    ok: true,
    action: existing === "ours" ? "replaced" : "created",
    path: target,
    entry,
    onPath: onPath(binDir, env, files),
  };
}

/** Removes `bridge` from `binDir` if it is ours. */
export function unlink({ binDir, files = nodeFiles }) {
  const target = path.join(binDir, "bridge");
  const existing = ownership(target, files);
  if (existing !== "absent" && existing !== "ours") return refusal(target, existing);
  if (existing === "ours") files.remove(target);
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

function refusal(target, existing) {
  const why = existing === "unreadable" ? "cannot be read" : "is not harness-bridge's";
  return { ok: false, path: target, message: `${target} exists and ${why}: left alone` };
}

// "absent", "ours", "foreign" (anything else with that name, a folder included), or
// "unreadable": a file we may not read could be anyone's, so it is left alone too.
function ownership(target, files) {
  let stat;
  try {
    stat = files.lstat(target);
  } catch {
    return "unreadable";
  }
  if (stat === undefined) return "absent";
  if (!stat.isFile()) return "foreign";
  let text;
  try {
    text = files.readText(target);
  } catch {
    return "unreadable";
  }
  return text.split("\n", 3).some((line) => line.startsWith(SHIM_MARKER)) ? "ours" : "foreign";
}

// Whether a shell would find `bridge` in `binDir`: PATH may spell it with a leading
// `~` (fish, or a quoted export) or through a symbolic link.
function onPath(binDir, env, files) {
  const home = env.HOME || files.homedir();
  const real = (dir) => {
    const absolute = path.resolve(dir.replace(/^~(?=$|\/)/, home));
    try {
      return files.realpath(absolute);
    } catch {
      return absolute;
    }
  };
  const wanted = real(binDir);
  return (env.PATH ?? "").split(path.delimiter).some((dir) => dir !== "" && real(dir) === wanted);
}
