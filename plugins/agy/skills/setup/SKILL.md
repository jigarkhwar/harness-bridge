---
name: setup
description: Check that the Antigravity CLI is installed and signed in, so the agy plugin can call it; can also install or remove the `bridge` command. Use when the user runs agy:setup, or when another agy command says Antigravity is not ready.
allowed-tools: Bash(bridge:*), Bash(node:*)
---

# Antigravity setup

Run one command:

```bash
bridge setup --target agy
```

Instead of `--target agy`:
- if the user asks to install the `bridge` command, pass `--link`;
- if the user asks to remove it, pass `--unlink`.

Add `--json` only when the user asks for JSON.

Run the same arguments with this plugin's own copy instead when the shell says `bridge` is not
found, when `bridge` says its copy is gone, and always for `--link`, so that `bridge` points at
this plugin:

```bash
node "<plugin-root>/core/bin/bridge.mjs" setup --target agy
```

`<plugin-root>` is this skill's base directory with its last two parts, `skills/setup`, removed:
for `/a/b/agy/skills/setup` it is `/a/b/agy`. Write the path out in full; do not use `..`.

Then:
- Reply with the command's output in a code block, unchanged. Do not summarize or reword it.
- If Antigravity is not installed or not signed in, the output names the next steps: do not install
  anything and do not sign in for the user.
- When `bridge` was not found or its copy was gone, tell the user that `agy:setup --link`
  installs it.
- Run no other command.
