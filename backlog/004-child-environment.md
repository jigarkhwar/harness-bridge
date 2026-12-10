# 004 Child environment and recursion guard

Status: done (2026-12-11) · Depends on: 002

Every command that starts a harness goes through one function that builds its environment.

Done when:
- The child gets `BRIDGE_DEPTH=1`; the bridge refuses any command that starts a harness when
  `BRIDGE_DEPTH` is already set, with a message that says why.
- Variables that stop a nested CLI (found in 002, e.g. `CLAUDECODE`) are removed for the child only.
- Tests: a depth-1 call is refused; the child sees the cleaned environment; the parent's is unchanged.

Done in `core/src/child.mjs`: `childEnvironment` (used by every probe now, and by every adapter
method that starts a harness later), `nestedRefusal`, and the CLI's command table, where a command
that starts a session declares it. No such command exists yet: review (005) is the first.
