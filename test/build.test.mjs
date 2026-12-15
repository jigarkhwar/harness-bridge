import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";

import { diffTree, renderTree, writeTree } from "../scripts/build.mjs";
import { REPO_ROOT, tempDir } from "./support.mjs";

const NAMES = ["claude", "codex", "agy"];
const files = renderTree();

test("each plugin carries both manifests with the same name and version", () => {
  const version = fs.readFileSync(path.join(REPO_ROOT, "VERSION"), "utf8").trim();
  for (const name of NAMES) {
    const claude = JSON.parse(files.get(`plugins/${name}/.claude-plugin/plugin.json`));
    const portable = JSON.parse(files.get(`plugins/${name}/plugin.json`));
    assert.equal(claude.name, name);
    assert.equal(portable.name, name);
    assert.equal(claude.version, version);
    assert.equal(portable.version, version);
  }
});

test("each plugin carries an identical copy of core", () => {
  const core = [...files.keys()].filter((file) => file.startsWith("plugins/claude/core/"));
  assert.ok(core.includes("plugins/claude/core/bin/bridge.mjs"));
  for (const file of core) {
    const relative = file.slice("plugins/claude/core/".length);
    const source = fs.readFileSync(path.join(REPO_ROOT, "core", relative), "utf8");
    for (const name of NAMES) assert.equal(files.get(`plugins/${name}/core/${relative}`), source);
  }
});

test("skills name their plugin's harness and keep no placeholder", () => {
  for (const name of NAMES) {
    const skill = files.get(`plugins/${name}/skills/setup/SKILL.md`);
    assert.match(skill, /^---\nname: setup\n/);
    assert.ok(skill.includes(`bridge setup --target ${name}`));
    assert.ok(skill.includes(`node "<plugin-root>/core/bin/bridge.mjs" setup --target ${name}`));
    assert.doesNotMatch(skill, /\{\{/);
  }
});

test("each plugin has a review skill that runs review on its harness", () => {
  for (const name of NAMES) {
    const skill = files.get(`plugins/${name}/skills/review/SKILL.md`);
    assert.ok(skill.includes(`bridge review --target ${name}`));
    assert.doesNotMatch(skill, /\{\{/);
  }
});

test("the marketplace lists the three plugins", () => {
  const marketplace = JSON.parse(files.get(".claude-plugin/marketplace.json"));
  assert.deepEqual(
    marketplace.plugins.map((plugin) => [plugin.name, plugin.source]),
    NAMES.map((name) => [name, `./plugins/${name}`]),
  );
});

test("diffTree sees stale, missing and extra generated files", (t) => {
  const root = tempDir(t);
  writeTree(files, root);
  assert.deepEqual(diffTree(files, root), []);

  fs.writeFileSync(path.join(root, "plugins/agy/plugin.json"), "{}\n");
  fs.rmSync(path.join(root, "plugins/codex/skills/setup/SKILL.md"));
  fs.writeFileSync(path.join(root, "plugins/claude/leftover.txt"), "old\n");
  assert.deepEqual(diffTree(files, root), [
    "plugins/agy/plugin.json",
    "plugins/claude/leftover.txt",
    "plugins/codex/skills/setup/SKILL.md",
  ]);
});

test("the committed plugins match a fresh build", () => {
  assert.deepEqual(diffTree(files), []);
});
