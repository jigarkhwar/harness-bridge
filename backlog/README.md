# Backlog

One file per task. A task is done when every item of its "Done when" list holds, checked live
where the task says so. The design they build is in [docs/architecture.md](../docs/architecture.md).

| # | Task | Status | Depends on |
|---|---|---|---|
| 001 | [Skeleton and setup](001-skeleton-and-setup.md) | done | — |
| 002 | [Live check of what is unverified](002-live-check.md) | todo | 001 |
| 003 | [`bridge` on PATH](003-bridge-on-path.md) | todo | 002 |
| 004 | [Child environment and recursion guard](004-child-environment.md) | todo | 002 |
| 005 | [Review with Codex](005-review-codex.md) | todo | 004 |
| 006 | [Review with Claude Code](006-review-claude.md) | todo | 005 |
| 007 | [Review with agy](007-review-agy.md) | todo | 005 |
| 008 | [Background jobs](008-jobs.md) | todo | 005 |
| 009 | [Transfer: find and read the session](009-transfer-read.md) | todo | 002 |
| 010 | [Transfer: the brief](010-transfer-brief.md) | todo | 009 |
| 011 | [Transfer: `--launch`](011-transfer-launch.md) | todo | 010 |
| 012 | [Transfer: `--native` from Claude Code to Codex](012-transfer-native.md) | todo | 009 |
| 013 | [Task, in place of rescue](013-task.md) | todo | 008 |
| 014 | [Adversarial review](014-adversarial-review.md) | todo | 005 |
| 015 | [Stop-time review gate](015-stop-gate.md) | todo | 005, 008 |
| 016 | [Replace openai's codex plugin in Claude Code](016-replace-openai-codex.md) | todo | 005, 008, 011, 012, 013, 014, 015 |
| 017 | [Publish: GitHub, CI, release](017-publish.md) | todo | maintainer's review |

Order: 002 first, since its answers can change every task after it. Then review (005–008), then
transfer (009–012), then what openai's plugin has and ours does not yet (013–016).
