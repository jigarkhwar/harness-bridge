import fs from "node:fs";
import os from "node:os";
import path from "node:path";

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
 * Returns { empty: true }, { error } or { text, resume, findings, missingSkills }.
 * `findings` is null when the answer does not say whether there are any; `missingSkills`
 * are the directories of the review skills the target was asked for and does not have.
 */
export async function review({ target, base, commit, focus, model, system }) {
  const harness = HARNESSES[target];
  const { env, platform, run, findExecutable, exists = fs.existsSync, scratch = tempScratch } = system;
  const executable = findExecutable(harness.binary, env, platform);
  if (executable === null) {
    return { error: `${harness.title} is not installed: run \`bridge setup --target ${target}\`` };
  }
  const git = findExecutable("git", env, platform);
  if (git === null) return { error: "git is not on PATH" };
  // As openai's codex plugin: with nothing uncommitted, the branch is what there is to review.
  if (base === undefined && commit === undefined) {
    const status = await hasChanges({ git, env, run });
    if (status.error !== undefined) return status;
    if (!status.value) {
      base = await defaultBranch({ git, env, run });
      // Not "nothing to review": the branch may hold commits nobody compared.
      if (base === undefined)
        return { error: "nothing is uncommitted and no main branch was found: pass --base <ref>" };
    }
  }
  const changes = await hasChanges({ git, base, commit, env, run });
  if (changes.error !== undefined) return changes;
  if (!changes.value) return { empty: true };

  const home = env.HOME || env.USERPROFILE;
  const wantedSkills = !home ? [] : (harness.review.skillDirs?.(home) ?? []);
  const skillDirs = wantedSkills.filter(exists);
  const missingSkills = wantedSkills.filter((dir) => !skillDirs.includes(dir));
  let work;
  let result;
  try {
    let diffFile;
    let settingsFile;
    if (harness.review.needsDiffFile) {
      const diff = await diffText({ git, base, commit, env, run });
      if (diff.error !== undefined) return diff;
      work = scratch();
      diffFile = work.write("changes.diff", diff.value);
      const readable = [...skillDirs, path.dirname(diffFile)];
      if (harness.review.settings !== undefined) {
        settingsFile = work.write("settings.json", harness.review.settings({ readable }));
      }
    }
    const args = harness.review.args({ base, commit, focus, model, diffFile, settingsFile });
    result = await run(executable, args, { env: childEnvironment(env), timeoutMs: REVIEW_TIMEOUT_MS });
  } catch (error) {
    return { error: `could not prepare the review: ${error.message}` };
  } finally {
    work?.remove();
  }
  const answer = result.code === 0 ? harness.review.parse(result.stdout, { focus }) : null;
  // `ran`: the harness itself was started, so its sandbox may be why it failed.
  if (answer === null) return { error: failure(harness, result), ran: true };
  const resume = harness.review.resume(answer.sessionId);
  // A harness may report success and say nothing, e.g. after a permission it could not ask for.
  if (answer.text === "" && answer.findings !== false) {
    const denied = answer.denied?.length ? `: it was refused permission for ${answer.denied.join(", ")}` : "";
    return { error: `${harness.title} returned an empty review${denied}\nSee why: ${resume}` };
  }
  return { text: answer.text, resume, findings: answer.findings, missingSkills };
}

function gitFailure(args, result) {
  return { error: `git ${args[0]} failed: ${result.stderr.trim() || result.error || "no output"}` };
}

// A directory of its own, so that only what is written there is granted to a reviewer. Its
// real path, because a grant names one and the system's temp directory may be a link.
function tempScratch() {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "bridge-review-")));
  return {
    write(name, text) {
      const file = path.join(dir, name);
      fs.writeFileSync(file, text);
      return file;
    },
    remove: () => fs.rmSync(dir, { recursive: true, force: true }),
  };
}

// The changes as text. Uncommitted ones come with `git status`, which names the new files.
async function diffText({ git, base, commit, env, run }) {
  const diff = ["diff", "--no-color", "--no-ext-diff"];
  const commands =
    base !== undefined
      ? [[...diff, `${base}...HEAD`, "--"]]
      : commit !== undefined
        ? [["show", "--no-color", "--no-ext-diff", "--first-parent", commit, "--"]]
        : [
            ["status", "--porcelain", "--untracked-files=all"],
            [...diff, "--cached", "--"],
            [...diff, "--"],
          ];
  const parts = [];
  for (const args of commands) {
    const result = await run(git, args, { env });
    if (result.code !== 0) return gitFailure(args, result);
    parts.push(result.stdout);
  }
  return { value: parts.join("\n") };
}

// The branch a review without a target compares with, or undefined when none is found.
async function defaultBranch({ git, env, run }) {
  const head = await run(git, ["symbolic-ref", "--quiet", "refs/remotes/origin/HEAD"], { env });
  const remote = head.code === 0 ? head.stdout.trim().replace("refs/remotes/", "") : "";
  for (const name of [remote, "main", "master", "trunk"]) {
    if (name === "") continue;
    const found = await run(git, ["rev-parse", "--verify", "--quiet", name], { env });
    if (found.code === 0) return name;
  }
  return undefined;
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
