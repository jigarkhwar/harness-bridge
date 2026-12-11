# 007 Review with agy

Status: in progress · Depends on: 005

`/agy:review` in Claude Code and `agy:review` in Codex.

Done when:
- `bridge review --target agy` runs `agy -p --mode plan` with agy's installed code-review skill, on
  the same targets as 005.
- The conversation id comes from `--output-format json`; the output ends with
  `agy --conversation <id>`.
- Tests with the fake CLI; one live run from Claude Code and one from Codex.

Written and tested with fakes (2026-12-11); run live from a terminal; the runs from inside the other harnesses are not done. `agy` is asked in the prompt to use its code-review skill. Headless, it ends the turn on any
permission it would have to ask for, so the skill's folder joins its workspace and `--settings`
grants `git diff`, `log`, `show` and `status` for that session only (seen live 2026-12-11).
