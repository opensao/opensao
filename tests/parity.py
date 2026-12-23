"""Run the Node and Python CLIs on the same inputs and fail on any difference."""

import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).parents[1]
ENV = {**os.environ, "PYTHONPATH": str(ROOT / "src"), "OPENSAO_GIT_LFS": __file__, "OPENSAO_GODOT": "/missing"}
NODE = ["node", str(ROOT / "bin" / "opensao.js")]
PYTHON = [sys.executable, "-m", "opensao"]


def run(cli, args, cwd):
    result = subprocess.run(cli + args, cwd=cwd, env=ENV, capture_output=True, encoding="utf-8")
    return result.returncode, result.stdout, result.stderr


def tree(folder):
    return {p.relative_to(folder).as_posix(): p.read_bytes() for p in folder.rglob("*") if p.is_file()}


def main():
    failures = 0
    with tempfile.TemporaryDirectory() as temp:
        dirs = [Path(temp, side, "游戏 demo") for side in ("node", "python")]
        for folder in dirs:
            folder.mkdir(parents=True)
        broken = "---\nname: x\n---\n"
        cases = [["--version"], ["--help"], ["nope"], ["check"], ["init", "--engine", "web"], ["init"], ["check"], ["init", "--bad"], "break", ["check"]]
        for case in cases:
            if case == "break":
                for folder in dirs:
                    (folder / "skills" / "verify-build" / "SKILL.md").write_text(broken, encoding="utf-8")
                    (folder / "skills" / "empty").mkdir()
                continue
            same = run(NODE, case, dirs[0]) == run(PYTHON, case, dirs[1]) and tree(dirs[0]) == tree(dirs[1])
            failures += not same
            print("same" if same else "DIFF", " ".join(case))
        found = [{t["id"]: t["path"] == __file__ or bool(t["path"]) for t in json.loads(run(cli, ["doctor", "--json"], temp)[1])["tools"]} for cli in (NODE, PYTHON)]
        failures += found[0] != found[1] or not found[0]["git-lfs"]
        print("same" if found[0] == found[1] else "DIFF", "doctor --json")
    print(f"RESULT: {failures} difference(s)")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
