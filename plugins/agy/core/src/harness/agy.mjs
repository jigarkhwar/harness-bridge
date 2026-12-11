import { parseJson } from "../json.mjs";

/** Google Antigravity CLI (`agy`). */
export const agy = {
  name: "agy",
  title: "Antigravity",
  binary: "agy",
  // The official installers (README of google-antigravity/antigravity-cli). Each ends by
  // running `agy install`, which sets up PATH.
  install: {
    posix: {
      command: "curl -fsSL https://antigravity.google/cli/install.sh | bash",
      needs: ["curl", "bash"],
    },
    win32: { command: "irm https://antigravity.google/cli/install.ps1 | iex", needs: [] },
  },
  loginHint: "Sign in: run `agy` once and follow its sign-in prompt",
  versionArgs: ["--version"],
  // "1.5.24"
  parseVersion: (stdout) => stdout.trim().split(/\s+/)[0] || null,
  // agy has no auth status command; reading the quota needs a signed-in account
  // and runs no model turn.
  authArgs: ["usage", "--json"],
  parseAuth({ code, stdout, stderr }) {
    // Signed out, agy 1.5.29 prints no JSON: "Error: Please sign in to view account usage."
    if (code !== 0 && /please sign in/i.test(`${stdout}\n${stderr}`)) return false;
    const usage = parseJson(stdout);
    if (typeof usage?.status !== "string") return null;
    return usage.status === "SUCCESS";
  },
};
