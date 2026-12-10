---
name: setup
description: Check that the Claude Code CLI is installed and signed in, so the claude plugin can call it; can also install or remove the `bridge` command. Use when the user runs claude:setup, or when another claude command says Claude Code is not ready.
allowed-tools: Bash(bridge:*), Bash(node:*)
---

# Claude Code setup

Run one command:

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
- If Claude Code is not installed or not signed in, the output names the next steps: do not install
  anything and do not sign in for the user.
- When `bridge` was not found or its copy was gone, tell the user that `claude:setup --link`
  installs it.
- Run no other command.
