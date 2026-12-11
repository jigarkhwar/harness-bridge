# 018 agy's shell after a plugin skill

Status: done (2026-12-11) · Depends on: 002

Seen live on 2026-12-11 (backlog 002): in an `agy -p` conversation that ran `/claude:setup` or
`/codex:setup`, the shell said `claude not found` although `~/.local/bin/claude` exists and
`~/.local/bin` is on PATH, and `codex login status` said signed out although it is signed in. In a
conversation that ran no plugin skill, `claude --version` worked.

Done when:
- The cause is known: agy's protection of paths such as `~/.local/share/claude` and `~/.codex`,
  a sandbox that a plugin skill turns on, or something else, with the agy setting or document
  that shows it.
- `setup` run from agy either reports the harness correctly or says that agy hides it and what
  to allow.
- A live run from agy: `bridge setup` reports Claude Code and Codex as hidden, with what to do.
  (First worded "report both harnesses ready": that cannot hold while agy's sandbox is on, which
  is agy's default here; changed after agy's review.)

Found on 2026-12-11 with two cheap agy turns (`gemini-4-hydrogen`, low): the cause is agy's terminal
sandbox (`enableTerminalSandbox: true` in `~/.gemini/config/config.json`), with or without a plugin
skill. It denies `~/.local/share/claude` (where `~/.local/bin/claude` points) and `~/.codex` with
"Operation not permitted". `setup` now reports such a CLI or sign-in as unknown and says to run the
check in the user's own terminal or outside agy's sandbox. A third turn ran `bridge setup` in agy and
showed exactly that.

The next step names agy's setting (`enableTerminalSandbox`) and the hidden folders.

Not checked: the same with the sandbox off (`--settings '{"enableTerminalSandbox":false}'`), which
the maintainer has to run, since an agent may not switch another agent's sandbox off; and host
detection inside the sandbox, which said nothing because that agy ran inside Claude Code and
carried both harnesses' variables (`ps` there was not checked). With the host unknown the next step
says "a sandbox around this shell" instead of naming agy.
