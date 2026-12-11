import fs from "node:fs";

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
  const { env, platform, run, findExecutable, exists = fs.existsSync } = system;
  const executable = findExecutable(harness.binary, env, platform);
  if (executable === null) {
    return { error: `${harness.title} is not installed: run \`bridge setup --target ${target}\`` };
  }
  const git = findExecutable("git", env, platform);
  if (git === null) return { error: "git is not on PATH" };
  const changes = await hasChanges({ git, base, commit, env, run });
  if (changes.error !== undefined) return changes;
  if (!changes.value) return { empty: true };

  const rootCommit =
    commit !== undefined &&
    (await run(git, ["rev-parse", "--verify", "--quiet", `${commit}^`], { env })).code !== 0;
  const home = env.HOME ?? env.USERPROFILE;
  const skillDirs = home === undefined ? [] : (harness.review.skillDirs?.(home) ?? []).filter(exists);
  const args = harness.review.args({ base, commit, rootCommit, focus, model, skillDirs });
  const result = await run(executable, args, { env: childEnvironment(env), timeoutMs: REVIEW_TIMEOUT_MS });
  const answer = result.code === 0 ? harness.review.parse(result.stdout, { focus }) : null;
  // `ran`: the harness itself was started, so its sandbox may be why it failed.
  if (answer === null) return { error: failure(harness, result), ran: true };
  const resume = harness.review.resume(answer.sessionId);
  // A harness may report success and say nothing, e.g. after a permission it could not ask for.
  if (answer.text === "" && answer.findings === null) {
    const denied = answer.denied?.length ? `: it was refused permission for ${answer.denied.join(", ")}` : "";
    return { error: `${harness.title} returned an empty review${denied}\nSee why: ${resume}` };
  }
  return { text: answer.text, resume, findings: answer.findings };
}

function gitFailure(args, result) {
  return { error: `git ${args[0]} failed: ${result.stderr.trim() || result.error || "no output"}` };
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
  return gitFailure(args, result);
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
