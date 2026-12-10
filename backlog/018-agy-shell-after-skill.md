# 018 agy's shell after a plugin skill

Status: todo · Depends on: 002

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
- A live run from agy: `/claude:setup` and `/codex:setup` report both harnesses ready.
