# 006 Review with Claude Code

Status: in progress · Depends on: 005

`claude:review` in Codex and agy.

Done when:
- `bridge review --target claude` runs `claude -p` with the diff in a file and every command and
  edit denied, on the same targets as 005.
- The session id comes from `--output-format json`; the output ends with `claude --resume <id>`.
- Tests with the fake CLI; one live run from Codex and one from agy.

Written and tested with fakes (2026-12-11); run live from a terminal; the runs from inside the other harnesses are not done. Claude Code's own `/code-review` and
Anthropic's plugin both run `git` or `gh` themselves, so the bridge asks in its own words.
