# 001 Skeleton and setup

Status: done (2026-12-05) · Depends on: —

Three plugins (`claude`, `codex`, `agy`) built from one core, with one command: `setup` checks that
the target CLI is installed and signed in.

Done when:
- [x] `core/` holds the bridge, the three adapters and `setup`; `scripts/build.mjs` builds
      `plugins/` and the marketplace, `--check` catches drift.
- [x] Tests run the interface with fake CLIs and show `setup` runs only version and status commands.
- [x] `claude plugin validate` and `agy plugin validate` pass; Codex and agy install the plugins and
      list the `setup` skills.
- [x] `bridge setup` against the real CLIs reports all three.
- [x] Codex review (`codex exec review --uncommitted`): three P2 findings fixed, each with a test:
      PATH entries that cannot be read, a timeout that waited on SIGTERM, a build that needed
      Node.js 20.12.
