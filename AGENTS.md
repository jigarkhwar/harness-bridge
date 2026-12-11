# harness-bridge — agent guide

Plugins that let Claude Code, Codex and agy call one another. Design: `docs/architecture.md`.
Work: `backlog/`, one file per task; keep `backlog/README.md` in step with the files.

## Commands

```bash
node --test "test/*.test.mjs"     # tests (the glob matters: test/ also holds helpers and fakes)
biome check .                      # format and lint; biome check --write . to fix
node scripts/build.mjs             # rebuild plugins/ and the marketplace after any change to core/, templates/ or VERSION
node scripts/build.mjs --check     # fails when plugins/ is out of date
```

## Rules

- `plugins/` and `.claude-plugin/marketplace.json` are generated: change `core/`, `templates/` or
  `VERSION`, then rebuild. Never edit them by hand.
- Node.js only, ESM, no dependencies. Every effect goes through `main(argv, io)`, so tests use fakes.
- Tests never reach a real harness: they put fake CLIs on a PATH of their own. A live run costs the
  maintainer's quota: say what it costs and get a yes first.
- The bridge never chooses a model; the user passes `--model`, or the called harness uses its default.
- Skills stay thin: one bridge command, output shown as is. The one exception: setup asks before
  an install and, on the user's yes, runs the same command again with `--install` (backlog 020).
- Nothing is pushed or published before the maintainer has reviewed it (backlog 017).
