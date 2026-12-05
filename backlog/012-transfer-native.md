# 012 Transfer: `--native` from Claude Code to Codex

Status: todo · Depends on: 009

Codex imports a Claude Code session itself (app-server `externalAgentConfig/import`), keeping more
than a brief does. This is what openai's `/codex:transfer` does.

Done when:
- `bridge transfer --target codex --native` from Claude Code imports the current session and
  returns `codex resume <id>`.
- `--native` for any other pair is refused with a message that names the pairs it supports.
- Live: a transferred session resumes in Codex with its history.
