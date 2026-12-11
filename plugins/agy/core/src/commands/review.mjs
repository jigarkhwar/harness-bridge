import { childEnvironment } from "../child.mjs";
import { HARNESSES } from "../harness/index.mjs";

// A review reads a whole diff and may start sub-agents: give it half an hour.
const REVIEW_TIMEOUT_MS = 1_800_000;
const ERROR_LINES = 20;

/**
 * Asks `target` to review the changes of the repository in the working directory:
 * uncommitted ones, those since `base`, or those of `commit`. Starts one session of
 * the target, unless there is nothing to review.
 *
 * Returns { empty: true }, { error } or { text, resume, findings }. `findings` is
 * null when the answer does not say whether there are any.
 */
export async function review({ target, base, commit, focus, model, system }) {
  const harness = HARNESSES[target];
  const { env, platform, run, findExecutable } = system;
  const executable = findExecutable(harness.binary, env, platform);
  if (executable === null) {
    return { error: `${harness.title} is not installed: run \`bridge setup --target ${target}\`` };
  }
  const git = findExecutable("git", env, platform);
  if (git === null) return { error: "git is not on PATH" };
  const changes = await hasChanges({ git, base, commit, env, run });
  if (changes.error !== undefined) return changes;
  if (!changes.value) return { empty: true };

  const result = await run(executable, harness.review.args({ base, commit, focus, model }), {
    env: childEnvironment(env),
    timeoutMs: REVIEW_TIMEOUT_MS,
  });
  const answer = result.code === 0 ? harness.review.parse(result.stdout) : null;
  if (answer === null) return { error: failure(harness, result) };
  return { text: answer.text, resume: harness.review.resume(answer.sessionId), findings: answer.findings };
}

// Whether there is anything to review, so that no turn is spent on an empty diff.
async function hasChanges({ git, base, commit, env, run }) {
  const args =
    base !== undefined
      ? ["diff", "--quiet", `${base}...HEAD`, "--"]
      : commit !== undefined
        ? ["show", "--pretty=format:", "--name-only", "--first-parent", commit, "--"]
        : ["status", "--porcelain", "--untracked-files=all"];
  const result = await run(git, args, { env });
  // `diff --quiet` exits 1 when there is a difference.
  if (base !== undefined && (result.code === 0 || result.code === 1)) return { value: result.code === 1 };
  if (result.code === 0) return { value: result.stdout.trim() !== "" };
  return { error: `git ${args[0]} failed: ${result.stderr.trim() || result.error || "no output"}` };
}

function failure(harness, result) {
  const why = result.timedOut
    ? "it ran out of time"
    : result.code === 0
      ? "its answer was not understood"
      : `exit ${result.code ?? "none"}`;
  const output = `${result.stdout}${result.stderr}${result.error ?? ""}`.trim().split("\n");
  return `${harness.title} review failed: ${why}\n${output.slice(-ERROR_LINES).join("\n")}`;
}
