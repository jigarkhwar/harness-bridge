import { parseJson } from "../json.mjs";

/** Claude Code (`claude`). */
export const claude = {
  name: "claude",
  title: "Claude Code",
  binary: "claude",
  // The official native installers (code.claude.com/docs/en/setup).
  install: {
    posix: { command: "curl -fsSL https://claude.ai/install.sh | bash", needs: ["curl", "bash"] },
    win32: { command: "irm https://claude.ai/install.ps1 | iex", needs: [] },
  },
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
