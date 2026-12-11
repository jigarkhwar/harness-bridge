# 017 Publish: GitHub, CI, release

Status: in progress · Depends on: the maintainer's review

Done when:
- [x] A personal GitHub repository: `jigarkhwar/harness-bridge`, created private 2026-12-05 on the
      maintainer's word; public now.
- [x] CI runs `node --test`, `biome ci .` and `node scripts/build.mjs --check`, on Linux, macOS and
      Windows (`.github/workflows/ci.yml`, 2026-12-11), then installs Claude Code and Codex live on
      each through `bridge setup --install` (`scripts/check-install.mjs`). Green on PR #19.
- [ ] A release tags `VERSION`; installing from the GitHub repository works in all three harnesses
      (agy from a `…/tree/<ref>/plugins/<name>` URL).
