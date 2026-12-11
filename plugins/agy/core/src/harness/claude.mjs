import path from "node:path";

import { parseJson } from "../json.mjs";
import { reviewInstructions, splitVerdict } from "./review-prompt.mjs";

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
  // As openai's codex plugin does for its own reviewer, the bridge collects the changes and
  // the reviewer only reads. Claude Code's /code-review runs git itself, which has no OS
  // sandbox here: `git diff --output=<file>` writes anywhere.
  review: {
    needsDiffFile: true,
    args({ base, commit, focus, model, diffFile }) {
      const args = [
        "-p",
        `The diff to review is in the file ${diffFile}: read it and the repository files it names. ${reviewInstructions({ base, commit, focus })}`,
        "--add-dir",
        path.dirname(diffFile),
        "--output-format",
        "json",
        "--permission-mode",
        "dontAsk",
        "--disallowedTools",
        "Bash,Edit,Write,NotebookEdit",
      ];
      return model === undefined ? args : [...args, "--model", model];
    },
    parse(stdout) {
      const answer = parseJson(stdout);
      if (answer?.is_error !== false || typeof answer.result !== "string") return null;
      if (typeof answer.session_id !== "string") return null;
      return { ...splitVerdict(answer.result), sessionId: answer.session_id };
    },
    resume: (id) => `claude --resume ${id}`,
  },
};
