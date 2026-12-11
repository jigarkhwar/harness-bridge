# 002 Live check of what is unverified

Status: done (2026-12-11) · Depends on: 001

The design rests on facts nobody has seen in a live run. Check each in the real harness, record the
answer in `docs/architecture.md`, and change the design where it is wrong.

Done when each has an answer:
- How a plugin skill is called in agy (`/claude:setup`? `claude:setup`? something else) and in
  Codex (`$claude:setup`?).
- Whether the model in each harness resolves `<skill-dir>` to the skill's folder, and whether
  `$ARGUMENTS` reaches the skill in Codex and agy.
- Whether `/codex:setup` from our plugin and openai's `codex` plugin can be installed side by side
  in Claude Code, and which one wins.
- Whether Codex in its default `workspace-write` sandbox can run `claude`, `agy` or `codex` (they
  need the network and their own credentials), and what escalation it asks for.
- Whether `claude -p` refuses to start inside Claude Code (`CLAUDECODE=1`), and which variables to
  clear.
- Which environment variables mark a process as running inside Codex and inside agy, for
  `detectHost`.
- What `agy -p --output-format json` returns, and whether it carries the conversation id.

Each check costs at most a few cheap model turns; say how many before running them.

Answers: [docs/architecture.md, Live check of 2026-12-11](../docs/architecture.md#live-check-of-2026-12-11).
Eleven turns on the cheapest models; Claude Code's cost about $0.06. Three questions stayed open
and moved to [019](019-live-check-rest.md): arguments in Codex, both `codex` plugins installed from
marketplaces, and Codex's escalation.
