import { parseJson } from "../json.mjs";
import { adversarialPrompt, splitVerdict } from "./review-prompt.mjs";

// How Codex's review text heads its findings (codex-rs/protocol/src/review_format.rs).
const FINDINGS_HEADER = /^(Review comment|Full review comments):$/m;

/** OpenAI Codex CLI (`codex`). */
export const codex = {
  name: "codex",
  title: "Codex",
  binary: "codex",
  // The official standalone installers (README of openai/codex).
  install: {
    posix: { command: "curl -fsSL https://chatgpt.com/codex/install.sh | sh", needs: ["curl"] },
    win32: { command: "irm https://chatgpt.com/codex/install.ps1 | iex", needs: [] },
  },
  loginHint: "Sign in: codex login",
  versionArgs: ["--version"],
  // "codex-cli 0.167.2"
  parseVersion: (stdout) => stdout.trim().split(/\s+/).at(-1) || null,
  authArgs: ["login", "status"],
  // Exits 0 with "Logged in using …" when signed in, non-zero when not.
  parseAuth({ code, stdout, stderr }) {
    if (code === null) return null;
    return code === 0 && /logged in/i.test(`${stdout}\n${stderr}`);
  },
  // Codex's native review. Its targets take no instructions (codex-rs/exec/src/cli.rs), so
  // --focus gets the adversarial review of openai's codex plugin instead.
  review: {
    args({ base, commit, focus, model }) {
      const args = ["exec", "-s", "read-only", "review", "--json"];
      if (model !== undefined) args.push("-m", model);
      if (focus !== undefined) return [...args, adversarialPrompt({ base, commit, focus })];
      if (base !== undefined) return [...args, "--base", base];
      if (commit !== undefined) return [...args, "--commit", commit];
      return [...args, "--uncommitted"];
    },
    parse(stdout, { focus } = {}) {
      let sessionId = null;
      let text = null;
      for (const line of stdout.split("\n")) {
        const event = parseJson(line);
        // A failed turn is no review, whatever was said before it failed.
        if (event?.type === "turn.failed") return null;
        if (event?.type === "thread.started") sessionId = event.thread_id;
        if (event?.type === "item.completed" && event.item?.type === "agent_message") text = event.item.text;
      }
      if (typeof sessionId !== "string" || typeof text !== "string") return null;
      // The native targets head their findings; nothing asks them for a verdict line.
      const headed = FINDINGS_HEADER.test(text);
      if (focus === undefined) {
        // An empty answer says nothing about findings.
        return { text: text.trim(), sessionId, findings: text.trim() === "" ? null : headed };
      }
      // With --focus the prompt asks for one, and without it nothing is known.
      const answer = splitVerdict(text);
      // A heading lists findings, whatever the verdict line says.
      return { ...answer, sessionId, findings: headed ? true : answer.findings };
    },
    resume: (id) => `codex resume ${id}`,
  },
};
