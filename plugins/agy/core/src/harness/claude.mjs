import { parseJson } from "../json.mjs";
import { reviewInstructions, splitVerdict } from "./review-prompt.mjs";

// git's empty tree: what a root commit, which has no parent, is compared with.
const EMPTY_TREE = "4b825dc642cb6eb9a060e54bf8d69288fbee4904";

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
  // Claude Code's own code-review skill, which takes a ref range. Anthropic's
  // code-review plugin reviews only GitHub pull requests, so it cannot be used here.
  review: {
    args({ base, commit, rootCommit, focus, model }) {
      const parent = rootCommit ? EMPTY_TREE : `${commit}^`;
      const range =
        base !== undefined ? `${base}...HEAD` : commit !== undefined ? `${parent}..${commit}` : "";
      const command = range === "" ? "/code-review" : `/code-review ${range}`;
      const args = [
        "-p",
        `${command} Run one git command per call (diff, log, show or status), without && or pipes. ${reviewInstructions({ base, commit, focus })}`,
        "--output-format",
        "json",
        // Whatever would ask is refused. A deny rule wins over an allow rule, so these git
        // commands cannot write through `--output`.
        "--permission-mode",
        "dontAsk",
        "--allowedTools",
        "Bash(git diff:*),Bash(git log:*),Bash(git show:*),Bash(git status:*)",
        "--disallowedTools",
        "Edit,Write,NotebookEdit,Bash(git *--output*)",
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
