# 013 Task, in place of rescue

Status: todo · Depends on: 008

openai's `/codex:rescue` hands a task to Codex. Ours does it for any target: `/codex:task`,
`claude:task`, `agy:task`.

Done when:
- `bridge task --target <h> [--write] [--resume] [--bg] "<task>"` runs the task in the target;
  read-only unless `--write`.
- `--resume` continues the last task thread of this workspace in that harness.
- Output verbatim, with the resume command; a live run per target.
