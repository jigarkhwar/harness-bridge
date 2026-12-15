import path from "node:path";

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
  // Its own /code-review skill, run on a diff the bridge collects: as in openai's codex
  // plugin, the reviewer only reads. The skill would run git itself, which has no OS sandbox
  // here (`git diff --output=<file>` writes anywhere), so it gets no Bash.
  review: {
    needsDiffFile: true,
    args({ focus, model, diffFile }) {
      const command = focus === undefined ? `/code-review ${diffFile}` : `/code-review ${diffFile} ${focus}`;
      const args = [
        "-p",
        command,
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
      const text = answer.result.trim();
      return { text, findings: reportedFindings(text), sessionId: answer.session_id };
    },
    resume: (id) => `claude --resume ${id}`,
  },
};

/**
 * Whether /code-review found anything: headless, it ends with its findings as a JSON array
 * in a fenced block (seen live 2026-12-13). Null when there is no such block.
 */
function reportedFindings(text) {
  const block = [...text.matchAll(/```json[ \t]*\r?\n([\s\S]*?)\r?\n```/g)].at(-1);
  const findings = block === undefined ? undefined : parseJson(block[1]);
  return Array.isArray(findings) ? findings.length > 0 : null;
}
