import { parseJson } from "../json.mjs";
import { reviewInstructions, splitVerdict } from "./review-prompt.mjs";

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
  // agy has no review command: its installed code-review skill is asked for by name.
  review: {
    args({ base, commit, focus, model }) {
      const args = ["--mode", "plan", "--output-format", "json"];
      if (model !== undefined) args.push("--model", model);
      const prompt = `Use your code-review skill if you have one. ${reviewInstructions({ base, commit, focus })}`;
      return [...args, "-p", prompt];
    },
    parse(stdout) {
      const answer = parseJson(stdout);
      if (answer?.status !== "SUCCESS" || typeof answer.response !== "string") return null;
      return { ...splitVerdict(answer.response), sessionId: answer.conversation_id };
    },
    resume: (id) => `agy --conversation ${id}`,
  },
};
