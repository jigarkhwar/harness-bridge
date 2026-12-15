# Architecture

harness-bridge lets one agent harness call another: Claude Code, Codex and Antigravity (`agy`) ask
each other for a code review and hand a session over to each other.

Written 2026-12-05. Sections marked **unverified** rest on `--help` output, vendor documentation or
files on disk, not on a live run.

## Calling contract

The command's namespace names the harness being called, as in openai's `codex` plugin:

| You are in | You type | Seen live (2026-12-11) |
|---|---|---|
| Claude Code | `/codex:review`, `/agy:review`, `/agy:transfer` | `/agy:setup` |
| Codex | `$claude:review`, `$agy:review`, `$claude:transfer` | `$claude:setup`, also in `codex exec` |
| agy | `/claude:review`, `/codex:transfer` | `/claude:setup`, also in `agy -p` |

Every plugin has the same commands: `setup`, `review`, `transfer`, `jobs`. `setup` and `review`
exist; the rest are in the [backlog](../backlog/README.md).

In a harness, install the plugins of the *other* harnesses. Installing a harness's own plugin is
allowed: `/claude:review` inside Claude Code reviews with a fresh Claude Code session.

In Claude Code our `codex` plugin replaces openai's `codex@openai-codex`. Remove openai's only once
ours covers what you use (backlog 016).

## One repository, three plugins, one core

```text
harness-bridge/
  core/                     # the bridge: written once
    bin/bridge.mjs          # entry point
    src/cli.mjs             # the interface: argument parsing, exit codes
    src/commands/*.mjs      # one module per command
    src/harness/*.mjs       # one adapter per harness
    src/host.mjs            # which harness we run in
    src/proc.mjs            # PATH lookup, child processes
  templates/skills/<command>/SKILL.md   # one template per command, {{name}} and {{title}}
  scripts/build.mjs         # templates + core -> plugins/, marketplace.json
  plugins/<harness>/        # generated and committed: what the harnesses install
  .claude-plugin/marketplace.json       # generated: lists the three plugins
```

A harness installs a plugin by copying the plugin's folder; files outside it are not there at run
time. So each plugin carries its own copy of `core/`. `scripts/build.mjs` makes the copies, and
`node scripts/build.mjs --check` (and a test) fails when `plugins/` differs from a fresh build.
Never edit `plugins/` by hand.

Each plugin has two manifests with the same name and version: `.claude-plugin/plugin.json` for
Claude Code and `plugin.json` at its root for Codex and agy. The version lives in `VERSION`.

## The bridge module

Skills are thin: each one runs a single `bridge` command with the target harness filled in, and
shows its output as is. The one exception is setup: when the bridge can install a missing CLI, it
asks the user, and on a yes runs the same command again with `--install`. All behaviour is behind the bridge's interface:

```text
bridge setup     [--target claude|codex|agy [--install]] [--json]
bridge setup     --link | --unlink [--bin-dir <dir>] [--json]
bridge review    --target <h> [--base <ref> | --commit <sha>] [--focus "<text>"] [--model <id>]
bridge transfer  --target <h> [--session <id>] [--native] [--launch]                                    # planned
bridge jobs      [list | show <id> | cancel <id>]                                                       # planned
```

- Exit codes: 0 done, 1 failed (a refused `--link`, or an install that left no CLI), 64 usage
  error, and 2 when `review` found something. A review that does not say whether it did exits 2 too.
- The output of the called harness is passed on, without the verdict line the bridge asked for, followed by the command that resumes its
  session.
- The model is never chosen by the bridge: without `--model` the called harness uses its default.
- `main(argv, io)` takes every effect through `io` (`env`, `stdout`, `stderr`, `run`,
  `findExecutable`), so tests drive the interface with fakes.

## The harness seam

Each harness is one adapter in `core/src/harness/`. In 0.2.0 an adapter is declarative: binary,
install and sign-in hints, the version and status commands and their parsers, and the install
command, if the bridge can run one. `probe()` runs only the version and status commands, never a
model turn. `setup --install` runs the install command, and only for a CLI that is missing, when
the shell (`sh`, or `powershell` on Windows) and the tools the command needs are on PATH, and
outside Codex's sandbox. The setup skill asks the user first, as openai's `/codex:setup` does.
Each install command is the vendor's own installer for the platform: macOS and Linux run it with
`sh -c`, Windows with `powershell -NoProfile -ExecutionPolicy Bypass -Command`.

| | Claude Code | Codex | agy |
|---|---|---|---|
| install, macOS and Linux | `curl -fsSL https://claude.ai/install.sh \| bash` | `curl -fsSL https://chatgpt.com/codex/install.sh \| sh` | `curl -fsSL https://antigravity.google/cli/install.sh \| bash` |
| install, Windows | `irm https://claude.ai/install.ps1 \| iex` | `irm https://chatgpt.com/codex/install.ps1 \| iex` | `irm https://antigravity.google/cli/install.ps1 \| iex` |
| version | `claude --version` | `codex --version` | `agy --version` |
| signed in | `claude auth status --json` → `loggedIn` | `codex login status`, exit 0 | `agy usage --json` → `status: SUCCESS` |

`review`, on the uncommitted changes, `--base` or `--commit`; an empty diff starts no session
(each run live from a terminal on 2026-12-11, not yet from inside another harness):

| | Claude Code | Codex | agy |
|---|---|---|---|
| command | `claude -p "/code-review <diff file> [focus]"`, its own skill; `dontAsk` mode, commands and edits denied | `codex exec -s read-only review --json`, its native review; with `--focus`, the adversarial-review prompt of openai's codex plugin | `agy --mode plan -p "Use your code-review skill to review the diff in the file …"`; `--settings` denies every command and write for that session |
| findings | the JSON array of findings the skill ends with (seen live 2026-12-13) | the "Review comment" heading of Codex's text; with `--focus`, the verdict line the prompt asks for | none: the skill gives no verdict, so the review is to be read (exit 2) |

As in openai's codex plugin, the reviewer is the harness's own: Claude Code's `/code-review`,
Codex's native review, agy's installed code-review skill. The bridge adds no instructions, except
where that plugin does, for Codex with `--focus`. It also collects the changes: `git` runs
in the bridge, and Claude Code and agy only read the diff and the files it names. Neither has an
OS sandbox here, and a `git` command they may run can write any file with `--output`. Unlike that
plugin, which gives a large change as a summary and lets the reviewer run `git`, the file always
holds the whole diff. With nothing uncommitted and no target, the branch is reviewed against the
main one, as there. Codex keeps its native review in its read-only sandbox.

Planned operations, each a method of every adapter (unverified rows are marked):

| | Claude Code | Codex | agy |
|---|---|---|---|
| current session | `CLAUDE_CODE_SESSION_ID` (seen in the desktop app), else the newest transcript for the cwd | `CODEX_THREAD_ID` in the command's environment (seen live) | `ANTIGRAVITY_CONVERSATION_ID` in the command's environment (seen live) |
| read transcript | `~/.claude/projects/<cwd>/<id>.jsonl` | `codex app-server` thread API, not rollout files | `~/.gemini/antigravity-cli/brain/<id>/.system_generated/logs/transcript.jsonl` |
| start session | `claude -p --output-format json` → `session_id` (seen live) | `codex exec --json` → `thread.started.thread_id` (seen live) | `agy -p --output-format json` → `conversation_id` (seen live) |
| resume | `claude --resume <id>` | `codex resume <id>` | `agy --conversation <id>` |
| native import | — | from Claude Code: app-server `externalAgentConfig/import` | none for sessions |

A fourth adapter, a fake, is planned for contract tests: the same suite runs against all of them.

## Transfer

```text
locate session -> read transcript -> brief -> brief file -> (--launch) start -> resume command
```

- By default nothing is started: the brief is written to the state directory, shown, and the
  command that opens the target harness with it is printed. A model that runs the skill on its own
  therefore does no harm (Codex seems to ignore `disable-model-invocation`).
- `--launch` starts the session in the target and returns its resume command. It costs one turn.
- `--native` uses Codex's own import for Claude Code -> Codex.
- The brief holds the goal, the decisions, the open questions, the last answer, and the branch and
  changed files taken from `git`. It drops tool output and reasoning, masks strings that look like
  keys or tokens, and is capped in size: it goes to another vendor.

## Jobs

As in openai's plugin: `--bg` starts a detached worker; records live outside the repository in
`${XDG_STATE_HOME:-~/.local/state}/harness-bridge/<workspace hash>/jobs/<id>.{json,log,out}`.

## Safety

- Child environment (`core/src/child.mjs`): every harness CLI the bridge starts gets the
  caller's environment without the variables that mark a process as inside Claude Code, Codex or
  agy, and with stdin closed. Claude Code's session variables go by prefix (`CLAUDE_CODE_*`), but
  not the settings that pick the account, provider and limits (`CLAUDE_CODE_OAUTH_TOKEN`,
  `CLAUDE_CODE_USE_BEDROCK`, `CLAUDE_CODE_MAX_OUTPUT_TOKENS`, …); Codex's and agy's go by name, as
  seen. The user's own settings (`CODEX_HOME`, `CLAUDE_CONFIG_DIR`, `ANTHROPIC_*`) pass through.
- Recursion: the child gets `BRIDGE_DEPTH` one higher. A command that starts a harness session is
  refused when `BRIDGE_DEPTH` is already set, so a reviewer that has the plugins cannot call the
  next harness; `setup` still runs there.
- A reviewer only reads: Codex's read-only sandbox, `dontAsk` mode in Claude Code, and no commands or writes for agy.
- Sandbox: the called CLI needs the network and its own sign-in. In Codex's `workspace-write`
  sandbox it has neither (seen live, see below); `setup` says so instead of "signed out". agy's
  terminal sandbox (`enableTerminalSandbox` in `~/.gemini/config/config.json`, on by default here)
  denies reading outside the workspace: `~/.local/share/claude`, where `~/.local/bin/claude`
  points, and `~/.codex`. `setup` reports a CLI it can see but not open, or a status command
  denied its files ("Operation not permitted"), as unknown with what to do, not as missing or
  signed out (backlog 018). Calling a harness from agy needs a command run outside that sandbox.
- Hooks are optional everywhere: agy has no `SessionEnd`, and Codex asks the user to trust plugin
  hooks.

## Finding the script

A skill runs `bridge …`. `bridge setup --link` puts that command into `~/.local/bin` (or
`--bin-dir`): a shell script, marked as harness-bridge's, that runs the copy of the bridge that
made it, and says so when a plugin update removed that copy. `--unlink` removes it; neither touches
a `bridge` that is not ours or cannot be read. Its file operations come through `io`, so tests run
it on an in-memory folder.

Without `bridge` on PATH, or for `--link`, a skill runs its plugin's own copy,
`node "<plugin-root>/core/bin/bridge.mjs"`. agy leaves `${CLAUDE_PLUGIN_ROOT}` in a skill as literal
text, so the skill tells the model how to get `<plugin-root>` from the skill's base directory,
which every harness shows it, with an example and no `..`. Worded as `<skill-dir>/../..`, Claude
Code (haiku) went one folder too far up twice; worded so, it got the path right (2026-12-11).

## Installing

| Harness | How |
|---|---|
| Claude Code | `claude plugin marketplace add <repo>` then `claude plugin install agy@harness-bridge` |
| Codex | `codex plugin marketplace add <repo>` then `codex plugin add claude@harness-bridge` |
| agy | `agy plugin install <repo>/plugins/claude` (one folder per plugin) |

agy cannot read `.claude-plugin/marketplace.json`: its marketplace format wants a source object
(`{"type": "archive", "url": …}`), not a relative path, so agy installs a plugin from its folder.

## What was checked on 2026-12-05

- `claude plugin validate` passes for the marketplace and the three plugins (warning: no author).
- `agy plugin validate` passes for a plugin; `agy plugin install` installs the `setup` skill.
- Codex adds the marketplace, installs `claude` and `agy`, and lists `claude:setup` and `agy:setup`
  to the model.
- `bridge setup` against the real CLIs finds all three installed and signed in.
- Not run: any skill inside a harness. See backlog 002.

## Live check of 2026-12-11

Backlog 002. Eleven model turns on the cheapest model of each vendor (Claude Code: haiku, about
$0.06; Codex: `gpt-6-luna`; agy: `gemini-4-hydrogen` at low effort). Plugins were installed in Codex
and agy for the check and removed after it; Claude Code loaded them with `--plugin-dir`.

| Question | Answer |
|---|---|
| How a plugin skill is called | Claude Code `/agy:setup`; Codex `$claude:setup` (also in `codex exec`); agy `/claude:setup` (also in `agy -p`) |
| Does the model find the script | Codex and agy: yes. Claude Code: the right folder was named to it, but it resolved `../..` one level too high both times; it only worked because the repository has `core/` at its root |
| Arguments | agy passed `--json` written after `/claude:setup` on to the command. In Codex `$claude:setup --json` passed `--json` on too (019) |
| Output shown as is | Codex and agy: yes. Claude Code (haiku) paraphrased it, once wrongly ("signed in as version 1.5.28") |
| Our `codex` beside openai's in Claude Code | With `--plugin-dir`, ours answered `/codex:setup`. Both installed from marketplaces (019): both load, but Claude Code lists one `codex:setup`, and openai's answered; ours cannot be reached by that name. openai's was installed first; the other order was not tried |
| Codex's `workspace-write` sandbox | The commands run, but `claude auth status` reports signed out and `agy usage` cannot reach its server, though both are signed in. Codex sets `CODEX_SANDBOX=seatbelt` and `CODEX_SANDBOX_NETWORK_DISABLED=1`. The maintainer's own Codex runs `danger-full-access`. Asked to, Codex reruns the command with escalated permissions: an approval request of kind `command` with the model's reason and the choices `accept`, `acceptWithExecpolicyAmendment` (always allow this exact command) and `cancel` (019, through `codex app-server`). Outside the sandbox `setup` said signed in yes. `codex exec` cannot escalate, and the model knows it and does not ask. The skill as written runs no second command, so it never asks on its own |
| `claude -p` inside Claude Code | Starts and works with `CLAUDECODE=1` set. It waits 3 s for stdin unless stdin is closed |
| `claude -p --model haiku` | Ran `claude-haiku-4-5`: the alias is not the newest Haiku unless pinned |
| Variables that mark a harness | Claude Code: `CLAUDECODE`, `CLAUDE_CODE_SESSION_ID`, `CLAUDE_PID`. Codex: `CODEX_THREAD_ID`, `CODEX_SESSION_ID`, `CODEX_TOOL_CALL_ID`, `CODEX_VERSION`. agy: `ANTIGRAVITY_CONVERSATION_ID`, `ANTIGRAVITY_AGENT`, `ANTIGRAVITY_PROJECT_ID`. A child inherits all of them: Codex run from Claude Code still has `CLAUDECODE=1` |
| agy's JSON answer | `{"conversation_id", "status", "response", "num_turns", "usage", …}` |
| agy's shell | `type claude` says "not found" though `~/.local/bin` is on PATH, and `codex login status` says signed out. Cause (backlog 018): agy's terminal sandbox, plugin skill or not. `ls ~/.local/share/claude/versions` and reading `~/.codex/config.toml` give "Operation not permitted"; `agy usage` fails the same way. The earlier run where `claude --version` worked is not explained |

What changed because of it:
- `detectHost` takes the nearest ancestor process named exactly `claude`, `codex` or `agy` (case
  matters: the Claude desktop app's process is `Claude`), since the
  variables are inherited; the variables decide only when one harness has left them. Claude Code's
  process is `…/claude.app/Contents/MacOS/claude` (seen); the process names of Codex and agy are
  not yet seen.
- `setup` reports Codex's sandbox (`codexSandbox` in its JSON), shows a failed sign-in check there
  as unknown, not signed out, and does not tell a sandboxed user to sign in.
- The child environment (backlog 004) must drop all three harnesses' variables, close stdin and pin
  models by full id, not by alias.
- Replacing openai's plugin (backlog 016) means removing or disabling `codex@openai-codex`: while
  both are installed, its commands shadow ours of the same name.

## Upstream and own parts

- From [openai/codex-plugin-cc](https://github.com/openai/codex-plugin-cc) 1.0.6: thin commands over
  one script, background jobs with a detached worker, native Claude Code -> Codex import, verbatim
  output, the `/codex:<command>` naming.
- From the [Codex plugin docs](https://developers.openai.com/codex/plugins/build): a root
  `plugin.json` and `skills/`.
- Own: one core for three plugins built by a script, the harness seam with an adapter per harness,
  transfer through a brief, `skills/` instead of `commands/`, the recursion guard.

## Windows

On Windows `bridge setup` finds a CLI by the extensions in `PATHEXT` (`claude.exe`, npm's
`codex.cmd`), with no execute bit, and starts a `.cmd` or `.bat` through `cmd.exe`, as Node
requires. `--link` and `--unlink` are refused there, since the command they write is a sh script:
skills run the plugin's own copy. Host detection reads `ps`, which Windows lacks, so the host is
unknown there. Installers run without `PSModulePath`: Windows PowerShell started from PowerShell 7
inherits it and cannot load its own modules.

CI (`.github/workflows/ci.yml`) runs the tests on Linux, macOS and Windows and installs Claude Code
and Codex on each through `bridge setup --install`. On Windows the tests stand in fake CLIs as
`.cmd` files and skip what is POSIX only (`--link`, execute bits, folder permissions).
