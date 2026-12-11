import { parseJson } from "../json.mjs";

/** Google Antigravity CLI (`agy`). */
export const agy = {
  name: "agy",
  title: "Antigravity",
  binary: "agy",
  installHint: "Install the Antigravity CLI (agy) and run `agy install`",
  // No install command the bridge can run: none in `agy --help` or its changelog.
  install: null,
  loginHint: "Sign in: run `agy` once and follow its sign-in prompt",
  versionArgs: ["--version"],
  // "1.5.24"
  parseVersion: (stdout) => stdout.trim().split(/\s+/)[0] || null,
  // agy has no auth status command; reading the quota needs a signed-in account
  // and runs no model turn.
  authArgs: ["usage", "--json"],
  parseAuth({ stdout }) {
    const usage = parseJson(stdout);
    if (typeof usage?.status !== "string") return null;
    return usage.status === "SUCCESS";
  },
};
