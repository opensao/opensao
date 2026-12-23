import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const run = (...args) => spawnSync(process.execPath, [path.join(root, "bin/opensao.js"), ...args], { encoding: "utf8" });
const temp = () => fs.mkdtempSync(path.join(os.tmpdir(), "opensao-"));
const version = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")).version;

test("versions agree across npm and PyPI metadata", () => {
  assert.equal(run("--version").stdout.trim(), version);
  assert.ok(fs.readFileSync(path.join(root, "pyproject.toml"), "utf8").includes(`version = "${version}"`));
  assert.ok(fs.readFileSync(path.join(root, "src/opensao/__init__.py"), "utf8").includes(`__version__ = "${version}"`));
});

test("init creates a layout that passes check", () => {
  const dir = path.join(temp(), "demo");
  assert.equal(run("init", dir, "--engine", "godot").status, 0);
  const config = JSON.parse(fs.readFileSync(path.join(dir, "opensao.json"), "utf8"));
  assert.deepEqual([config.name, config.engine], ["demo", "godot"]);
  assert.equal(run("check", dir).status, 0);
});

test("init never overwrites an existing file", () => {
  const dir = temp();
  fs.writeFileSync(path.join(dir, "AGENTS.md"), "mine");
  assert.match(run("init", dir).stdout, /kept {5}AGENTS\.md/);
  assert.equal(fs.readFileSync(path.join(dir, "AGENTS.md"), "utf8"), "mine");
});

test("check reports a missing project and a broken skill", () => {
  assert.equal(run("check", temp()).status, 1);
  const dir = temp();
  run("init", dir);
  fs.writeFileSync(path.join(dir, "skills/verify-build/SKILL.md"), "---\nname: other\n---\n");
  const result = run("check", dir);
  assert.equal(result.status, 1);
  assert.match(result.stdout, /name must match[\s\S]*description is required/);
});

test("doctor --json lists every tool", () => {
  const report = JSON.parse(run("doctor", "--json").stdout);
  assert.equal(report.tools.length, JSON.parse(fs.readFileSync(path.join(root, "assets/tools.json"), "utf8")).length);
});

test("doctor accepts a path from the environment", () => {
  const env = { ...process.env, OPENSAO_BLENDER: root };
  const result = spawnSync(process.execPath, [path.join(root, "bin/opensao.js"), "doctor", "--json"], { encoding: "utf8", env });
  assert.equal(JSON.parse(result.stdout).tools.find((t) => t.id === "blender").path, root);
});

test("bad usage exits with 2", () => {
  for (const args of [["nope"], ["init", "--engine"], ["init", "--engine", "x"], ["check", "a", "b"], ["doctor", "--x"]]) assert.equal(run(...args).status, 2);
});
