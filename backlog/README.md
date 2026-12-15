# Backlog

One file per task, each with a GitHub issue. The issue is where a task is tracked and closed; the
file keeps its "Done when" list next to the code. A task is done when every item of that list
holds, checked live where the task says so. The design they build is in
[docs/architecture.md](../docs/architecture.md).

| # | Task | Issue | Status | Depends on |
|---|---|---|---|---|
| 001 | [Skeleton and setup](001-skeleton-and-setup.md) | — | done | — |
| 002 | [Live check of what is unverified](002-live-check.md) | #1 | done | 001 |
| 003 | [`bridge` on PATH](003-bridge-on-path.md) | #2 | done | 002 |
| 004 | [Child environment and recursion guard](004-child-environment.md) | #3 | done | 002 |
| 005 | [Review with Codex](005-review-codex.md) | #4 | in progress | 004 |
| 006 | [Review with Claude Code](006-review-claude.md) | #5 | in progress | 005 |
| 007 | [Review with agy](007-review-agy.md) | #6 | in progress | 005 |
| 008 | [Background jobs](008-jobs.md) | #7 | todo | 005 |
| 009 | [Transfer: find and read the session](009-transfer-read.md) | #8 | todo | 002 |
| 010 | [Transfer: the brief](010-transfer-brief.md) | #9 | todo | 009 |
| 011 | [Transfer: `--launch`](011-transfer-launch.md) | #10 | todo | 010 |
| 012 | [Transfer: `--native` from Claude Code to Codex](012-transfer-native.md) | #11 | todo | 009 |
| 013 | [Task, in place of rescue](013-task.md) | #12 | todo | 008 |
| 014 | [Adversarial review](014-adversarial-review.md) | #13 | todo | 005 |
| 015 | [Stop-time review gate](015-stop-gate.md) | #14 | todo | 005, 008 |
| 016 | [Replace openai's codex plugin in Claude Code](016-replace-openai-codex.md) | #15 | todo | 005, 008, 011, 012, 013, 014, 015 |
| 017 | [Publish: GitHub, CI, release](017-publish.md) | #16 | done | maintainer's review |
| 018 | [agy's shell after a plugin skill](018-agy-shell-after-skill.md) | #17 | done | 002 |
| 019 | [Live check: what 002 left open](019-live-check-rest.md) | #18 | done | 002 |
| 020 | [Setup installs a missing CLI](020-setup-install.md) | #20 | done | 001 |
| 021 | [Setup installs agy too](021-install-agy.md) | — | done | 020 |

Order: 002 first, since its answers can change every task after it. Then review (005–008), then
transfer (009–012), then what openai's plugin has and ours does not yet (013–016).

A commit that completes a task writes `Closes #N` with the issue number.
