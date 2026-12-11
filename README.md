# harness-bridge

Call Claude Code, Codex and Antigravity (`agy`) from one another: ask another harness for a code
review, or hand your session over to it.

The command names the harness you call, as in openai's `codex` plugin: in Claude Code you type
`/codex:review` or `/agy:review`, in Codex `$claude:review`, in agy `/codex:review`.

**Status 0.1.0:** only `setup` works. Review, transfer and jobs are in the [backlog](backlog/README.md);
the design is in [docs/architecture.md](docs/architecture.md).

## Install

Install, in each harness, the plugins of the harnesses you want to call. From a clone
(`git clone https://github.com/jigarkhwar/harness-bridge`), with `<repo>` its path:

```bash
# Claude Code
claude plugin marketplace add <repo>
claude plugin install agy@harness-bridge

# Codex
codex plugin marketplace add <repo>
codex plugin add claude@harness-bridge
codex plugin add agy@harness-bridge

# agy: one folder per plugin
agy plugin install <repo>/plugins/claude
agy plugin install <repo>/plugins/codex
```

Installing straight from GitHub is not checked yet (issue #16).

In Claude Code, `codex@harness-bridge` is meant to replace openai's `codex@openai-codex`; keep
openai's until ours covers what you use (backlog 016).

## Commands

| Command | What it does |
|---|---|
| `<harness>:setup` | Checks that the harness's CLI is installed and signed in. Runs no model. When the CLI is missing, asks once whether to install it, and installs it on a yes with the vendor's installer for macOS, Linux or Windows (Claude Code, Codex). |
| `<harness>:setup --link` | Installs a `bridge` command into `~/.local/bin` (`--bin-dir` for another folder); `--unlink` removes it. |

Every command runs the bridge: `bridge …` when `--link` has installed it, otherwise the plugin's
own `core/bin/bridge.mjs`. You can run it yourself:

```bash
node core/bin/bridge.mjs setup
```

Needs Node.js 20 or later.
