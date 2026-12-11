/** What the bridge says to a reviewer that has no native review command. */

const VERDICT = /^[ \t*_`]*BRIDGE-VERDICT:[ \t*_`]*(findings|clean)[ \t*_`.]*$/i;

/** The changes under review, in words. */
export function describeChanges({ base, commit }) {
  if (base !== undefined) return `the changes on this branch since ${base} (git diff ${base}...HEAD)`;
  if (commit !== undefined) return `the changes of commit ${commit} (git show ${commit})`;
  return "the uncommitted changes: staged, unstaged and untracked files";
}

export function reviewInstructions({ base, commit, focus }) {
  const lines = [
    `Review ${describeChanges({ base, commit })}.`,
    "Look for what should stop it from being merged: bugs, security holes, lost data, unhandled failures. Report each with its file and line, what goes wrong and how to fix it; no style remarks.",
    "Only read: change no file and run no command that changes anything.",
  ];
  if (focus !== undefined) lines.push(`Focus on: ${focus}`);
  lines.push(
    "End your reply with exactly one line: `BRIDGE-VERDICT: findings` if you report anything to fix, otherwise `BRIDGE-VERDICT: clean`.",
  );
  // One line: a line break cannot go through the .cmd shim of a CLI installed by npm.
  return lines.join(" ");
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
