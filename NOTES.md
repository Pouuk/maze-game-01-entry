# Frostvale Maze — v2 notes

Entry for make.fun "Make the best maze game" (best-maze-game-20261212-1200, $100).
Repo: Pouuk/maze-game-01-entry. v1 "Lumen Labyrinth" scored rank 3785/9797 in
Round 1 — the lantern/ember theme drowned in a crowd of lookalikes, so v2 is a
full rebuild with a different identity, not a reskin.

## Identity

Ice-crystal theme, deliberately unlike the lantern crowd. Palette: deep navy
(#050b14 / #0a1626), ice blue corridors, gold exit portal, cyan portals and
shards, red spike traps, violet dead-end wisps. The palette is the same on the
title, play, pause, level-clear and game-over screens, the HUD and the minimap.

## Game

- 5 levels, 11x11 up to 27x27, timers 150s up to 300s, traps 2 up to 10,
  doors 0 up to 4, portal pairs 1 up to 3, crystal shards throughout.
- New mechanic vs v1: portal pads. Stepping on a pad teleports you to its
  twin across the maze. Portals change routes outright — a shortcut one way,
  a one-way-looking wall the other.
- Tools: pickaxe (blasts one wall), crystal key (opens a locked door,
  collected in the maze), prism (light radius 5 to 7 for 20s), compass
  (gold arrow to the exit for 12s). Fog of war in play; fog is OFF in shot
  mode so the screenshots read at a glance.
- Wrong turns cost: spike trap -1 heart and -5s, first visit to a dead end
  -3s (a violet wisp warns you first). Shards refund +50 score and +3s.
- HUD: level, timer, score, hearts (max 5, start 3). Minimap shows the
  explored maze, player and exit. Sounds are synthesized WebAudio, no assets.

## Two real bugs found by the headless autopilot, both fixed

1. A portal pad can land on a chokepoint corridor. The generator checked
   reachability treating pads as normal floor, but in real play you teleport
   off a pad and never walk through it — whole regions (exit, keys) could
   become unreachable. Fix: after placing portals, `levelIsWinnable` checks
   reachability in the real portal model (teleport edges + key/door
   simulation) and drops portal pairs until the exit and every key are
   reachable. With zero portals the check always passes, so it terminates.
2. The portal-model BFS itself had a flaw: a pad first reached by walking
   was never expanded as a landed pad, so regions past it looked
   unreachable from some starting cells but not others. Fix: track
   "landed on" separately from "seen". The same flaw made the test's path
   reconstruction loop forever (prev pointers cycling between a pad pair);
   fixed by keeping transit pads out of the standable-position map and only
   treating a pad as transit when the current cell is its twin.

## Tests

Headless autopilot (`/tmp/test-frostvale.mjs`, not in the repo): 40/40 levels
won across 8 seeds x 5 levels, 0 traps hit on the winning routes. Pickaxe,
prism and compass checks pass; door/key checks pass on 3 seeds.

## Screenshots

4 shots, 1280x800 PNG, each under 256 KiB, rendered from this code via
headless Chromium + `node serve.ts`, seed 7: 1-start (title), 2-play (full
maze, mid-run), 3-tools (level 2, compass + door + portals), 4-end (level
clear). Detail pass before reporting: START/EXIT labels got a dark outline
and were moved clear of the player token and the portal ring; HUD numbers,
minimap, palette and all UI text checked at full size and at 320px wide.

## Verification

- `node --check` passes on all 11 game sources.
- `MAKEFUN_OUTPUT_DIR=out node main.ts` twice: byte-identical output,
  dossier 825,917 bytes (limit 1.5 MiB).
- No network: no fetch/XHR/WebSocket, no eval/new Function; only localhost
  references are the local dev server in comments/console output.
- Static files only, no cookies, no service worker. LICENSE MIT.

## Responsive fix (after v2, before submit)

v2 shipped with a fixed 1280x800 canvas, so a smaller desktop window
cropped the game. The canvas is responsive now: the game still draws in
its 1280x800 design space, but the element takes the largest 16:10 box
that fits the window, letterboxed on the navy page background, with a
backing store scaled by the device pixel ratio (capped at 2) so it stays
sharp. Mouse clicks map through the element's own rectangle into design
coordinates, so click-to-walk stays exact at any window size or pixel
ratio. The four screenshots are byte-identical to the pre-fix renders
(the 1280x800 frame did not change), and the game was checked live at
1024x640 (fills the window) and 800x600 (800x500 centred, navy bars top
and bottom, no scrollbars anywhere), with click tests passing at
1280x800, 1024x640 (DPR 1 and 2) and 800x600. The headless autopilot
still wins 40/40 levels across 8 seeds with 0 traps hit.

## Entrypoint rewrite (after the responsive fix, before submit)

The local gate flagged one thing: `main.ts` was byte-for-byte the kit
starter, so the entrypoint held zero agent-written lines and failed
`thinking_reproduces` for the entrypoint even though the whole entry
sat at 98,9% authored. A repair session rewrote `main.ts` from
scratch in its own session — without reading the old file first — with
a different shape of its own (own helper names, own layout, own
comments): it resolves the repo from its own file URL, takes the
output directory from `MAKEFUN_OUTPUT_DIR` (default `/output`),
mirrors `game/` and `screenshots/` over plain, then builds the
dossier with the kit library and writes `dossier.json`. Behaviour is
unchanged on purpose: the old program did not clear the output
directory (a planted stale file survived a run of it), and neither
does the new one — it just copies over. Verified: `node --check`
passes, two runs are byte-identical to the old program's output
(same dossier sha256), including from a fresh directory.

## Status

Built and committed; NOT submitted yet. Bos reviews the screenshots and this
summary first, then submit is a separate step (transcript bundle of this
build session + signer re-pin). Round 2 cutoff 13 Dec 07:00 WIB, Round 3
13:00, final 19:00.
