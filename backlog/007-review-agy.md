# 007 Review with agy

Status: done (2026-12-16) · Depends on: 005

`/agy:review` in Claude Code and `agy:review` in Codex.

Done when:
- `bridge review --target agy` runs `agy -p --mode plan` with agy's installed code-review skill, on
  the same targets as 005.
- The conversation id comes from `--output-format json`; the output ends with
  `agy --conversation <id>`.
- Tests with the fake CLI; one live run from Claude Code and one from Codex.

Written and tested with fakes (2026-12-11); run live from a terminal; the runs from inside the other harnesses are not done. `agy` is asked to use its code-review skill on the diff file, and nothing else.
The skill gives no verdict, so the review exits 2: it is to be read. Headless, it ends the turn on a
permission it would have to ask for, and a `git diff` it may run can write any file with
`--output`. So the diff is in a file and `--settings` denies every command and write for that
session (seen live 2026-12-11).
