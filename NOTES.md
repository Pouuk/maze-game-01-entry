# Lumen Labyrinth — build notes

Entry for the make.fun bounty **"Make the best maze game"** (`best-maze-game-20261212-1200`, $100, 50 places, 1st $20). Built 12 Dec 2026 by the Muse builder session; Bos reviews screenshots + this summary before any submit. **Do NOT submit without Bos's YES.**

## The game

A lantern-lit maze in plain static files (`game/`, no build step, no network). Five levels: 11×11/150s, 15×15/180s, 19×19/210s, 23×23/240s, 27×27/300s, with traps 2→10 and locked doors 0→4. Fog of war (lantern radius 5, oil widens to 7 for 20s), minimap that fills as you explore, timer + score + hearts in the HUD.

Tools: **bomb** (blast an adjacent wall), **key** (opens a locked door), **lantern oil** (wider light), **compass** (arrow points at the exit for 12s). A wrong turn costs: spike trap −1 heart −5s, first visit to a dead end −3s (violet wisp warns you first). Embers +50/+3s. Level-clear bonus: time left ×10 + hearts ×100, +1 heart into the next level.

Controls: WASD/arrows to walk, click a lit tile to walk there, click an adjacent wall with a bomb to blast it, B bomb / L oil / C compass, P/Esc pause, M mute. WebAudio synth only — no sound files, no storage, no cookies, no service worker, no `eval`/`new Function`.

## Features vs the judge's criteria (in their order)

1. **Complete maze game, visible in screenshots** — title over the full first maze (fog lifted for the cover), mid-run with EXIT in sight, level-2 tools scene, level-clear screen. Exit is a pulsing green portal; the minimap shows the explored maze.
2. **Fun & depth** — levels grow for a stated reason (bigger, darker, more traps/doors); tools change the route (bomb cuts a new corridor, key opens the only way through, oil/compass change what you can see); wrong turns cost hearts and seconds.
3. **Feel & polish** — 0.13s eased slide per step, bump/step/trap/door/blast sounds, floaters for every pickup and penalty, dead-end wisp warning, satisfying level-clear breakdown.
4. **Look & originality** — dark slate + amber/gold lantern palette throughout, walls with top highlight, explored corridors dim, lit corridors bright; consistent in board, minimap and HUD.
5. **Structure** — 11 source files, one clear job each (see README.md), clear names.

## Local verification (12 Dec 2026, ~12:17 WIB)

- `node --check` passes on all 11 game sources.
- **Full-run logic test** (`/tmp/test-maze.mjs`, headless autopilot through the real world code): **all 8 seeds (1, 2, 3, 5, 7, 11, 42, 99) WON all 5 levels**; bomb test and door test pass. The test caught three real bugs, all fixed in the game: (a) traps could block the only route to the exit — maze.js now only places a trap if the exit and every key stay reachable with all traps avoided; (b) click-to-walk and pathfinding treated a locked door as blocked even while holding a key — now a held key opens the path; (c) score double-count on the level-clear screen — level score is banked once.
- **Screenshots** taken locally with headless Chromium against `node serve.ts` (localhost:8080), `?shot=…&seed=7`, 1280×800 PNG, each ≤256 KiB: `1-start.png` (135 KB), `2-play.png` (117 KB), `3-tools.png` (96 KB), `4-end.png` (93 KB). All four are real renders of this game's own code.
- **Hand-in build**: `MAKEFUN_OUTPUT_DIR=out node main.ts` ran twice, exit 0 both times, **byte-identical output** (`diff -r` clean). Dossier `makefun/dossier/v1`, 654,925 bytes (cap 1.5 MiB), 12 game files / 62,550 bytes (cap 993 files / 48 MiB), 4 screenshots, no network references (only relative `./src/main.js`), no `eval`/`new Function`.
- **GitHub**: public repo `Pouuk/maze-game-01-entry` (created 12 Dec 2026, after the competition opened 12:00 UTC), commit history starts with the entry; `.makefun/owner.json` names the linked burner SOL wallet `4dP7boKVTCfewr19YZn3Yx9aBcymZsVXRnUdvNQbhnMR`; README carries the three live make.fun badges; repo About set to the bounty page with topic `makefun`.

## What's still missing / to do at submit time

- **Bos's review + YES** (screenshots + this summary) — nothing submitted yet.
- Submit via the kit CLI with the stored @pouu124 API key: `node cli/makefun.mjs submit --competition best-maze-game-20261212-1200 --repo-url https://github.com/Pouuk/maze-game-01-entry --commit <sha> --title "Lumen Labyrinth" --bundle transcripts.tar.gz` — the transcripts bundle comes from this building session (parent's step, not this build).
- Round 1 closes **13 Dec 2026 01:00 WIB**; final close 13 Dec 19:00 WIB.
- Known minor notes: the play screenshot's unexplored top corner stays dark by design (fog of war); the minimap carries the map there. `main.ts`'s dossier-refusal block mirrors the starter kit's (kit boilerplate, not game code). The `out/` build directory is git-ignored; regenerate with `node main.ts`.
