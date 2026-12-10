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
 */
export async function probe(harness, { env, run, findExecutable }) {
  const path = findExecutable(harness.binary, env);
  if (path === null) {
    return { name: harness.name, installed: false, path: null, version: null, loggedIn: null };
  }
  const child = childEnvironment(env);
  const [version, auth] = await Promise.all([
    run(path, harness.versionArgs, { env: child }),
    run(path, harness.authArgs, { env: child }),
  ]);
  return {
    name: harness.name,
    installed: true,
    path,
    version: version.code === 0 ? harness.parseVersion(version.stdout) : null,
    loggedIn: harness.parseAuth(auth),
  };
}
