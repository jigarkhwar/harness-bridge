---
name: setup
description: Check that the Codex CLI is installed and signed in, so the codex plugin can call it. Use when the user runs codex:setup, or when another codex command says Codex is not ready.
allowed-tools: Bash(node:*)
---

# Codex setup

Run one command. `<skill-dir>` is the absolute path of the folder that holds this SKILL.md.

```bash
node "<skill-dir>/../../core/bin/bridge.mjs" setup --target codex
```

Add `--json` only when the user asks for JSON.

- Show the command's output to the user as it is.
- If Codex is not installed or not signed in, pass on the next steps the output gives. Do not install anything and do not sign in for the user.
- Run no other Codex command.
