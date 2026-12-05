# 008 Background jobs

Status: todo · Depends on: 005

A long review should not hold the calling harness.

Done when:
- `--bg` on `review` starts a detached worker and returns a job id at once.
- Job records live in `${XDG_STATE_HOME:-~/.local/state}/harness-bridge/<workspace hash>/jobs/`,
  never in the repository.
- `bridge jobs list | show <id> | cancel <id>` and the `jobs` skill; `cancel` stops the whole
  process tree.
- A job whose worker died is shown as failed, not running.
- Tests: queued → running → done, cancel, dead worker.
