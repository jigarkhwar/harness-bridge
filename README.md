# harness-bridge

Call Claude Code, Codex and Antigravity (`agy`) from one another: ask another harness for a code
review, or hand your session over to it.

The command names the harness you call, as in openai's `codex` plugin: in Claude Code you type
`/codex:review` or `/agy:review`, in Codex `$claude:review`, in agy `/codex:review`.

**Status:** `setup` works; `review` was run live from a terminal, not yet from inside another harness. Transfer and jobs are in the [backlog](backlog/README.md);
the design is in [docs/architecture.md](docs/architecture.md).

## Install

Install, in each harness, the plugins of the harnesses you want to call. From GitHub, pinned to a
release:

```bash
# Claude Code
claude plugin marketplace add 'https://github.com/jigarkhwar/harness-bridge.git#v0.1.1'
claude plugin install agy@harness-bridge

# Codex
codex plugin marketplace add jigarkhwar/harness-bridge --ref v0.1.1
codex plugin add claude@harness-bridge
codex plugin add agy@harness-bridge

# agy: one URL per plugin
agy plugin install https://github.com/jigarkhwar/harness-bridge/tree/v0.1.1/plugins/claude
agy plugin install https://github.com/jigarkhwar/harness-bridge/tree/v0.1.1/plugins/codex
```

Without the ref (`jigarkhwar/harness-bridge`, `…/tree/main/…`) you get `main`. A clone works too:
give its path in place of the GitHub source, and `<clone>/plugins/<name>` to agy.

In Claude Code, `codex@harness-bridge` is meant to replace openai's `codex@openai-codex`; keep
openai's until ours covers what you use (backlog 016).

## Commands

| Command | What it does |
|---|---|
| `<harness>:setup` | Checks that the harness's CLI is installed and signed in. Runs no model. When the CLI is missing, asks once whether to install it, and installs it on a yes with the vendor's installer for macOS, Linux or Windows (Claude Code, Codex, Antigravity). |
| `<harness>:review` | Asks the harness to review the uncommitted changes, or `--base <ref>`, or `--commit <sha>`; `--focus` and `--model` are passed on. Starts one session there, so it costs a turn. |
| `<harness>:setup --link` | Installs a `bridge` command into `~/.local/bin` (`--bin-dir` for another folder); `--unlink` removes it. |

Every command runs the bridge: `bridge …` when `--link` has installed it, otherwise the plugin's
own `core/bin/bridge.mjs`. You can run it yourself:

```bash
node core/bin/bridge.mjs setup
```

Needs Node.js 20 or later.
