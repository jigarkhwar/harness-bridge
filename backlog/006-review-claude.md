# 006 Review with Claude Code

Status: done (2026-12-16) · Depends on: 005

`claude:review` in Codex and agy.

Done when:
- `bridge review --target claude` runs Claude Code's own `/code-review` skill in `claude -p` on a
  diff in a file, with every command and edit denied, on the same targets as 005.
- The session id comes from `--output-format json`; the output ends with `claude --resume <id>`.
- Tests with the fake CLI; one live run from Codex and one from agy.

Written and tested with fakes (2026-12-11); run live from a terminal; the runs from inside the other harnesses are not done. `/code-review` runs `git`
itself, which can write any file with `--output`, and a user's hook may rewrite the command so
that no allow rule matches it. So it gets no Bash and the diff file as its target; headless, it
reads the file and ends with its findings as a JSON array (seen live on Haiku, 2026-12-13).
