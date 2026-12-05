# 017 Publish: GitHub, CI, release

Status: todo · Depends on: the maintainer's review

Nothing leaves this machine before the maintainer has reviewed it and run it live.

Done when:
- A personal GitHub repository, created by or with the maintainer's yes.
- CI runs `node --test "test/*.test.mjs"`, `biome check .` and `node scripts/build.mjs --check`.
- A release tags `VERSION`; installing from the GitHub URL works in all three harnesses (agy from
  a `…/tree/<ref>/plugins/<name>` URL).
