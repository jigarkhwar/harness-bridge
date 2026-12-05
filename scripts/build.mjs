#!/usr/bin/env node
// Builds one plugin per target harness (plugins/<name>/) and the marketplace that
// lists them, from core/ and templates/. `--check` fails when the committed output
// differs from a fresh build.
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

import { HARNESSES } from "../core/src/harness/index.mjs";

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const GENERATED = ["plugins", ".claude-plugin/marketplace.json"];

/** Every generated file, as a map from repository-relative path to content. */
export function renderTree(root = REPO_ROOT) {
  const version = fs.readFileSync(path.join(root, "VERSION"), "utf8").trim();
  const core = listFiles(path.join(root, "core"));
  const skills = fs.readdirSync(path.join(root, "templates", "skills")).sort();
  const files = new Map();

  for (const harness of Object.values(HARNESSES)) {
    const dir = `plugins/${harness.name}`;
    const manifest = {
      name: harness.name,
      version,
      description: describe(harness),
    };
    // Claude Code reads .claude-plugin/plugin.json; Codex and agy read plugin.json.
    files.set(`${dir}/.claude-plugin/plugin.json`, json(manifest));
    files.set(`${dir}/plugin.json`, json({ ...manifest, displayName: harness.title }));
    for (const skill of skills) {
      const template = fs.readFileSync(path.join(root, "templates", "skills", skill, "SKILL.md"), "utf8");
      files.set(`${dir}/skills/${skill}/SKILL.md`, fill(template, harness, `${skill}/SKILL.md`));
    }
    for (const file of core) {
      files.set(`${dir}/core/${file}`, fs.readFileSync(path.join(root, "core", file), "utf8"));
    }
  }

  files.set(
    ".claude-plugin/marketplace.json",
    json({
      name: "harness-bridge",
      owner: { name: "harness-bridge" },
      metadata: { description: "Call Claude Code, Codex and Antigravity from one another.", version },
      plugins: Object.values(HARNESSES).map((harness) => ({
        name: harness.name,
        description: describe(harness),
        version,
        source: `./plugins/${harness.name}`,
      })),
    }),
  );
  return files;
}

/** Writes the generated files, removing generated files that are no longer built. */
export function writeTree(files, root = REPO_ROOT) {
  fs.rmSync(path.join(root, "plugins"), { recursive: true, force: true });
  for (const [file, content] of files) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), content);
  }
}

/** Generated paths that differ between a fresh build and the files on disk. */
export function diffTree(files, root = REPO_ROOT) {
  const onDisk = new Set(
    GENERATED.flatMap((entry) => {
      const full = path.join(root, entry);
      if (!fs.existsSync(full)) return [];
      if (fs.statSync(full).isFile()) return [entry];
      return listFiles(full).map((file) => `${entry}/${file}`);
    }),
  );
  const differing = [];
  for (const [file, content] of files) {
    if (!onDisk.has(file) || fs.readFileSync(path.join(root, file), "utf8") !== content) {
      differing.push(file);
    }
    onDisk.delete(file);
  }
  return [...differing, ...onDisk].sort();
}

function describe(harness) {
  return `Call ${harness.title} from another agent harness.`;
}

function fill(template, harness, where) {
  const vars = { name: harness.name, title: harness.title };
  const text = template.replaceAll(/\{\{(\w+)\}\}/g, (match, key) => vars[key] ?? match);
  const unknown = text.match(/\{\{\w+\}\}/);
  if (unknown) throw new Error(`templates/skills/${where}: unknown placeholder ${unknown[0]}`);
  return text;
}

function json(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

// Walks the tree by hand: recursive readdirSync and Dirent.parentPath are newer than
// the Node.js 20.0 this project supports.
function listFiles(dir, prefix = "") {
  return fs
    .readdirSync(path.join(dir, prefix), { withFileTypes: true })
    .flatMap((entry) => {
      const relative = prefix === "" ? entry.name : `${prefix}/${entry.name}`;
      if (entry.isDirectory()) return listFiles(dir, relative);
      return entry.isFile() ? [relative] : [];
    })
    .sort();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const files = renderTree();
  if (process.argv.includes("--check")) {
    const differing = diffTree(files);
    if (differing.length > 0) {
      process.stderr.write(
        `Generated files are out of date; run node scripts/build.mjs:\n${differing.map((file) => `  ${file}`).join("\n")}\n`,
      );
      process.exitCode = 1;
    }
  } else {
    writeTree(files);
    process.stdout.write(`Built ${files.size} files.\n`);
  }
}
