# 007 Review with agy

Status: in progress · Depends on: 005

`/agy:review` in Claude Code and `agy:review` in Codex.

Done when:
- `bridge review --target agy` runs `agy -p --mode plan` with agy's installed code-review skill, on
  the same targets as 005.
- The conversation id comes from `--output-format json`; the output ends with
  `agy --conversation <id>`.
- Tests with the fake CLI; one live run from Claude Code and one from Codex.

Written and tested with fakes (2026-12-11); the live runs are not done. `agy` is asked in the prompt to use its code-review skill.
