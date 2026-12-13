// Thornwood Garden — staged screenshot states for ?shot=.
// One file, one job: put the game in the exact pose each screenshot needs,
// deterministically, so the renders are the same every time.

import { createWorld } from './world.js';
import { bfsPath, cellKey, isFloorCell } from './maze.js';
import { LIGHT_RADIUS } from './config.js';

// Every cell the gardener would have seen walking a path prefix: the map
// fills as you go, so the minimap tells the same story as the board.
function markWalked(world, path) {
  const radius = LIGHT_RADIUS;
  for (const cell of path) {
    for (let y = cell.y - radius; y <= cell.y + radius; y++) {
      for (let x = cell.x - radius; x <= cell.x + radius; x++) {
        if (Math.hypot(x - cell.x, y - cell.y) <= radius && isFloorCell(world.level, x, y)) {
          world.seen.add(cellKey(x, y));
        }
      }
    }
  }
}

function placePlayer(world, cell) {
  const player = world.player;
  player.x = cell.x;
  player.y = cell.y;
  player.px = cell.x;
  player.py = cell.y;
  player.tx = cell.x;
  player.ty = cell.y;
  player.moving = false;
}

function stagePlay(world, levelIndex, seed) {
  const path = bfsPath(world.level, world.level.start, world.level.exit) || [];
  const at = Math.max(2, Math.floor(path.length * 0.4));
  const walked = path.slice(0, at);
  markWalked(world, walked);
  placePlayer(world, path[at] || world.level.start);
  let taken = 0;
  for (const shard of world.level.shards) {
    if (taken >= 5) break;
    const near = walked.some((c) => Math.abs(c.x - shard.x) + Math.abs(c.y - shard.y) <= 2);
    if (near) {
      shard.taken = true;
      taken += 1;
    }
  }
  world.score = taken * 50 + 100;
  world.timeLeft = world.level.timeLimit - 46;
  world.timeMs = 46000;
  return world;
}

function stageTools(world) {
  const path = bfsPath(world.level, world.level.start, world.level.exit) || [];
  const at = Math.max(2, Math.floor(path.length * 0.55));
  const walked = path.slice(0, at);
  markWalked(world, walked);
  // Stand beside a mushroom ring, with a locked door and a warden in view.
  const pad = world.level.portals[0];
  let spot = path[at] || world.level.start;
  if (pad) {
    const neighbours = [
      { x: pad.x + 1, y: pad.y },
      { x: pad.x - 1, y: pad.y },
      { x: pad.x, y: pad.y + 1 },
      { x: pad.x, y: pad.y - 1 },
    ].filter((c) => isFloorCell(world.level, c.x, c.y));
    if (neighbours.length > 0) spot = neighbours[0];
  }
  placePlayer(world, spot);
  // Wind the clock until a warden patrols close by, so the shot shows one.
  for (let t = 0; t <= 20000; t += 100) {
    world.timeMs = t;
    const near = world.level.wardens.some((w) => {
      const steps = Math.floor((t + w.offset) / 700);
      const cycle = 2 * (w.path.length - 1);
      const idx = steps % cycle;
      const atIdx = idx < w.path.length ? idx : cycle - idx;
      const cell = w.path[atIdx];
      return Math.abs(cell.x - spot.x) + Math.abs(cell.y - spot.y) <= 5;
    });
    if (near) break;
  }
  world.player.compassUntil = world.timeMs + 12000;
  world.score = 420;
  world.timeLeft = world.level.timeLimit - 61;
  return world;
}

// Build the game in the pose a screenshot name asks for. Returns the mode
// the game should render in. Shot mode always shows the maze with the fog
// lifted, so the screenshots read at a glance.
export function applyShot(game, name, seed) {
  game.shotMode = true;
  if (name === 'play') {
    game.world = createWorld(seed, 1);
    stagePlay(game.world, 1, seed);
    return 'play';
  }
  if (name === 'tools') {
    game.world = createWorld(seed, 1);
    stageTools(game.world);
    return 'play';
  }
  if (name === 'end') {
    game.world = createWorld(seed, 0);
    for (let y = 0; y < game.world.level.size; y++) {
      for (let x = 0; x < game.world.level.size; x++) {
        if (isFloorCell(game.world.level, x, y)) game.world.seen.add(cellKey(x, y));
      }
    }
    game.world.state = 'clear';
    game.world.score = 1320;
    game.world.timeLeft = 82;
    game.world.clearBonus = { time: 820, hearts: 300, total: 1320 };
    return 'clear';
  }
  game.world = createWorld(seed, 0);
  return 'title';
}
