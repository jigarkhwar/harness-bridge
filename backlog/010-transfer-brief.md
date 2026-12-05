# 010 Transfer: the brief

Status: todo · Depends on: 009

`bridge transfer --target <h>` turns a transcript into a brief and prints how to open the target
with it. It starts nothing.

Done when:
- The brief holds the goal (first and latest user requests), decisions, open questions, the last
  answer, and the branch and changed files from `git`.
- Strings that look like keys, tokens or passwords are masked; the brief has a size cap.
- The brief is written to the state directory and shown in full; the printed command opens the
  target harness with it.
- The `transfer` skill template exists for all three plugins.
- Tests: masking, the cap, an empty session, a session outside a git repository.
