# 003 `bridge` on PATH

Status: done (2026-12-11) · Depends on: 002

Skills find the script through `<skill-dir>/../../core/bin/bridge.mjs`, which needs the model to
fill in a path. A `bridge` command on PATH makes every skill one plain line.

Done when:
- `bridge setup --link` creates `~/.local/bin/bridge` pointing at the newest installed core, after
  saying what it will create; `--unlink` removes it.
- Skills run `bridge …` and fall back to the path form when `bridge` is not on PATH.
- Tests cover link, unlink, an existing file that is not ours (left alone), and the fallback.

Done: `bridge setup --link | --unlink [--bin-dir]` (`core/src/commands/link.mjs`). The command is a
shell script marked as ours; it points at the copy that ran `--link`, and says so when an update
removed that copy. Live on 2026-12-11 in Claude Code (haiku, $0.03): with no `bridge` on PATH the
skill fell back to `…/plugins/agy/core/bin/bridge.mjs`, the right path this time, and showed the
output unchanged.
