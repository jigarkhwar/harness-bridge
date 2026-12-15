/**
 * Codex's review with --focus. Its native targets take no instructions, so, as openai's
 * codex plugin does for focused reviews, it gets the plugin's adversarial-review prompt.
 *
 * Adapted from prompts/adversarial-review.md of openai's codex plugin for Claude Code, 1.0.6
 * (github.com/openai/codex-plugin-cc), Copyright 2026 OpenAI, under the Apache License 2.0:
 * core/third_party/openai-codex-plugin/LICENSE. Changed: the reviewer collects the changes
 * itself with read-only git, and it ends with a verdict line instead of JSON to a schema.
 */

const VERDICT = /^[ \t*_`]*BRIDGE-VERDICT:[ \t*_`]*(findings|clean)[ \t*_`.]*$/i;

/** The changes under review, in words. */
function describeChanges({ base, commit }) {
  if (base !== undefined) return `the changes on this branch since ${base} (git diff ${base}...HEAD)`;
  if (commit !== undefined) return `the changes of commit ${commit} (git show ${commit})`;
  return "the uncommitted changes: staged, unstaged and untracked files";
}

export function adversarialPrompt({ base, commit, focus }) {
  const sections = [
    "<role> You are Codex performing an adversarial software review. Your job is to break confidence in the change, not to validate it. </role>",
    `<task> Review the repository's changes as if you are trying to find the strongest reasons this change should not ship yet. Target: ${describeChanges({ base, commit })}. User focus: ${focus} </task>`,
    "<operating_stance> Default to skepticism. Assume the change can fail in subtle, high-cost, or user-visible ways until the evidence says otherwise. Do not give credit for good intent, partial fixes, or likely follow-up work. If something only works on the happy path, treat that as a real weakness. </operating_stance>",
    "<attack_surface> Prioritize the kinds of failures that are expensive, dangerous, or hard to detect: auth, permissions, tenant isolation, and trust boundaries; data loss, corruption, duplication, and irreversible state changes; rollback safety, retries, partial failure, and idempotency gaps; race conditions, ordering assumptions, stale state, and re-entrancy; empty-state, null, timeout, and degraded dependency behavior; version skew, schema drift, migration hazards, and compatibility regressions; observability gaps that would hide failure or make recovery harder. </attack_surface>",
    "<review_method> Actively try to disprove the change. Look for violated invariants, missing guards, unhandled failure paths, and assumptions that stop being true under stress. Trace how bad inputs, retries, concurrent actions, or partially completed operations move through the code. Weight the user focus heavily, but still report any other material issue you can defend. Inspect the target diff yourself with read-only git commands before finalizing findings. </review_method>",
    "<finding_bar> Report only material findings. Do not include style feedback, naming feedback, low-value cleanup, or speculative concerns without evidence. A finding should answer: 1. What can go wrong? 2. Why is this code path vulnerable? 3. What is the likely impact? 4. What concrete change would reduce the risk? </finding_bar>",
    "<output_contract> Keep the output compact and specific. Every finding must include the affected file and lines, your confidence, and a concrete recommendation. Write the summary like a terse ship/no-ship assessment, not a neutral recap. End your reply with exactly one line: `BRIDGE-VERDICT: findings` if there is any material risk worth blocking on, otherwise `BRIDGE-VERDICT: clean`. </output_contract>",
    "<grounding_rules> Be aggressive, but stay grounded. Every finding must be defensible from the repository or tool outputs. Do not invent files, lines, code paths, incidents, attack chains, or runtime behavior you cannot support. If a conclusion depends on an inference, state that explicitly in the finding body and keep the confidence honest. </grounding_rules>",
    "<calibration_rules> Prefer one strong finding over several weak ones. Do not dilute serious issues with filler. If the change looks safe, say so directly and report no findings. </calibration_rules>",
  ];
  // One line: a line break cannot go through the .cmd shim of a CLI installed by npm.
  return sections.join(" ");
}

/**
 * The review without its verdict line, and what that line said (null without one). Only
 * the last line counts: a review may quote a verdict from the code it reads.
 */
export function splitVerdict(text) {
  const body = text.trim();
  const cut = body.lastIndexOf("\n") + 1;
  const match = body.slice(cut).trim().match(VERDICT);
  if (match === null) return { text: body, findings: null };
  return { text: body.slice(0, cut).trim(), findings: match[1].toLowerCase() === "findings" };
}
