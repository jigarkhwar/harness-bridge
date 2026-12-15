# 005 Review with Codex

Status: done (2026-12-16) · Depends on: 004

`/codex:review` in Claude Code and `codex:review` in agy. Adds the `review` command, its skill
template and the first adapter method beyond `probe`.

Done when:
- `bridge review --target codex` runs Codex's native review in its read-only sandbox:
  `--uncommitted` by default, `--base <ref>` and `--commit <sha>` when given.
- `--focus` and `--model` are passed through; nothing else picks a model.
- Codex's review text comes back as it is (but for a verdict line asked for with `--focus`), followed by `codex resume <id>`.
- Exit codes tell "no findings", "findings" and "failed" apart; the skill shows the output and
  fixes nothing.
- An empty diff is reported without calling Codex.
- Tests with the fake CLI; one live run from Claude Code and one from agy.

Written and tested with fakes (2026-12-11); run live from a terminal; the runs from inside the other harnesses are not done. Codex's native targets take no instructions, so with `--focus` it gets the adversarial-review prompt of openai's codex plugin 1.0.6 (Apache 2.0, kept in `core/third_party/openai-codex-plugin/`), with a verdict line in place of its JSON schema.
