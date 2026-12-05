# 004 Child environment and recursion guard

Status: todo · Depends on: 002

Every command that starts a harness goes through one function that builds its environment.

Done when:
- The child gets `BRIDGE_DEPTH=1`; the bridge refuses any command that starts a harness when
  `BRIDGE_DEPTH` is already set, with a message that says why.
- Variables that stop a nested CLI (found in 002, e.g. `CLAUDECODE`) are removed for the child only.
- Tests: a depth-1 call is refused; the child sees the cleaned environment; the parent's is unchanged.
