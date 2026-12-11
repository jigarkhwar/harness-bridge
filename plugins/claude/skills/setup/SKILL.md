---
name: setup
description: Check that the Claude Code CLI is installed and signed in, so the claude plugin can call it; offers to install a missing CLI when the bridge can, and can install or remove the `bridge` command. Use when the user runs claude:setup, or when another claude command says Claude Code is not ready.
allowed-tools: Bash(bridge:*), Bash(node:*), AskUserQuestion
---

# Claude Code setup

Run:

```bash
bridge setup --target claude
```

Instead of `--target claude`:
- if the user asks to install the `bridge` command, pass `--link`;
- if the user asks to remove it, pass `--unlink`.

Add `--json` only when the user asks for JSON.

Run the same arguments with this plugin's own copy instead when the shell says `bridge` is not
found, when `bridge` says its copy is gone, and always for `--link`, so that `bridge` points at
this plugin:

```bash
node "<plugin-root>/core/bin/bridge.mjs" setup --target claude
```

`<plugin-root>` is this skill's base directory with its last two parts, `skills/setup`, removed:
for `/a/b/claude/skills/setup` it is `/a/b/claude`. Write the path out in full; do not use `..`.

Then:
- Reply with the command's output in a code block, unchanged. Do not summarize or reword it.
- If the output says `the bridge can run it: add --install`, ask the user once whether to install
  Claude Code now, and wait for the answer. Use this harness's question tool if it has one (in Claude
  Code, `AskUserQuestion`) with two options, `Install Claude Code (Recommended)` first and
  `Skip for now`; otherwise ask in one short question. On a yes, run the same command again with
  `--install` added: it installs, checks again and prints the result, which you reply with as
  above. On a no, stop.
- Otherwise do not install anything. Never sign in for the user: the output names the next steps.
- When `bridge` was not found or its copy was gone, tell the user that `claude:setup --link`
  installs it, except on Windows, where `--link` is not supported.
- Run no other command than these.
