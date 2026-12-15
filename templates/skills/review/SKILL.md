---
name: review
description: Ask {{title}} to review the code changes of this repository. Use when the user runs {{name}}:review or asks for a review by {{title}}. It costs a turn of {{title}}, so do not run it unasked.
allowed-tools: Bash(bridge:*), Bash(node:*)
---

# Review by {{title}}

Run in the user's repository:

```bash
bridge review --target {{name}}
```

Pass on what the user asked for:
- changes since a branch or commit: `--base <ref>`;
- one commit: `--commit <sha>`;
- something to look at: `--focus "<text>"`;
- a model the user named: `--model <id>`. Never pick one yourself.

Without `--base` or `--commit` the uncommitted changes are reviewed, or, when there are none, the
current branch against the main one.

Run the same arguments with this plugin's own copy instead when the shell says `bridge` is not
found or when `bridge` says its copy is gone:

```bash
node "<plugin-root>/core/bin/bridge.mjs" review --target {{name}}
```

`<plugin-root>` is this skill's base directory with its last two parts, `skills/review`, removed:
for `/a/b/{{name}}/skills/review` it is `/a/b/{{name}}`. Write the path out in full; do not use `..`.

Then:
- A review takes minutes, up to 30: longer than a foreground command may be allowed. Unless the
  change is tiny, one or two files, run it in the background if you can, and wait for it.
- Reply with the command's output in a code block, unchanged. Do not summarize or reword it.
- Exit code 2 means the review found something, or did not say whether it did: it is a result,
  not a failure. Do not run it again.
- Fix nothing unless the user then asks for it.
- If it says {{title}} is not installed or not signed in, tell the user to run `{{name}}:setup`.
- Run no other command than these.
