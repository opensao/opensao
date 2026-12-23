#!/usr/bin/env node
// The Python CLI in src/opensao/cli.py mirrors this file. tests/parity.py compares the two.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const ASSETS = path.join(ROOT, "assets");
const VERSION = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8")).version;
const ENGINES = ["undecided", "unity", "unreal", "godot", "web", "other"];
const HELP = `OpenSAO ${VERSION} - agent-neutral harness for building games

Usage:
  opensao doctor [--json]              Find game engines, asset tools and coding agents
  opensao init [dir] [--engine NAME]   Add an agent-ready project layout (never overwrites)
  opensao check [dir]                  Validate opensao.json and every SKILL.md
  opensao --version

Engines: ${ENGINES.join(", ")}`;

class UsageError extends Error {}

function onPath(command) {
  const exts = process.platform === "win32" ? (process.env.PATHEXT || ".EXE;.CMD;.BAT").split(";") : [""];
  for (const dir of (process.env.PATH || "").split(path.delimiter)) {
    if (!dir) continue;
    for (const ext of exts) {
      const file = path.join(dir, command + ext);
      try {
        fs.accessSync(file, fs.constants.X_OK);
        if (fs.statSync(file).isFile()) return file;
      } catch {}
    }
  }
  return null;
}

// OPENSAO_BLENDER=/custom/blender points doctor at a tool in a non-standard folder.
function fromEnv(id) {
  const file = process.env[`OPENSAO_${id.toUpperCase().replaceAll("-", "_")}`];
  return file && fs.existsSync(file) ? file : null;
}

// Supports a single "*" at the end of the last path segment.
function inFolders(patterns = []) {
  for (const pattern of patterns) {
    const full = pattern.replace(/^~/, os.homedir());
    const parent = path.dirname(full);
    const prefix = path.basename(full).slice(0, -1);
    try {
      const hits = fs.readdirSync(parent).filter((n) => n.startsWith(prefix) && !n.startsWith(".")).sort();
      if (hits.length) return path.join(parent, hits[hits.length - 1]);
    } catch {}
  }
  return null;
}

function doctor(args) {
  const { flags } = parse(args, { "--json": false }, 0);
  const tools = JSON.parse(fs.readFileSync(path.join(ASSETS, "tools.json"), "utf8"));
  const found = tools.map((t) => ({
    id: t.id, name: t.name, group: t.group,
    path: fromEnv(t.id) || t.commands.map(onPath).find(Boolean) || inFolders(t.folders?.[process.platform]),
  }));
  if (flags["--json"]) {
    console.log(JSON.stringify({ version: VERSION, tools: found }, null, 2));
    return 0;
  }
  for (const t of found) console.log(`${t.path ? "[ok]" : "[--]"} ${t.group.padEnd(7)}${t.name.padEnd(15)}${t.path || "not on PATH or in the default folder"}`);
  const has = (g) => found.some((t) => t.group === g && t.path);
  console.log(`\nReady to start: ${has("engine") && has("agent") ? "yes" : "no, you need at least one engine and one coding agent"}`);
  return 0;
}

function* walk(dir, base = dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) yield* walk(full, base);
    else yield path.relative(base, full).split(path.sep).join("/");
  }
}

function init(args) {
  const { flags, rest } = parse(args, { "--engine": "undecided" }, 1);
  if (!ENGINES.includes(flags["--engine"])) throw new UsageError(`unknown engine "${flags["--engine"]}"`);
  const target = path.resolve(rest[0] || ".");
  const template = path.join(ASSETS, "template");
  for (const rel of walk(template)) {
    const dest = path.join(target, rel);
    if (fs.existsSync(dest)) { console.log(`kept     ${rel}`); continue; }
    let text = fs.readFileSync(path.join(template, rel), "utf8");
    if (rel === "opensao.json") {
      const config = JSON.parse(text);
      config.name = path.basename(target) || config.name;
      config.engine = flags["--engine"];
      text = JSON.stringify(config, null, 2) + "\n";
    }
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, text, { flag: "wx" });
    console.log(`created  ${rel}`);
  }
  console.log("\nNext: fill in docs/game-brief.md, then point your coding agent at AGENTS.md.");
  return 0;
}

function check(args) {
  const { rest } = parse(args, {}, 1);
  const root = path.resolve(rest[0] || ".");
  const problems = [];
  let config = null;
  try { config = JSON.parse(fs.readFileSync(path.join(root, "opensao.json"), "utf8")); }
  catch { problems.push("opensao.json is missing or is not valid JSON"); }
  let count = 0;
  if (config && (typeof config !== "object" || Array.isArray(config))) problems.push("opensao.json must be an object");
  else if (config) {
    if (config.schema !== 1) problems.push("opensao.json: schema must be 1");
    if (typeof config.name !== "string" || !config.name) problems.push("opensao.json: name is required");
    if (!ENGINES.includes(config.engine)) problems.push(`opensao.json: engine must be one of ${ENGINES.join(", ")}`);
    if (typeof config.brief !== "string" || !fs.existsSync(path.join(root, config.brief))) problems.push("opensao.json: brief must point to a file");
    const skills = typeof config.skills === "string" ? path.join(root, config.skills) : null;
    if (!skills || !fs.existsSync(skills)) problems.push("opensao.json: skills must point to a folder");
    else for (const name of fs.readdirSync(skills).sort()) {
      if (!fs.statSync(path.join(skills, name)).isDirectory()) continue;
      count += 1;
      const file = path.join(skills, name, "SKILL.md");
      if (!fs.existsSync(file)) { problems.push(`skill ${name}: SKILL.md is missing`); continue; }
      const head = /^---\r?\n([\s\S]*?)\r?\n---/.exec(fs.readFileSync(file, "utf8"))?.[1] || "";
      const field = (k) => new RegExp(`^${k}:[ \\t]*(\\S.*)$`, "m").exec(head)?.[1].trim();
      if (field("name") !== name) problems.push(`skill ${name}: name must match the folder`);
      if (!field("description")) problems.push(`skill ${name}: description is required`);
    }
  }
  for (const p of problems) console.log(`[fail] ${p}`);
  console.log(problems.length ? `${problems.length} problem(s) found` : `OK: opensao.json and ${count} skill(s) are valid`);
  return problems.length ? 1 : 0;
}

function parse(args, defaults, maxRest) {
  const flags = { ...defaults };
  const rest = [];
  for (let i = 0; i < args.length; i += 1) {
    const a = args[i];
    if (!a.startsWith("-")) rest.push(a);
    else if (!(a in defaults)) throw new UsageError(`unknown option "${a}"`);
    else if (typeof defaults[a] === "boolean") flags[a] = true;
    else if (args[i + 1] === undefined) throw new UsageError(`${a} needs a value`);
    else flags[a] = args[++i];
  }
  if (rest.length > maxRest) throw new UsageError(`unexpected argument "${rest[maxRest]}"`);
  return { flags, rest };
}

function main([command, ...args]) {
  if (command === undefined || command === "--help" || command === "-h") { console.log(HELP); return 0; }
  if (command === "--version" || command === "-v") { console.log(VERSION); return 0; }
  const run = { doctor, init, check }[command];
  if (!run) throw new UsageError(`unknown command "${command}"`);
  return run(args);
}

try { process.exitCode = main(process.argv.slice(2)); }
catch (e) {
  console.error(`opensao: ${e.message}`);
  if (e instanceof UsageError) console.error("Run `opensao --help` for usage.");
  process.exitCode = 2;
}
