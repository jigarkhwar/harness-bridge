# 007 Review with agy

Status: todo · Depends on: 005

`/agy:review` in Claude Code and `agy:review` in Codex.

Done when:
- `bridge review --target agy` runs `agy -p --mode plan` with agy's installed code-review skill, on
  the same targets as 005.
- The conversation id comes from `--output-format json`; the output ends with
  `agy --conversation <id>`.
- Tests with the fake CLI; one live run from Claude Code and one from Codex.
