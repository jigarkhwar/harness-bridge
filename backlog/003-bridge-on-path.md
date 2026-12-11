# 003 `bridge` on PATH

Status: done (2026-12-11) · Depends on: 002

Skills find the script through `<skill-dir>/../../core/bin/bridge.mjs`, which needs the model to
fill in a path. A `bridge` command on PATH makes every skill one plain line.

Done when:
- `bridge setup --link` creates `~/.local/bin/bridge` pointing at the core of the plugin whose
  skill ran it, and says what it created and where it points; `--unlink` removes it. `--bin-dir`
  puts it elsewhere (and lets the tests use a folder of their own).
- Skills run `bridge …` and fall back to the path form when `bridge` is not on PATH.
- Tests cover link, unlink, an existing file that is not ours (left alone), and the fallback.

Done: `bridge setup --link | --unlink [--bin-dir]` (`core/src/commands/link.mjs`). The command is a
shell script marked as ours; it points at the copy that ran `--link`, and says so when an update
removed that copy.

Changed from the first wording after agy's review (2026-12-11): "the newest installed core" became
the core of the plugin that ran `--link`. Each harness keeps its own copies in its own layout
(`~/.claude/plugins/cache`, `~/.codex/plugins/cache`, `~/.gemini/config/plugins`); picking the newest
across them would tie the bridge to three layouts for no gain, since every copy of one version is
the same. "After saying what it will create" became "says what it created": `--link` runs only when
the user asks for it, changes one file of its own, and `--unlink` undoes it. Live on 2026-12-11 in Claude Code (haiku, $0.03): with no `bridge` on PATH the
skill fell back to `…/plugins/agy/core/bin/bridge.mjs`, the right path this time, and showed the
output unchanged.
