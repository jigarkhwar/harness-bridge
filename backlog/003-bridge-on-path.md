# 003 `bridge` on PATH

Status: todo · Depends on: 002

Skills find the script through `<skill-dir>/../../core/bin/bridge.mjs`, which needs the model to
fill in a path. A `bridge` command on PATH makes every skill one plain line.

Done when:
- `bridge setup --link` creates `~/.local/bin/bridge` pointing at the newest installed core, after
  saying what it will create; `--unlink` removes it.
- Skills run `bridge …` and fall back to the path form when `bridge` is not on PATH.
- Tests cover link, unlink, an existing file that is not ours (left alone), and the fallback.
