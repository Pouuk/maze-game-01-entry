# Lumen Labyrinth

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/Pouuk/maze-game-01-entry/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/Pouuk/maze-game-01-entry/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

A lantern-lit maze game, built for the [make.fun "Make the best maze game" bounty](https://make.fun/bounty/best-maze-game-20261212-1200). Five mazes, one lantern, and a dark that charges for every wrong turn.

![Cover — the title screen over the first maze](screenshots/1-start.png)

## How to play

Walk the maze with **WASD** or the **arrow keys**, or **click a lit tile** to walk there. Find the green **EXIT** before the lantern burns down.

- **Five levels, each harder for a reason** — the maze grows (11×11 → 27×27), the clock tightens, and more traps and locked doors appear.
- **Tools that change the route** — **bombs** (B) blast a wall open, **keys** open locked doors, **lantern oil** (L) widens your light for 20 seconds, and a **compass** (C) points at the exit for 12 seconds.
- **A wrong turn costs you** — step on a spike trap and you lose a heart and 5 seconds; wander into a dead end and the dark takes 3 seconds. A violet wisp marks the corridor before a dead end, so you can feel it coming.
- **Embers buy time** — gold embers give +50 points and +3 seconds. Clear a level for a time bonus (+10 per second left) and a heart bonus (+100 per heart).
- **The map fills as you go** — the minimap on the right records every corridor you have seen. Pause with **P** or **Esc**, mute with **M**.

## Run it locally

No build step, no network — just static files:

```sh
node serve.ts        # serves game/ at http://localhost:8080
```

Open http://localhost:8080 in a desktop browser. `?seed=N` fixes the maze; `?shot=start|play|tools|end&seed=7` stages the four screenshots in `screenshots/`.

To build the hand-in bundle:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json`. Running it twice produces byte-identical output.

## Structure

- `game/src/maze.js` — maze generation (recursive backtracker + loops) and placement; traps are placed only where the exit and every key stay reachable without touching one.
- `game/src/world.js` — the run: levels, clock, hearts, score, traps, tools, dead-end cost.
- `game/src/player.js` — movement, sliding, light radius.
- `game/src/tools.js` — the four tools and the inventory.
- `game/src/render.js` — canvas drawing: fog of war, minimap, HUD, screens.
- `game/src/input.js` — keyboard + mouse.
- `game/src/audio.js` — WebAudio synth (no sound files): ambient pad and effects.
- `game/src/shots.js` — the four deterministic screenshot scenes.
- `game/src/config.js` — levels, costs, palette.
- `vendor/makefun-game.ts` — the make.fun hand-in library, unchanged from the starter kit.
