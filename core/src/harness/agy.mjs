import path from "node:path";

import { parseJson } from "../json.mjs";
import { reviewInstructions, splitVerdict } from "./review-prompt.mjs";

// What a review may do, granted for its session only and saved nowhere (--settings).
function reviewSettings(skillDirs) {
  const git = ["diff", "log", "show", "status"].map((name) => `command(git ${name})`);
  return JSON.stringify({ permissions: { allow: [...git, ...skillDirs.map((dir) => `read_file(${dir})`)] } });
}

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
    // Headless, agy cannot ask for a permission: it denies it and ends the turn. The skill
    // lives outside the repository, so reading it is granted. Not with --add-dir: agy then
    // ran its commands in that directory.
    skillDirs: (home) => [path.join(home, ".agents", "skills", "code-review")],
    args({ base, commit, focus, model, skillDirs = [] }) {
      const args = ["--mode", "plan", "--output-format", "json", "--settings", reviewSettings(skillDirs)];
      if (model !== undefined) args.push("--model", model);
      const prompt = `Use your code-review skill if you have one. Run only git diff, log, show and status, from the current directory (no -C), one per call, without && or pipes; any other command ends the review. Start with the list of changed files, then take their diffs file by file. ${reviewInstructions({ base, commit, focus })}`;
      return [...args, "-p", prompt];
    },
    parse(stdout) {
      const answer = parseJson(stdout);
      if (answer?.status !== "SUCCESS" || typeof answer.response !== "string") return null;
      // What it asked for and was refused: the reason when the answer is empty.
      const denied = (answer.denied_actions ?? []).map((entry) => entry.action);
      return { ...splitVerdict(answer.response), sessionId: answer.conversation_id, denied };
    },
    resume: (id) => `agy --conversation ${id}`,
  },
};
