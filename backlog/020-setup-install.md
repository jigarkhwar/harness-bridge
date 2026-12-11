# 020 Setup installs a missing CLI, with the user's yes

Status: done (2026-12-11) · Depends on: 001

openai's `/codex:setup` asks once whether to install Codex when it is missing, and installs it on a
yes. Our setup only printed the install command. Setup now offers the same, for the CLIs that have
an install command the bridge can run.

Done when:
- `bridge setup --target <name> --install` runs the target's install command when the CLI is not
  installed, then checks again and prints the result, with the end of the installer's output.
  It says done only when the CLI is then found: `curl … | sh` exits 0 even when curl fails.
- It runs only the vendor's own installer, for macOS, Linux and Windows:

  | | macOS, Linux (`sh -c`) | Windows (`powershell -Command`) |
  |---|---|---|
  | Claude Code | `curl -fsSL https://claude.ai/install.sh \| bash` | `irm https://claude.ai/install.ps1 \| iex` |
  | Codex | `curl -fsSL https://chatgpt.com/codex/install.sh \| sh` | `irm https://chatgpt.com/codex/install.ps1 \| iex` |

  agy has none the bridge can run (none found in `agy --help` or its changelog), so it is never offered.
- On Windows setup finds a CLI through `PATHEXT` and starts npm's `.cmd` shims through `cmd.exe`;
  `--link` and `--unlink` are refused there, since the command they write is a sh script.
- The report says when the bridge can run the install (`installCommand`); it does not when the CLI
  is there or hidden by a sandbox, when a tool the command needs is not on PATH, or inside Codex's
  sandbox, which keeps the network off.
- `--install` needs `--target` and does not go with `--link` or `--unlink`.
- The setup skill asks the user once, and installs only on a yes, like openai's.
- Tests cover the offer on each platform, the run with `sh` and with PowerShell, a failed install,
  each case where nothing is offered, and finding a CLI on Windows.

Sources, read on 2026-12-11: code.claude.com/docs/en/setup (Claude Code), the README of
openai/codex (Codex).

Live on 2026-12-11, each in an empty home folder, with no model turn:
- macOS (Apple Silicon): setup offered both installs; `--install` put Claude Code 2.1.345 and
  Codex 0.177.0 into `~/.local/bin` (28 s and 15 s), and said done, signed in no.
- Linux (Debian bookworm, arm64, in Docker, as a user without root): the same, and agy was not
  offered.
- macOS with `~/.local/bin` not on PATH: Claude Code's installer exited 0 and warned about PATH;
  setup said "exit 0, but `claude` is still not found on PATH". Its next step then still said to
  install Claude Code, so it now says to add the installer's folder to PATH.

- Windows, in CI (windows-latest): Claude Code 2.1.345 in `%USERPROFILE%\.local\bin` and Codex
  0.177.1 in `%LOCALAPPDATA%\Programs\OpenAI\Codex\bin`. The first run failed: Windows
  PowerShell started from PowerShell 7 inherits its `PSModulePath` and could not load
  `Get-FileHash`; the installer now runs without that variable. CI repeats all six installs on
  every push.

Not run: a failed download.

agy's review (2026-12-11, gemini-4-neon) found a shim the Windows `--link` test had written into
the repository before the refusal existed, an exit code taken for a finished install, and the
platform not reaching the lookups; all fixed, and the tests now fail on any file effect.

A second review by agy (2026-12-11), after CI: setup now exits 1 when an install leaves no CLI,
counts a CLI a sandbox hides after it as not found, offers no installer on an OS other than
macOS, Linux and Windows, no longer blames PATH alone when the installer exits 0 with nothing on
PATH (a failed download does that too), and answers a refused `--link` on Windows in JSON when
asked.

Not part of it: asking Codex for escalation when its sandbox hides a sign-in (the maintainer chose
not to, 2026-12-11).
