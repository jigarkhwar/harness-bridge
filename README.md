# harness-bridge

Call Claude Code, Codex and Antigravity (`agy`) from one another: ask another harness for a code
review, or hand your session over to it.

The command names the harness you call, as in openai's `codex` plugin: in Claude Code you type
`/codex:review` or `/agy:review`, in Codex `claude:review`, in agy `codex:review`.

**Status 0.1.0:** only `setup` works. Review, transfer and jobs are in the [backlog](backlog/README.md);
the design is in [docs/architecture.md](docs/architecture.md).

## Install

Install, in each harness, the plugins of the harnesses you want to call.

```bash
# Claude Code
claude plugin marketplace add ~/IdeaProjects/personal/harness-bridge
claude plugin install agy@harness-bridge

# Codex
codex plugin marketplace add ~/IdeaProjects/personal/harness-bridge
codex plugin add claude@harness-bridge
codex plugin add agy@harness-bridge

# agy: one folder per plugin
agy plugin install ~/IdeaProjects/personal/harness-bridge/plugins/claude
agy plugin install ~/IdeaProjects/personal/harness-bridge/plugins/codex
```

In Claude Code, `codex@harness-bridge` is meant to replace openai's `codex@openai-codex`; keep
openai's until ours covers what you use (backlog 016).

## Commands

| Command | What it does |
|---|---|
| `<harness>:setup` | Checks that the harness's CLI is installed and signed in. Runs no model. |

Every command runs `core/bin/bridge.mjs`; you can run it yourself:

```bash
node core/bin/bridge.mjs setup
```

Needs Node.js 20 or later.
