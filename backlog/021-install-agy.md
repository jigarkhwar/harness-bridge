# 021 Setup installs agy too, and CI has one install job per OS

Status: done (2026-12-11) · Depends on: 020

020 said agy has no install command, after looking only at `agy --help` and its changelog. It has:
the README of google-antigravity/antigravity-cli (read 2026-12-11) gives
`curl -fsSL https://antigravity.google/cli/install.sh | bash` (macOS, Linux) and
`irm https://antigravity.google/cli/install.ps1 | iex` (Windows).

Done when:
- [x] `bridge setup --target agy --install` offers and runs those installers, like the other two.
- [x] Signed out, agy is reported as signed in no, with the sign-in step (it prints no JSON then).
- [x] CI has one install job per OS, with a step for each of the three harnesses, green.

The installer ends by running `agy install`, which edits the shell profiles: in the Linux check
it added a `PATH` line to `~/.bashrc` and `~/.profile`. On Windows the binary goes to
`%LOCALAPPDATA%\agy\bin`.

Live on 2026-12-11, Linux (Debian bookworm, arm64, in Docker, as a user without root):
`setup --target agy --install` put agy 1.5.29 into `~/.local/bin`. No model turn. Not run: macOS
by hand.

CI on PR #22 installed agy 1.5.29 on Ubuntu, macOS and Windows.
