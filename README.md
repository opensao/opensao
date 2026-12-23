# OpenSAO

**Open Studio for Agent Ops.** An agent-neutral harness for building games with AI coding agents.

[简体中文](https://github.com/opensao/opensao/blob/main/README.zh-CN.md)

> **Status: 0.0.1, pre-alpha.** The three commands below work today. Everything under [Roadmap](#roadmap) is planned and not included yet.

Coding agents can write game code, but they often stop when it compiles. They skip the parts that make a game: running the scene, checking the asset in the engine, and looking at the result. OpenSAO gives any agent the same project layout, reusable skills, and a rule that work is done only after it has been run.

## Install

```bash
npm install -g opensao    # Node.js 18 or later
pip install opensao       # or Python 3.9 or later
```

Both packages provide the same `opensao` command and have no runtime dependencies. You need only one.

If the package you want is not published yet, run the latest source with Node.js and Git:

```bash
npx github:opensao/opensao doctor
```

## Use

```bash
opensao doctor                       # which engines, asset tools and agents are on this machine?
opensao init my-game --engine unity  # add the project layout; existing files are never overwritten
opensao check my-game                # validate opensao.json and every SKILL.md
```

If `doctor` misses a tool in a custom folder, set its path, for example `OPENSAO_BLENDER=/opt/blender/blender`.

`init` creates plain files that any agent can read:

| File | Purpose |
| --- | --- |
| `AGENTS.md` | Working rules for the coding agent |
| `opensao.json` | Engine, brief and skill locations |
| `docs/game-brief.md` | What the game is, plus an asset and license log |
| `skills/verify-build/SKILL.md` | How to prove that a change works in the running game |

The commands run locally. They make no network requests and collect no telemetry.

## Roadmap

- **Skills for game assets and scenes:** 2D and 3D asset generation, rigging, materials, level building
- **Verification runs:** headless Blender and engine checks that save logs and screenshots as evidence
- **Engine adapters:** Unity first, then Godot, Unreal and web
- **Skill status:** each skill states which engine version it was tested on, and whether it passed

Want one of these sooner? [Open an issue](https://github.com/opensao/opensao/issues) and describe your game and engine.

## License

[Apache-2.0](https://github.com/opensao/opensao/blob/main/LICENSE)

OpenSAO is an independent open-source project. It is not affiliated with or endorsed by any game, anime or film franchise, engine vendor or AI company. Product names belong to their owners.
