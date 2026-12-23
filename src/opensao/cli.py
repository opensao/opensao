"""Command line entry point. bin/opensao.js mirrors this file; tests/parity.py compares the two."""

from __future__ import annotations

import json
import os
import re
import shutil
import sys
from pathlib import Path

from . import __version__

_PACKAGED = Path(__file__).parent / "assets"
ASSETS = _PACKAGED if _PACKAGED.is_dir() else Path(__file__).parents[2] / "assets"
ENGINES = ["undecided", "unity", "unreal", "godot", "web", "other"]
PLATFORM = "linux" if sys.platform.startswith("linux") else sys.platform
HELP = f"""OpenSAO {__version__} - agent-neutral harness for building games

Usage:
  opensao doctor [--json]              Find game engines, asset tools and coding agents
  opensao init [dir] [--engine NAME]   Add an agent-ready project layout (never overwrites)
  opensao check [dir]                  Validate opensao.json and every SKILL.md
  opensao --version

Engines: {", ".join(ENGINES)}"""


class UsageError(Exception):
    pass


def _from_env(tool_id):
    """OPENSAO_BLENDER=/custom/blender points doctor at a tool in a non-standard folder."""
    file = os.environ.get(f"OPENSAO_{tool_id.upper().replace('-', '_')}")
    return file if file and Path(file).exists() else None


def _in_folders(patterns):
    """Supports a single "*" at the end of the last path segment."""
    for pattern in patterns:
        full = Path(pattern).expanduser()
        prefix = full.name[:-1]
        try:
            hits = sorted(p.name for p in full.parent.iterdir() if p.name.startswith(prefix) and not p.name.startswith("."))
        except OSError:
            continue
        if hits:
            return str(full.parent / hits[-1])
    return None


def doctor(args):
    flags, _ = _parse(args, {"--json": False}, 0)
    found = []
    for tool in json.loads((ASSETS / "tools.json").read_text(encoding="utf-8")):
        path = _from_env(tool["id"]) or next(filter(None, map(shutil.which, tool["commands"])), None)
        path = path or _in_folders(tool.get("folders", {}).get(PLATFORM, []))
        found.append({"id": tool["id"], "name": tool["name"], "group": tool["group"], "path": path})
    if flags["--json"]:
        print(json.dumps({"version": __version__, "tools": found}, indent=2))
        return 0
    for t in found:
        mark = "[ok]" if t["path"] else "[--]"
        print(f"{mark} {t['group']:<7}{t['name']:<15}{t['path'] or 'not on PATH or in the default folder'}")
    groups = {t["group"] for t in found if t["path"]}
    ready = {"engine", "agent"} <= groups
    print(f"\nReady to start: {'yes' if ready else 'no, you need at least one engine and one coding agent'}")
    return 0


def init(args):
    flags, rest = _parse(args, {"--engine": "undecided"}, 1)
    if flags["--engine"] not in ENGINES:
        raise UsageError(f'unknown engine "{flags["--engine"]}"')
    target = Path(rest[0] if rest else ".").resolve()
    template = ASSETS / "template"
    for source in sorted((p for p in template.rglob("*") if p.is_file()), key=lambda p: p.relative_to(template).parts):
        rel = source.relative_to(template).as_posix()
        dest = target / rel
        if dest.exists():
            print(f"kept     {rel}")
            continue
        text = source.read_text(encoding="utf-8")
        if rel == "opensao.json":
            config = json.loads(text)
            config["name"] = target.name or config["name"]
            config["engine"] = flags["--engine"]
            text = json.dumps(config, indent=2, ensure_ascii=False) + "\n"
        dest.parent.mkdir(parents=True, exist_ok=True)
        with open(dest, "x", encoding="utf-8", newline="\n") as handle:
            handle.write(text)
        print(f"created  {rel}")
    print("\nNext: fill in docs/game-brief.md, then point your coding agent at AGENTS.md.")
    return 0


def check(args):
    _, rest = _parse(args, {}, 1)
    root = Path(rest[0] if rest else ".").resolve()
    problems, count, config = [], 0, None
    try:
        config = json.loads((root / "opensao.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        problems.append("opensao.json is missing or is not valid JSON")
    if config is not None and not isinstance(config, dict):
        problems.append("opensao.json must be an object")
    elif config is not None:
        if config.get("schema") != 1:
            problems.append("opensao.json: schema must be 1")
        if not isinstance(config.get("name"), str) or not config["name"]:
            problems.append("opensao.json: name is required")
        if config.get("engine") not in ENGINES:
            problems.append(f"opensao.json: engine must be one of {', '.join(ENGINES)}")
        if not isinstance(config.get("brief"), str) or not (root / config["brief"]).exists():
            problems.append("opensao.json: brief must point to a file")
        skills = root / config["skills"] if isinstance(config.get("skills"), str) else None
        if skills is None or not skills.exists():
            problems.append("opensao.json: skills must point to a folder")
        else:
            for folder in sorted((p for p in skills.iterdir() if p.is_dir()), key=lambda p: p.name):
                count += 1
                file = folder / "SKILL.md"
                if not file.exists():
                    problems.append(f"skill {folder.name}: SKILL.md is missing")
                    continue
                match = re.match(r"---\r?\n(.*?)\r?\n---", file.read_text(encoding="utf-8"), re.S)
                fields = dict(re.findall(r"^(\w+):[ \t]*(\S.*)$", match.group(1), re.M)) if match else {}
                if fields.get("name", "").strip() != folder.name:
                    problems.append(f"skill {folder.name}: name must match the folder")
                if not fields.get("description"):
                    problems.append(f"skill {folder.name}: description is required")
    for problem in problems:
        print(f"[fail] {problem}")
    print(f"{len(problems)} problem(s) found" if problems else f"OK: opensao.json and {count} skill(s) are valid")
    return 1 if problems else 0


def _parse(args, defaults, max_rest):
    flags, rest, queue = dict(defaults), [], list(args)
    while queue:
        arg = queue.pop(0)
        if not arg.startswith("-"):
            rest.append(arg)
        elif arg not in defaults:
            raise UsageError(f'unknown option "{arg}"')
        elif isinstance(defaults[arg], bool):
            flags[arg] = True
        elif not queue:
            raise UsageError(f"{arg} needs a value")
        else:
            flags[arg] = queue.pop(0)
    if len(rest) > max_rest:
        raise UsageError(f'unexpected argument "{rest[max_rest]}"')
    return flags, rest


def main(argv=None):
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8")
    args = list(sys.argv[1:] if argv is None else argv)
    if not args or args[0] in ("--help", "-h"):
        print(HELP)
        return 0
    if args[0] in ("--version", "-v"):
        print(__version__)
        return 0
    try:
        run = {"doctor": doctor, "init": init, "check": check}.get(args[0])
        if run is None:
            raise UsageError(f'unknown command "{args[0]}"')
        return run(args[1:])
    except UsageError as error:
        print(f"opensao: {error}\nRun `opensao --help` for usage.", file=sys.stderr)
    except OSError as error:
        print(f"opensao: {error}", file=sys.stderr)
    return 2
