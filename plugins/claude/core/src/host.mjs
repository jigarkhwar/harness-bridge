import { HARNESSES } from "./harness/index.mjs";

/**
 * Which harness this process runs in, or null when it cannot tell.
 * BRIDGE_HOST overrides; Claude Code marks its children with CLAUDECODE=1.
 * The markers of Codex and agy are not known yet (backlog 002).
 */
export function detectHost(env) {
  if (Object.hasOwn(HARNESSES, env.BRIDGE_HOST ?? "")) return env.BRIDGE_HOST;
  if (env.CLAUDECODE === "1") return "claude";
  return null;
}
