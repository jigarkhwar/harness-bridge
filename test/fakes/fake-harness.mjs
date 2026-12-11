// A stand-in for the claude, codex and agy CLIs. It answers only the commands the
// bridge may run without spending quota, logs every call to FAKE_LOG, and fails
// loudly on anything else. FAKE_LOGGED_OUT lists the harnesses that act signed out.
// FAKE_ENV_LOG records what of its environment the bridge passed on.
import fs from "node:fs";
import process from "node:process";

const [name, ...args] = process.argv.slice(2);
const call = args.join(" ");
if (process.env.FAKE_LOG) fs.appendFileSync(process.env.FAKE_LOG, `${name} ${call}\n`);
if (process.env.FAKE_ENV_LOG) {
  const seen = ["BRIDGE_DEPTH", "CLAUDECODE", "CODEX_THREAD_ID"].map(
    (key) => `${key}=${process.env[key] ?? "-"}`,
  );
  // Reading stdin returns at once only when the bridge gave it nothing to wait on.
  const stdin = fs.readSync(0, Buffer.alloc(1)) === 0 ? "closed" : "open";
  fs.appendFileSync(process.env.FAKE_ENV_LOG, `${name} ${seen.join(" ")} stdin=${stdin}\n`);
}
const loggedIn = !(process.env.FAKE_LOGGED_OUT ?? "").split(",").includes(name);

const answers = {
  claude: {
    "--version": () => ok("2.1.280 (Claude Code)\n"),
    "auth status --json": () => answer(loggedIn ? 0 : 1, `${JSON.stringify({ loggedIn })}\n`),
  },
  codex: {
    "--version": () => ok("codex-cli 0.167.2\n"),
    "login status": () => (loggedIn ? ok("Logged in using ChatGPT\n") : answer(1, "", "Not logged in\n")),
  },
  agy: {
    "--version": () => ok("1.5.24\n"),
    "usage --json": () =>
      answer(loggedIn ? 0 : 1, `${JSON.stringify({ status: loggedIn ? "SUCCESS" : "ERROR" })}\n`),
  },
};

// A review: the command is recognized by what marks it, since the prompt varies.
const reviews = {
  claude: () =>
    call.startsWith("-p The diff to review") &&
    ok(`${JSON.stringify({ is_error: false, result: "Fine.\nBRIDGE-VERDICT: clean", session_id: "s-1" })}\n`),
  codex: () =>
    call.startsWith("exec -s read-only review --json") &&
    ok(
      `${JSON.stringify({ type: "thread.started", thread_id: "th-1" })}\n${JSON.stringify({ type: "item.completed", item: { type: "agent_message", text: "Fine." } })}\n`,
    ),
  agy: () =>
    call.startsWith("--mode plan --output-format json") &&
    ok(
      `${JSON.stringify({ status: "SUCCESS", response: "Fine.\nBRIDGE-VERDICT: clean", conversation_id: "c-1" })}\n`,
    ),
};

const handler =
  answers[name]?.[call] ?? (reviews[name] === undefined || reviews[name]() === false ? undefined : () => {});
if (handler === undefined) {
  answer(99, "", `fake ${name}: unexpected call: ${call}\n`);
} else {
  handler();
}

function ok(stdout) {
  answer(0, stdout);
}

function answer(code, stdout, stderr = "") {
  process.stdout.write(stdout);
  process.stderr.write(stderr);
  process.exitCode = code;
}
