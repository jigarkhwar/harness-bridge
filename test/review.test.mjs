import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";

import { EXIT_FINDINGS, EXIT_OK, EXIT_REFUSED, EXIT_USAGE, main } from "../core/src/cli.mjs";
import { quoteForCmd } from "../core/src/proc.mjs";
import { capture, fakePath, REPO_ROOT, tempDir } from "./support.mjs";

const CLEAN = "The change looks correct.";
const FOUND = "One problem.\n\nReview comment:\n\n- [P1] Off by one — /r/a.js:1-2\n  It skips the last item.";

function codexEvents(text, thread = "th-1") {
  return [
    { type: "thread.started", thread_id: thread },
    { type: "item.completed", item: { type: "agent_message", text } },
  ]
    .map((event) => JSON.stringify(event))
    .join("\n");
}

/** A machine where git says `diff` and every harness answers `answer`. */
function machine({
  answer = { code: 0, stdout: codexEvents(CLEAN), stderr: "" },
  diff = true,
  env = {},
} = {}) {
  const calls = [];
  const streams = {
    env,
    platform: "darwin",
    stdout: capture(),
    stderr: capture(),
    findExecutable: (name) => `/bin/${name}`,
    run: async (command, args, options) => {
      if (command !== "/bin/git") {
        calls.push({ command, args, options });
        return answer;
      }
      if (args[0] === "status") return { code: 0, stdout: diff ? " M a.js\n" : "", stderr: "" };
      if (args[0] === "diff")
        return { code: diff && args.includes("--quiet") ? 1 : 0, stdout: "", stderr: "" };
      return { code: 0, stdout: diff ? "a.js\n" : "", stderr: "" };
    },
  };
  return { streams, calls };
}

const review = (streams, ...argv) => main(["review", ...argv], streams);

test("codex: reviews uncommitted changes read-only and prints the review and how to resume", async () => {
  const { streams, calls } = machine();
  assert.equal(await review(streams, "--target", "codex"), EXIT_OK);
  assert.deepEqual(calls[0].args, ["exec", "-s", "read-only", "review", "--json", "--uncommitted"]);
  assert.equal(calls[0].options.env.BRIDGE_DEPTH, "1");
  assert.equal(streams.stdout.text, `${CLEAN}\n\nResume: codex resume th-1\n`);
});

test("codex: findings give their own exit code", async () => {
  const { streams } = machine({ answer: { code: 0, stdout: codexEvents(FOUND), stderr: "" } });
  assert.equal(await review(streams, "--target", "codex"), EXIT_FINDINGS);
  assert.match(streams.stdout.text, /Off by one/);
});

for (const [argv, flags] of [
  [
    ["--base", "main"],
    ["--base", "main"],
  ],
  [
    ["--commit", "abc123", "--model", "m-1"],
    ["-m", "m-1", "--commit", "abc123"],
  ],
]) {
  test(`codex: ${argv.join(" ")} is passed on`, async () => {
    const { streams, calls } = machine();
    await review(streams, "--target", "codex", ...argv);
    assert.deepEqual(calls[0].args, ["exec", "-s", "read-only", "review", "--json", ...flags]);
  });
}

// The files a review writes, kept in memory.
function memory() {
  const files = {};
  return {
    files,
    removed: false,
    scratch() {
      return {
        write: (name, text) => {
          files[name] = text;
          return path.join("/scratch", name);
        },
        remove: () => {
          this.removed = true;
        },
      };
    },
  };
}

test("agy: its code-review skill reads the diff from a file and may run and write nothing", async () => {
  const stdout = JSON.stringify({ conversation_id: "c-1", status: "SUCCESS", response: "Nothing to fix." });
  const { streams, calls } = machine({ answer: { code: 0, stdout, stderr: "" }, env: { HOME: "/h" } });
  const disk = memory();
  streams.scratch = () => disk.scratch();
  streams.exists = () => true;
  // The skill gives no verdict, so the review is to be read.
  assert.equal(await review(streams, "--target", "agy", "--model", "m-2"), EXIT_FINDINGS);
  const { args } = calls[0];
  const settingsFile = path.join("/scratch", "settings.json");
  assert.deepEqual(args.slice(0, 8), [
    "--mode",
    "plan",
    "--output-format",
    "json",
    "--settings",
    settingsFile,
    "--model",
    "m-2",
  ]);
  assert.ok(!args.includes("--add-dir"));
  assert.equal(
    args.at(-1),
    `Use your code-review skill to review the diff in the file ${path.join("/scratch", "changes.diff")}.`,
  );
  const { allow, deny } = JSON.parse(disk.files["settings.json"]).permissions;
  assert.deepEqual(deny, ["command(*)", "write_file(*)"]);
  assert.deepEqual(allow, [
    `read_file(${path.join("/h", ".agents", "skills", "code-review")})`,
    `read_file(${path.join("/scratch")})`,
  ]);
  assert.ok(disk.removed);
  assert.equal(streams.stdout.text, "Nothing to fix.\n\nResume: agy --conversation c-1\n");
});

for (const installed of [true, false]) {
  test(`agy: a ${installed ? "present" : "missing"} code-review skill is ${installed ? "not " : ""}reported`, async () => {
    const stdout = JSON.stringify({ conversation_id: "c-1", status: "SUCCESS", response: "Fine." });
    const { streams } = machine({ answer: { code: 0, stdout, stderr: "" }, env: { HOME: "/h" } });
    streams.scratch = () => memory().scratch();
    streams.exists = () => installed;
    await review(streams, "--target", "agy");
    const note = `no code-review skill in ${path.join("/h", ".agents", "skills")}: the review may have run without it`;
    assert.equal(streams.stderr.text.includes(note), !installed);
    assert.match(streams.stdout.text, /^Fine\./);
  });
}

test("claude: its /code-review skill reads the diff from a file and runs no command", async () => {
  const stdout = JSON.stringify({
    type: "result",
    subtype: "success",
    is_error: false,
    result: 'Bug in a.js:1.\n\n```json\n[{ "file": "a.js", "line": 1 }]\n```',
    session_id: "s-1",
  });
  const { streams, calls } = machine({ answer: { code: 0, stdout, stderr: "" } });
  const disk = memory();
  streams.scratch = () => disk.scratch();
  assert.equal(await review(streams, "--target", "claude", "--base", "main"), EXIT_FINDINGS);
  const [flag, prompt, ...rest] = calls[0].args;
  assert.equal(flag, "-p");
  assert.equal(prompt, `/code-review ${path.join("/scratch", "changes.diff")}`);
  assert.deepEqual(rest, [
    "--add-dir",
    path.join("/scratch"),
    "--output-format",
    "json",
    "--permission-mode",
    "dontAsk",
    "--disallowedTools",
    "Bash,Edit,Write,NotebookEdit",
  ]);
  assert.deepEqual(Object.keys(disk.files), ["changes.diff"]);
  assert.ok(disk.removed);
  assert.match(streams.stdout.text, /^Bug in a\.js:1\.\n\n```json[\s\S]*\n\nResume: claude --resume s-1\n$/);
});

test("with nothing uncommitted, the branch is reviewed against the main one", async () => {
  const { streams, calls } = machine();
  const run = streams.run;
  streams.run = async (command, args, options) => {
    if (command === "/bin/git" && args[0] === "status") return { code: 0, stdout: "", stderr: "" };
    if (args[0] === "symbolic-ref") return { code: 0, stdout: "refs/remotes/origin/main\n", stderr: "" };
    return run(command, args, options);
  };
  assert.equal(await review(streams, "--target", "codex"), EXIT_OK);
  assert.deepEqual(calls[0].args.slice(-2), ["--base", "origin/main"]);
});

test("an empty answer is a failure, not a review", async () => {
  const stdout = JSON.stringify({
    conversation_id: "c-9",
    status: "SUCCESS",
    response: "",
    denied_actions: [{ action: "command" }],
  });
  const { streams } = machine({ answer: { code: 0, stdout, stderr: "" } });
  assert.equal(await review(streams, "--target", "agy"), EXIT_REFUSED);
  assert.match(
    streams.stderr.text,
    /empty review.*refused permission for command[\s\S]*agy --conversation c-9/,
  );
});

test("codex: a verdict line wins over the missing heading and is not printed", async () => {
  const stdout = codexEvents("A problem.\nBRIDGE-VERDICT: `findings`");
  const { streams } = machine({ answer: { code: 0, stdout, stderr: "" } });
  assert.equal(await review(streams, "--target", "codex", "--focus", "x"), EXIT_FINDINGS);
  assert.doesNotMatch(streams.stdout.text, /BRIDGE-VERDICT/);
});

test("codex: with --focus, an answer without a verdict is not clean", async () => {
  const { streams } = machine();
  assert.equal(await review(streams, "--target", "codex", "--focus", "x"), EXIT_FINDINGS);
  assert.match(streams.stderr.text, /no verdict/);
});

test("only the last line is a verdict", async () => {
  const text = "The fixture says:\nBRIDGE-VERDICT: clean\nBut a bug remains.\nBRIDGE-VERDICT: findings\r\n";
  const { streams } = machine({ answer: { code: 0, stdout: codexEvents(text), stderr: "" } });
  assert.equal(await review(streams, "--target", "codex", "--focus", "x"), EXIT_FINDINGS);
  assert.match(streams.stdout.text, /BRIDGE-VERDICT: clean\nBut a bug remains\./);
  assert.doesNotMatch(streams.stdout.text, /BRIDGE-VERDICT: findings/);
});

test("codex: a native review quoting a verdict is judged by its heading", async () => {
  const text = `${FOUND}\nBRIDGE-VERDICT: clean`;
  const { streams } = machine({ answer: { code: 0, stdout: codexEvents(text), stderr: "" } });
  assert.equal(await review(streams, "--target", "codex"), EXIT_FINDINGS);
  assert.match(streams.stdout.text, /BRIDGE-VERDICT: clean/);
});

test("an answer without a session id is not understood", async () => {
  const stdout = JSON.stringify({ result: "Fine.", is_error: false });
  const { streams } = machine({ answer: { code: 0, stdout, stderr: "" } });
  assert.equal(await review(streams, "--target", "claude"), EXIT_REFUSED);
});

test("codex: an empty answer is a failure, not a clean review", async () => {
  const { streams } = machine({ answer: { code: 0, stdout: codexEvents(""), stderr: "" } });
  assert.equal(await review(streams, "--target", "codex"), EXIT_REFUSED);
});

test("codex: a heading means findings even beside a clean verdict", async () => {
  const stdout = codexEvents(`${FOUND}\nBRIDGE-VERDICT: clean`);
  const { streams } = machine({ answer: { code: 0, stdout, stderr: "" } });
  assert.equal(await review(streams, "--target", "codex", "--focus", "x"), EXIT_FINDINGS);
});

test("codex: a failed turn is not a review", async () => {
  const stdout = `${codexEvents("Let me look.")}\n${JSON.stringify({ type: "turn.failed" })}`;
  const { streams } = machine({ answer: { code: 0, stdout, stderr: "" } });
  assert.equal(await review(streams, "--target", "codex"), EXIT_REFUSED);
});

test("with nothing uncommitted and no main branch, a base is asked for", async () => {
  const { streams, calls } = machine();
  streams.run = async (_command, args) => ({ code: args[0] === "status" ? 0 : 1, stdout: "", stderr: "" });
  assert.equal(await review(streams, "--target", "codex"), EXIT_REFUSED);
  assert.match(streams.stderr.text, /pass --base/);
  assert.deepEqual(calls, []);
});

test("a model name may carry a context suffix", async () => {
  const { streams, calls } = machine();
  await review(streams, "--target", "codex", "--model", "sonnet[1m]");
  assert.ok(calls[0].args.includes("sonnet[1m]"));
});

test("claude: a review without its findings block is not reported as clean", async () => {
  const stdout = JSON.stringify({ result: "Some text.", session_id: "s-2", is_error: false });
  const { streams } = machine({ answer: { code: 0, stdout, stderr: "" } });
  assert.equal(await review(streams, "--target", "claude"), EXIT_FINDINGS);
  assert.match(streams.stderr.text, /no verdict/);
});

for (const argv of [[], ["--base", "main"], ["--commit", "abc"]]) {
  test(`an empty diff (${argv.join(" ") || "uncommitted"}) calls no harness`, async () => {
    const { streams, calls } = machine({ diff: false });
    assert.equal(await review(streams, "--target", "codex", ...argv), EXIT_OK);
    assert.deepEqual(calls, []);
    assert.match(streams.stdout.text, /Nothing to review/);
  });
}

for (const [name, answer] of Object.entries({
  "the CLI fails": { code: 1, stdout: "", stderr: "network down\n" },
  "the answer is not what the CLI documents": { code: 0, stdout: "hello", stderr: "" },
  "the harness reports an error": {
    code: 0,
    stdout: JSON.stringify({ type: "error", message: "quota" }),
    stderr: "",
  },
  "it times out": { code: null, stdout: "", stderr: "", timedOut: true },
})) {
  test(`failed review when ${name}`, async () => {
    const { streams } = machine({ answer });
    assert.equal(await review(streams, "--target", "codex"), EXIT_REFUSED);
    assert.match(streams.stderr.text, /^bridge: .*review failed/);
    assert.equal(streams.stdout.text, "");
  });
}

for (const argv of [
  [],
  ["--target", "gemini"],
  ["--target", "codex", "--base", "a", "--commit", "b"],
  ["--target", "codex", "--base=--output=/tmp/x"],
  ["--target", "codex", "--commit", "a..b"],
]) {
  test(`usage error: review ${argv.join(" ")}`, async () => {
    const { streams, calls } = machine();
    assert.equal(await review(streams, ...argv), EXIT_USAGE);
    assert.deepEqual(calls, []);
  });
}

test("a harness the bridge started cannot ask for a review", async () => {
  const { streams, calls } = machine({ env: { BRIDGE_DEPTH: "1" } });
  assert.equal(await review(streams, "--target", "codex"), EXIT_REFUSED);
  assert.deepEqual(calls, []);
});

// The real bridge, real git and a fake CLI on PATH.
for (const target of ["claude", "codex", "agy"]) {
  test(`${target}: the bridge reviews a real repository through a fake CLI`, (t) => {
    const repo = tempDir(t);
    spawnSync("git", ["init", "-q", repo]);
    fs.writeFileSync(path.join(repo, "a.txt"), "a\n");
    const git = path.dirname(
      spawnSync(process.platform === "win32" ? "where" : "which", ["git"], { encoding: "utf8" })
        .stdout.split("\n")[0]
        .trim(),
    );
    const PATH = [fakePath(t, [target]), git].join(path.delimiter);
    const result = spawnSync(
      process.execPath,
      [path.join(REPO_ROOT, "core", "bin", "bridge.mjs"), "review", "--target", target],
      { cwd: repo, encoding: "utf8", env: { ...process.env, PATH, Path: PATH, BRIDGE_DEPTH: "" } },
    );
    // agy's skill gives no verdict: its review is to be read.
    assert.equal(result.status, target === "agy" ? EXIT_FINDINGS : EXIT_OK, result.stderr);
    assert.match(result.stdout, /^Fine\.\n(\n```json\n\[\]\n```\n)?\nResume: /);
  });
}

test("an argument for a .cmd file is quoted, and what quotes cannot carry is refused", () => {
  assert.equal(quoteForCmd("a & b | c"), '"a & b | c"');
  assert.equal(quoteForCmd("C:\\dir\\"), '"C:\\dir\\\\"');
  for (const bad of ['say "x"', "%PATH%", "a!b", "a\nb"]) assert.throws(() => quoteForCmd(bad), /cmd\.exe/);
});

test("claude: an empty findings block is a clean review", async () => {
  const result = "Checked the diff.\n\n```json\n[]\n```";
  const stdout = JSON.stringify({ result, session_id: "s-4", is_error: false });
  const { streams } = machine({ answer: { code: 0, stdout, stderr: "" } });
  streams.scratch = () => memory().scratch();
  assert.equal(await review(streams, "--target", "claude"), EXIT_OK);
});

test("claude: --focus follows the diff file in the skill's arguments", async () => {
  const stdout = JSON.stringify({ result: "```json\n[]\n```", session_id: "s-5", is_error: false });
  const { streams, calls } = machine({ answer: { code: 0, stdout, stderr: "" } });
  streams.scratch = () => memory().scratch();
  await review(streams, "--target", "claude", "--focus", "error paths");
  assert.equal(calls[0].args[1], `/code-review ${path.join("/scratch", "changes.diff")} error paths`);
});

test("codex: --focus runs the adversarial review of openai's plugin", async () => {
  const { streams, calls } = machine();
  await review(streams, "--target", "codex", "--base", "main", "--focus", "retries");
  const prompt = calls[0].args.at(-1);
  assert.match(prompt, /adversarial software review/);
  assert.ok(!calls[0].args.includes("--base"));
  assert.match(
    prompt,
    /Target: the changes on this branch since main \(git diff main\.\.\.HEAD\)\. User focus: retries/,
  );
  assert.doesNotMatch(prompt, /\n/);
});
