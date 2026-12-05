# 015 Stop-time review gate

Status: todo · Depends on: 005, 008

openai's gate: when the agent is about to stop, another harness reviews the turn and may block the
stop. All three harnesses have a `Stop` hook, with different payloads.

Done when:
- `bridge setup --enable-gate --target <h>` and `--disable-gate` turn it on and off per workspace;
  off by default.
- The hook reads each harness's payload, asks the target for `ALLOW:` or `BLOCK: <reason>`, and
  blocks the stop on `BLOCK`, a failure or a timeout, saying which.
- Live in each harness. Codex asks the user to trust plugin hooks: document it.
