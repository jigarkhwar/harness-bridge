import { parseJson } from "../json.mjs";

/** Claude Code (`claude`). */
export const claude = {
  name: "claude",
  title: "Claude Code",
  binary: "claude",
  installHint: "Install Claude Code: curl -fsSL https://claude.ai/install.sh | bash",
  loginHint: "Sign in: claude auth login",
  versionArgs: ["--version"],
  // "2.1.280 (Claude Code)"
  parseVersion: (stdout) => stdout.trim().split(/\s+/)[0] || null,
  authArgs: ["auth", "status", "--json"],
  // Prints JSON with a boolean `loggedIn`, signed in or not.
  parseAuth({ stdout }) {
    const status = parseJson(stdout);
    return typeof status?.loggedIn === "boolean" ? status.loggedIn : null;
  },
};
