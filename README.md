# Frostvale Maze

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/Pouuk/maze-game-01-entry/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/Pouuk/maze-game-01-entry/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

An ice-crystal maze game, built for the [make.fun "Make the best maze game" bounty](https://make.fun/bounty/best-maze-game-20261212-1200). Five frozen mazes, one gold portal out, and portals that jump you across the map.

![Cover — the title screen over the first maze](screenshots/1-start.png)

## How to play

Walk the maze with **WASD** or the **arrow keys**, or **click a lit tile** to walk there. Find the gold **EXIT** portal before the cold runs out.

- **Five levels, each harder for a reason** — the maze grows (11×11 → 27×27), the clock tightens, and more traps, locked doors and portals appear.
- **Portals change the route** — step on a cyan pad and you teleport to its twin across the maze. A shortcut one way, a wall the other.
- **Tools that change the route** — **pickaxe** (B) blasts a wall open, **crystal keys** open locked doors, **prism** (L) widens your light for 20 seconds, and a **compass** (C) points at the exit for 12 seconds.
- **A wrong turn costs you** — step on a spike trap and you lose a heart and 5 seconds; wander into a dead end and the cold takes 3 seconds. A violet wisp marks the corridor before a dead end, so you can feel it coming.
- **Shards buy time** — crystal shards give +50 points and +3 seconds. Clear a level for a time bonus (+10 per second left) and a heart bonus (+100 per heart).
- **The map fills as you go** — the minimap on the right records every corridor you have seen. Pause with **P** or **Esc**, mute with **M**.

## Run it locally

No build step, no network — just static files:

```sh
node serve.ts        # serves game/ at http://localhost:8080
```

Open http://localhost:8080 in a desktop browser. `?seed=N` fixes the maze; `?shot=start|play|tools|end&seed=7` stages the four screenshots in `screenshots/`.

## Structure

One file, one job, under `game/src/`:

| File | Job |
| --- | --- |
| `config.js` | Levels, timers, costs, palette |
| `random.js` | Seeded RNG |
| `maze.js` | Maze generation, doors, keys, traps, portals, shards, reachability |
| `player.js` | Position, hearts, tool pouch |
| `tools.js` | Pickaxe, prism, compass |
| `world.js` | Game state, stepping, traps, scoring, level flow |
| `render.js` | Canvas drawing: board, HUD, minimap, panels |
| `input.js` | Keyboard and click-to-walk |
| `audio.js` | Synthesized WebAudio sounds |
| `shots.js` | Staged screenshot states |
| `main.js` | Bootstrap and game loop |

`main.ts` builds the hand-in dossier (`MAKEFUN_OUTPUT_DIR=out node main.ts`); `serve.ts` serves `game/` locally for testing.
