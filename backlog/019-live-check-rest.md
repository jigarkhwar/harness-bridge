# 019 Live check: what 002 left open

Status: done (2026-12-11) · Depends on: 002

The live check of 2026-12-11 (backlog 002) answered most of its questions. These three it did not:

Done when each has an answer in `docs/architecture.md`:
- Whether `$ARGUMENTS` reaches the skill in Codex: `$claude:setup --json` in `codex exec`. (agy passes
  them on: seen.)
- Whether our `codex` plugin and openai's `codex@openai-codex` can both be installed from
  marketplaces in Claude Code, and which one answers `/codex:setup`. (With `--plugin-dir`, ours
  answered.)
- What escalation Codex asks for when a skill runs a harness CLI in its `workspace-write` sandbox
  (interactive `codex`, not `codex exec`, which never asks).

Each check costs at most a few cheap model turns; say how many before running them.

Answers ([docs/architecture.md, Live check of 2026-12-11](../docs/architecture.md#live-check-of-2026-12-11)),
from three Codex turns on `gpt-6-luna` and one Claude Code turn on haiku ($0.03):
- Arguments reach the skill in Codex: `$claude:setup --json` ran `… setup --target claude --json`.
- Both `codex` plugins installed from marketplaces load in Claude Code, but only one `codex:setup`
  is listed, and openai's (installed first) answered. Ours is shadowed until openai's is removed or
  disabled; backlog 016 depends on that.
- Escalation, seen through `codex app-server` with `approvalPolicy: on-request`: the model asks to
  rerun the same command outside the sandbox, with a reason, and the user may accept it once, accept
  that exact command for good, or cancel. Outside the sandbox the check said signed in yes. The
  setup skill as written never asks: it runs no second command.

Not tried: the other install order in Claude Code, which would need openai's plugin removed and
reinstalled.
