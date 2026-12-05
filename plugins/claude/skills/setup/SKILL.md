---
name: setup
description: Check that the Claude Code CLI is installed and signed in, so the claude plugin can call it. Use when the user runs claude:setup, or when another claude command says Claude Code is not ready.
allowed-tools: Bash(node:*)
---

# Claude Code setup

Run one command. `<skill-dir>` is the absolute path of the folder that holds this SKILL.md.

```bash
node "<skill-dir>/../../core/bin/bridge.mjs" setup --target claude
```

Add `--json` only when the user asks for JSON.

- Show the command's output to the user as it is.
- If Claude Code is not installed or not signed in, pass on the next steps the output gives. Do not install anything and do not sign in for the user.
- Run no other Claude Code command.
