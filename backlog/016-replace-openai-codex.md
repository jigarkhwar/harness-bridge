# 016 Replace openai's codex plugin in Claude Code

Status: todo · Depends on: 005, 008, 011, 012, 013, 014, 015

Decided 2026-12-05: in Claude Code our `codex` plugin replaces `codex@openai-codex`, so `/codex:*`
behaves the same as `claude:*` and `agy:*` elsewhere.

Done when:
- Ours covers what the maintainer uses from openai's: review, transfer, rescue (as `task`),
  adversarial review, the stop gate, status/result/cancel (as `jobs`).
- The maintainer agrees; then `codex@openai-codex` is uninstalled and ours installed, and `/codex:*`
  is run live once per command.
- Never uninstall openai's plugin before ours is installed and working.

Seen in 019: while both are installed from marketplaces, openai's `codex:*` commands shadow ours;
replacing means removing or disabling `codex@openai-codex`, not only installing ours.
