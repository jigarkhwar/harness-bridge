/**
 * The environment of every harness CLI the bridge starts, and the guard against a
 * called harness calling the next one.
 */
import { MARKERS } from "./markers.mjs";

export const DEPTH_VARIABLE = "BRIDGE_DEPTH";

// What a harness sets for the commands it runs (seen live on 2026-12-11). A harness
// started with them thinks it runs inside the other one: Codex started from Claude
// Code kept CLAUDECODE=1. Configuration a user sets (CLAUDE_CONFIG_DIR, CODEX_HOME,
// ANTHROPIC_*) is not here and passes through.
const HARNESS_PREFIXES = ["CLAUDE_CODE_", "ANTIGRAVITY_", "CODEX_COMPANION_"];
const HARNESS_VARIABLES = new Set([
  ...Object.values(MARKERS).flat(),
  "CLAUDE_PID",
  "CLAUDE_EFFORT",
  "CLAUDE_ENV_FILE",
  "CLAUDE_PROJECT_DIR",
  "CLAUDE_PLUGIN_ROOT",
  "CLAUDE_PLUGIN_DATA",
  "CODEX_VERSION",
  "CODEX_CI",
  "CODEX_SANDBOX",
  "CODEX_SANDBOX_NETWORK_DISABLED",
  "CODEX_APPLY_PATCH_PRESERVE_LINE_ENDINGS",
  "PLUGIN_ROOT",
  "PLUGIN_DATA",
  "BRIDGE_HOST",
]);

function isHarnessVariable(name) {
  return HARNESS_VARIABLES.has(name) || HARNESS_PREFIXES.some((prefix) => name.startsWith(prefix));
}

/** How many bridges up this process runs: 0 when a person or a harness started it. */
export function bridgeDepth(env) {
  const depth = Number.parseInt(env[DEPTH_VARIABLE] ?? "0", 10);
  return Number.isFinite(depth) && depth > 0 ? depth : 0;
}

/**
 * The environment for a harness CLI the bridge starts: the caller's, without the
 * variables that mark a process as running inside a harness, one bridge deeper.
 * Returns a new object; `env` is not changed.
 */
export function childEnvironment(env) {
  const child = Object.fromEntries(Object.entries(env).filter(([name]) => !isHarnessVariable(name)));
  child[DEPTH_VARIABLE] = String(bridgeDepth(env) + 1);
  return child;
}

/**
 * Why a command that starts a harness session must not run here, or null when it may.
 * A harness the bridge called (a reviewer, say) has the plugins too; without this it
 * could call the next harness, and that one the next.
 */
export function nestedRefusal(env) {
  if (bridgeDepth(env) === 0) return null;
  return (
    "refused: this harness was itself started by harness-bridge " +
    `(${DEPTH_VARIABLE}=${env[DEPTH_VARIABLE]}), and a called harness may not call another one.`
  );
}
