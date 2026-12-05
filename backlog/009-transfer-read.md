# 009 Transfer: find and read the session

Status: todo · Depends on: 002

Each adapter gets `locateSession(cwd, id?)` and `readTranscript(ref)`, returning one shape:
`{ cwd, branch, turns: [{ role, text }] }`.

Done when:
- Claude Code: the current session from `CLAUDE_CODE_SESSION_ID`, else the newest transcript for the
  cwd, which the user confirms.
- Codex: through the `codex app-server` thread API, not rollout files.
- agy: the conversation id recorded by a `SessionStart` hook, else the newest conversation for the
  cwd, confirmed.
- Tool calls, tool output and reasoning are left out of `turns`.
- Fixtures of the three formats, stripped of personal data; a contract test runs the same cases on
  every adapter.
