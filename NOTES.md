# Thornwood Garden — build notes (v3)

Entry for the make.fun "Make the best maze game" bounty
(`best-maze-game-20261212-1200`, $100). Built fresh in the v3 session,
13 Dec 2026, on top of v2.1 (commit `5a6d331`). Bos ordered "Gas v3" after
v2 'Frostvale Maze' ranked 4,530/10,918 in Round 2. Target: submit before
the Round 3 cutoff, 13 Dec 2026 13:00 WIB (final 19:00 WIB).

## Identity

**Thornwood Garden** — a living hedge maze. Cream stone paths, deep-green
hedges with leaf dots, a golden garden-gate exit, pink blossom shards,
thorn traps, mushroom-ring portals, locked wooden doors with gold keys.
Deliberately not lantern/ember (v1), not ice-crystal (v2), not ink, brass
or canal. One palette everywhere: title, play, pause, level-clear,
game-over, HUD, minimap.

## What is new vs v2

- **Stone wardens (the new mechanic).** A stone golem patrols a long
  corridor back and forth, one tile every 700 ms. Touching one costs
  1 heart and 5 seconds and sends the gardener back to the entrance, with
  2 seconds of invulnerability after. The player walks a tile in 170 ms,
  about four times faster than a warden, so a corridor is crossed by
  waiting for the patrol to turn away and then running it. Wardens are
  drawn on the board and as grey dots on the minimap.
- **Traps guard the branches, never the main route.** In a perfect maze
  the main route is the only way through, so a thorn on it is unavoidable
  damage, not a wrong turn. Thorns now sit on side branches only; the
  route itself is thorn-free. A portal shortcut may still cross a thorn —
  that is the player's choice, and a pickaxe blasts a way around it.
- **A real pathfinder.** `findPath` now carries the true key-and-door
  model (cell, keys held, doors opened, keys collected), so it finds
  routes that pick up a key first and then open a door — exactly like the
  winnability proof. It also puts the mushroom ring itself in the path
  before its twin: the old version jumped straight to the twin, so
  click-to-walk walked toward the twin instead of onto the ring and never
  teleported. Click-to-walk now falls back to the plain route when no
  thorn-free route exists (a trap is a cost, not a wall).
- **Keys can no longer hide behind a door.** Key spots are picked from
  cells reachable without crossing a door; the old version measured
  reachability through door cells, which could lock a key behind the
  very door it opened.

## Structure (one file, one job)

- `game/src/config.js` — view size, level table, costs, palette.
- `game/src/random.js` — seeded RNG (mulberry32).
- `game/src/maze.js` — carving, BFS distances/paths, winnability proof,
  warden patrols, level generation.
- `game/src/player.js` — the gardener: position, hearts, pouch, walk.
- `game/src/tools.js` — pickaxe, prism, compass.
- `game/src/world.js` — game state, clock, warden catches, tile effects,
  click-to-walk planning.
- `game/src/render.js` — board, hedges, HUD, minimap, side panel, overlays.
- `game/src/input.js` — keyboard, click-to-walk, tool chips.
- `game/src/audio.js` — WebAudio synth effects, no files.
- `game/src/shots.js` — the four staged screenshots (seed 7, fog off).
- `game/src/main.js` — bootstrap, letterboxed 16:10 canvas, DPR-aware,
  game loop, mode machine.
- `game/index.html` — the page. `main.ts` — the hand-in (copies `game/` +
  `screenshots/` to `MAKEFUN_OUTPUT_DIR`, writes `dossier.json`).
- `vendor/makefun-game.ts`, `serve.ts` — kit files, copied from the kit.

## Game

Five levels, 11×11 → 27×27, 150s → 300s, 2 → 10 thorns, 0 → 4 locked
doors, 1 → 3 mushroom-ring pairs, 1 → 3 wardens. Tools at level start:
pickaxes 1 + floor(level/2), 1 prism, 1 compass. Light radius 5 (prism 7
for 20s), compass points at the gate for 12s. Costs: thorn −1 heart −5s,
dead end −3s on first visit, blossom +50 +3s, warden −1 heart −5s.
Clear bonus: +10 per second left, +100 per heart. Fog of war in play,
off in shots.

Controls: WASD/arrows to walk, click a lit tile to walk there, B pickaxe,
L prism, C compass, P pause, M mute, Enter to start/continue.

## Verification (this session)

- Headless autopilot (fresh test in `/tmp`, not part of the entry):
  **39/40 levels won** across 8 seeds × 5 levels. The one loss (seed 5,
  level 1) is the autopilot timing out where a warden patrol runs the
  whole exit corridor — a human waits for the far side and runs it; the
  greedy autopilot dithers. Warden hits across the wins: 1. Traps hit: 1.
- Tool checks: pickaxe blasts a hedge, prism widens light to radius 7,
  compass points, empty pouch refuses. All pass.
- `node --check` passes on `main.ts` and every `game/src/*.js`.
- `MAKEFUN_OUTPUT_DIR=out node main.ts` run twice: byte-identical
  output. Dossier 781,372 bytes (limit 1.5 MiB). 17 files in the output.
- No network references in the game source (static files only, no
  fetch/XHR/WebSocket, no eval, no cookies/service worker).
- Screenshots: 4 × 1280×800 PNG, each ≤256 KiB, rendered from the v3
  code (seed 7). Responsive proof at 1024×640 (`responsive-1024x640.png`,
  outside `screenshots/`): letterbox scaling holds, HUD and minimap
  readable. 320px thumbnails checked: title, maze and golden gate read.

## Bugs found by the test and fixed

1. Keys placed behind doors (generator deadlock) — reachability now
   measured with door cells blocked.
2. `findPath` blind to key-first routes — rewritten as a state search.
3. Path skipped the mushroom ring and jumped to its twin — the ring is
   now in the path before the twin (this also fixed click-to-walk).
4. Click-to-walk gave up when the only route crossed a thorn — now falls
   back to the plain route.
5. Thorns on the main route killed the player in the first seconds —
   thorns now avoid the main route.

## To do

- Bos reviews the four screenshots, then the submit step (separate:
  transcript bundle of this session + signer re-pin).
- Round 3 cutoff 13 Dec 2026 13:00 WIB, final 19:00 WIB, results 28 Dec.
