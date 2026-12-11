import path from "node:path";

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
    skillDirs: (home) => [path.join(home, ".agents", "skills", "code-review")],
    // It runs no command, so it is handed the diff.
    needsDiffFile: true,
    // For this session only (--settings), over the user's own grants: no command and no
    // write, as `git diff --output=<file>` writes anywhere (seen live 2026-12-11).
    settings: ({ readable }) =>
      JSON.stringify({
        permissions: {
          allow: readable.map((dir) => `read_file(${dir})`),
          deny: ["command(*)", "write_file(*)"],
        },
      }),
    args({ base, commit, focus, model, diffFile, settingsFile }) {
      const args = ["--mode", "plan", "--output-format", "json", "--settings", settingsFile];
      if (model !== undefined) args.push("--model", model);
      const prompt = `Use your code-review skill if you have one. The diff to review is in the file ${diffFile}: read it and the repository files it names. Run no command and write no file: both are denied. ${reviewInstructions({ base, commit, focus })}`;
      return [...args, "-p", prompt];
    },
    parse(stdout) {
      const answer = parseJson(stdout);
      if (answer?.status !== "SUCCESS" || typeof answer.response !== "string") return null;
      if (typeof answer.conversation_id !== "string") return null;
      // What it asked for and was refused: the reason when the answer is empty.
      const denied = (answer.denied_actions ?? []).map((entry) => entry.action);
      return { ...splitVerdict(answer.response), sessionId: answer.conversation_id, denied };
    },
    resume: (id) => `agy --conversation ${id}`,
  },
};
