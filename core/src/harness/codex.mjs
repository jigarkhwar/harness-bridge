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
};
