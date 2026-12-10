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
export async function probe(harness, { env, run, findExecutable, findBlockedExecutable = () => null }) {
  const path = findExecutable(harness.binary, env);
  if (path === null) {
    const hidden = findBlockedExecutable(harness.binary, env);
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
