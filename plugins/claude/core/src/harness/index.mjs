import { agy } from "./agy.mjs";
import { claude } from "./claude.mjs";
import { codex } from "./codex.mjs";

/** The harnesses a plugin can call, by name. Each is one adapter at the harness seam. */
export const HARNESSES = { claude, codex, agy };
export const HARNESS_NAMES = Object.keys(HARNESSES);

/**
 * Finds a harness's CLI and asks it for its version and sign-in state.
 * Runs only version and status commands: it never starts a model turn.
 */
export async function probe(harness, { env, run, findExecutable }) {
  const path = findExecutable(harness.binary, env);
  if (path === null) {
    return { name: harness.name, installed: false, path: null, version: null, loggedIn: null };
  }
  const [version, auth] = await Promise.all([
    run(path, harness.versionArgs, { env }),
    run(path, harness.authArgs, { env }),
  ]);
  return {
    name: harness.name,
    installed: true,
    path,
    version: version.code === 0 ? harness.parseVersion(version.stdout) : null,
    loggedIn: harness.parseAuth(auth),
  };
}
