# 019 Live check: what 002 left open

Status: todo · Depends on: 002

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
