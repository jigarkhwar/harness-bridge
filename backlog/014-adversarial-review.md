# 014 Adversarial review

Status: todo · Depends on: 005

openai's `/codex:adversarial-review`: a review with its own prompt that looks for reasons the change
should not ship, answered against a JSON schema.

Done when:
- `bridge review --adversarial` sends one prompt (in `prompts/`) and one schema to any target, in
  read-only mode.
- Findings are rendered the same for all three targets; an answer that breaks the schema is shown
  raw with the parse error.
