/**
 * The environment of every harness CLI the bridge starts, and the guard against a
 * called harness calling the next one.
 */
import { MARKERS } from "./markers.mjs";

export const DEPTH_VARIABLE = "BRIDGE_DEPTH";

// What a harness sets for the commands it runs (seen live on 2026-12-11). A harness
// started with them thinks it runs inside the other one: Codex started from Claude
// Code kept CLAUDECODE=1.
//
// Claude Code sets dozens of CLAUDE_CODE_* variables for its own session (the desktop
// app more), so that prefix goes, except the settings a user gives Claude Code to pick
// the account, the provider and the limits. Other configuration (CLAUDE_CONFIG_DIR,
// CODEX_HOME, ANTHROPIC_*) is not touched. agy's and Codex's variables are named one
// by one: only those seen are known not to be a user's settings.
const CLAUDE_SESSION_PREFIX = "CLAUDE_CODE_";
const CLAUDE_SETTING_PREFIXES = [
  "CLAUDE_CODE_USE_", // _BEDROCK, _VERTEX, _FOUNDRY
  "CLAUDE_CODE_SKIP_", // _BEDROCK_AUTH, _VERTEX_AUTH
  "CLAUDE_CODE_OAUTH_", // _TOKEN
  "CLAUDE_CODE_API_KEY_",
  "CLAUDE_CODE_CLIENT_", // _CERT, _KEY
  "CLAUDE_CODE_MAX_", // _OUTPUT_TOKENS
  "CLAUDE_CODE_SUBAGENT_MODEL",
  "CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC",
];
const HARNESS_VARIABLES = new Set([
  ...Object.values(MARKERS).flat(),
  "CLAUDE_PID",
  "CLAUDE_EFFORT",
  "CLAUDE_ENV_FILE",
  "CLAUDE_PROJECT_DIR",
  "CLAUDE_PLUGIN_ROOT",
  "CLAUDE_PLUGIN_DATA",
  "CLAUDE_AGENT_SDK_VERSION",
  "CODEX_VERSION",
  "CODEX_CI",
  "CODEX_SANDBOX",
  "CODEX_SANDBOX_NETWORK_DISABLED",
  "CODEX_APPLY_PATCH_PRESERVE_LINE_ENDINGS",
  "CODEX_COMPANION_SESSION_ID",
  "CODEX_COMPANION_TRANSCRIPT_PATH",
  "ANTIGRAVITY_AGENTAPI_EXE",
  "ANTIGRAVITY_APP_DATA_DIR",
  "ANTIGRAVITY_CSRF_TOKEN",
  "ANTIGRAVITY_LS_ADDRESS",
  "ANTIGRAVITY_LS_VERSION",
  "ANTIGRAVITY_PROJECT_ID",
  "ANTIGRAVITY_SOURCE_METADATA",
  "ANTIGRAVITY_TRAJECTORY_ID",
  "PLUGIN_ROOT",
  "PLUGIN_DATA",
  "BRIDGE_HOST",
]);

function isHarnessVariable(name) {
  if (HARNESS_VARIABLES.has(name)) return true;
  return (
    name.startsWith(CLAUDE_SESSION_PREFIX) &&
    !CLAUDE_SETTING_PREFIXES.some((setting) => name.startsWith(setting))
  );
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
