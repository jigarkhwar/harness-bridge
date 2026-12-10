import path from "node:path";

import { HARNESSES } from "./harness/index.mjs";

/**
 * Which harness this process runs in, or null when it cannot tell.
 *
 * A harness started from another one inherits the outer one's variables (Codex
 * run from a Claude Code terminal still has CLAUDECODE=1), so the variables alone
 * cannot say which harness is the nearest. The nearest ancestor process named
 * after a harness can; `ancestry` lists the executables of this process's
 * ancestors, parent first. Without such an ancestor, the variables decide only
 * when exactly one harness has left its marks.
 */
export function detectHost(env, ancestry = []) {
  if (Object.hasOwn(HARNESSES, env.BRIDGE_HOST ?? "")) return env.BRIDGE_HOST;
  for (const executable of ancestry) {
    const name = path.basename(executable).toLowerCase();
    if (Object.hasOwn(HARNESSES, name)) return name;
  }
  const marked = Object.entries(MARKERS)
    .filter(([, names]) => names.some((name) => env[name] !== undefined))
    .map(([harness]) => harness);
  return marked.length === 1 ? marked[0] : null;
}

/** Variables each harness sets for the commands it runs (seen live on 2026-12-11). */
export const MARKERS = {
  claude: ["CLAUDECODE", "CLAUDE_CODE_SESSION_ID"],
  codex: ["CODEX_THREAD_ID", "CODEX_SESSION_ID", "CODEX_TOOL_CALL_ID"],
  agy: ["ANTIGRAVITY_CONVERSATION_ID", "ANTIGRAVITY_AGENT"],
};

/** Codex marks commands it runs in its sandbox; there the network is off. */
export function codexSandbox(env) {
  if (env.CODEX_SANDBOX === undefined) return null;
  return { kind: env.CODEX_SANDBOX, networkDisabled: env.CODEX_SANDBOX_NETWORK_DISABLED === "1" };
}
