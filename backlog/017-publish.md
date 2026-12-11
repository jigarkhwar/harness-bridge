# 017 Publish: GitHub, CI, release

Status: done · Depends on: the maintainer's review

Done when:
- [x] A personal GitHub repository: `jigarkhwar/harness-bridge`, created private 2026-12-05 on the
      maintainer's word; public now.
- [x] CI runs `node --test`, `biome ci .` and `node scripts/build.mjs --check`, on Linux, macOS and
      Windows (`.github/workflows/ci.yml`, 2026-12-11), then installs Claude Code and Codex live on
      each through `bridge setup --install` (`scripts/check-install.mjs`). Green on PR #19.
- [x] A release tags `VERSION`: `v0.1.0` on 3071fd7, GitHub Release 0.1.0 (2026-12-11). Installing
      from GitHub works in all three harnesses, checked live on macOS in empty config homes
      (Claude Code 2.1.280, Codex 0.167.2, agy 1.5.28), from `main` and pinned to `v0.1.0`:
      Claude Code `…harness-bridge.git#v0.1.0`, Codex `--ref v0.1.0`, agy
      `…/tree/v0.1.0/plugins/<name>`. The installed copies' `core/bin/bridge.mjs setup` runs.
