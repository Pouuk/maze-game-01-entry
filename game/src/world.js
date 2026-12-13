// Thornwood Garden — game state: stepping, traps, wardens, scoring, level flow.
// One file, one job: what happens when the gardener moves, and when it ends.

import {
  generateLevel,
  isFloorCell,
  doorAt,
  keyAt,
  trapAt,
  shardAt,
  portalTwin,
  isDeadEnd,
  findPath,
  wardenCellAt,
  cellKey,
} from './maze.js';
import { createPlayer, stepPlayer, sendHome } from './player.js';
import { lightRadius } from './tools.js';
import {
  COSTS,
  WARDEN_STEP_MS,
  PLAYER_STEP_MS,
  INVULN_MS,
  PORTAL_COOLDOWN_MS,
} from './config.js';

export function createWorld(seed, levelIndex, score) {
  const level = generateLevel(levelIndex, seed);
  return {
    seed,
    levelIndex,
    level,
    player: createPlayer(levelIndex, level.start),
    timeMs: 0,
    timeLeft: level.timeLimit,
    score: score || 0,
    state: 'playing', // 'playing' | 'clear' | 'over'
    clearBonus: null,
    pathQueue: [],
    seen: new Set([cellKey(level.start.x, level.start.y)]),
    visitedDeadEnds: new Set(),
    wisps: new Set(),
    blasted: new Set(),
    floats: [],
    wardenHits: 0,
  };
}

// A tile the gardener may step on: open ground, an open door, or a locked
// door when a key is in the pouch.
export function isWalkable(world, x, y) {
  if (!isFloorCell(world.level, x, y)) return false;
  const door = doorAt(world.level, x, y);
  if (door && !door.open && world.player.keys <= 0) return false;
  return true;
}

// Where every warden stands right now, from the game clock alone.
export function wardenCells(world) {
  return world.level.wardens.map((w) => wardenCellAt(w, world.timeMs, WARDEN_STEP_MS));
}

// One step in a direction. A locked door opens when a key is held.
export function requestMove(world, dx, dy) {
  const player = world.player;
  if (world.state !== 'playing' || player.moving) return false;
  if (dx === 0 && dy === 0) return false;
  player.facing = { x: dx, y: dy };
  const tx = player.x + dx;
  const ty = player.y + dy;
  if (!isWalkable(world, tx, ty)) return false;
  const door = doorAt(world.level, tx, ty);
  if (door && !door.open) {
    door.open = true;
    player.keys -= 1;
    addFloat(world, tx, ty, 'Door opened');
  }
  player.tx = tx;
  player.ty = ty;
  player.moving = true;
  return true;
}

// Walk a planned route, one tile at a time (click-to-walk).
export function queuePath(world, path) {
  world.pathQueue = (path || []).slice();
}

// A route from the player to `to`, preferring one that steps around thorn
// traps. In a perfect maze the only route often crosses a trap, and a trap
// is a cost (-1 heart, -5s), not a wall — so when no trap-free route
// exists, fall back to the plain route instead of giving up.
export function planPath(world, to, avoidTraps) {
  const opts = {
    keysHeld: world.player.keys,
    openedDoors: new Set(world.level.doors.filter((d) => d.open).map((d) => cellKey(d.x, d.y))),
    avoidTraps: !!avoidTraps,
  };
  const path = findPath(world.level, { x: world.player.x, y: world.player.y }, to, opts);
  if (path !== null || !avoidTraps) return path;
  return findPath(world.level, { x: world.player.x, y: world.player.y }, to, { ...opts, avoidTraps: false });
}

function addFloat(world, x, y, text) {
  world.floats.push({ x, y, text, until: world.timeMs + 1400 });
}

function markSeen(world) {
  const radius = lightRadius(world);
  const cx = Math.round(world.player.px);
  const cy = Math.round(world.player.py);
  for (let y = cy - radius; y <= cy + radius; y++) {
    for (let x = cx - radius; x <= cx + radius; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d <= radius && isFloorCell(world.level, x, y)) world.seen.add(cellKey(x, y));
    }
  }
}

function onEnterCell(world) {
  const player = world.player;
  const level = world.level;
  const x = player.x;
  const y = player.y;
  if (x === level.exit.x && y === level.exit.y) {
    const timeBonus = Math.max(0, Math.ceil(world.timeLeft)) * COSTS.clearPerSecond;
    const heartBonus = player.hearts * COSTS.clearPerHeart;
    world.score += timeBonus + heartBonus;
    world.clearBonus = { time: timeBonus, hearts: heartBonus, total: world.score };
    world.state = 'clear';
    return;
  }
  const trap = trapAt(level, x, y);
  if (trap) {
    trap.spent = true;
    player.hearts -= COSTS.trapHearts;
    world.timeLeft -= COSTS.trapSeconds;
    addFloat(world, x, y, '-1 heart  -5s');
  }
  const shard = shardAt(level, x, y);
  if (shard) {
    shard.taken = true;
    world.score += COSTS.shardScore;
    world.timeLeft += COSTS.shardSeconds;
    addFloat(world, x, y, `+${COSTS.shardScore}  +${COSTS.shardSeconds}s`);
  }
  const key = keyAt(level, x, y);
  if (key) {
    key.taken = true;
    player.keys += 1;
    addFloat(world, x, y, '+1 key');
  }
  const twin = portalTwin(level, x, y);
  if (twin && world.timeMs >= player.portalCooldownUntil) {
    player.x = twin.x;
    player.y = twin.y;
    player.px = twin.x;
    player.py = twin.y;
    player.tx = twin.x;
    player.ty = twin.y;
    player.moving = false;
    player.portalCooldownUntil = world.timeMs + PORTAL_COOLDOWN_MS;
    addFloat(world, twin.x, twin.y, 'Mushroom ring!');
    markSeen(world);
    return;
  }
  if (isDeadEnd(level, x, y)) {
    const k = cellKey(x, y);
    if (!world.visitedDeadEnds.has(k)) {
      world.visitedDeadEnds.add(k);
      world.wisps.add(k);
      world.timeLeft -= COSTS.deadEndSeconds;
      addFloat(world, x, y, `-${COSTS.deadEndSeconds}s dead end`);
    }
  }
  if (world.state === 'playing' && (player.hearts <= 0 || world.timeLeft <= 0)) {
    world.timeLeft = Math.max(0, world.timeLeft);
    world.state = 'over';
  }
}

function checkWardens(world) {
  const player = world.player;
  if (world.state !== 'playing') return;
  if (world.timeMs < player.invulnerableUntil) return;
  // Only the tile the gardener stands on counts: mid-step they are already
  // on their way out, and a warden on the tile they walk into catches them
  // on arrival, when the step ends.
  if (player.moving) return;
  const here = wardenCells(world).some((c) => c.x === player.x && c.y === player.y);
  if (!here) return;
  player.hearts -= COSTS.wardenHearts;
  world.timeLeft -= COSTS.wardenSeconds;
  world.wardenHits += 1;
  world.pathQueue = [];
  sendHome(player, world.level.start);
  player.invulnerableUntil = world.timeMs + INVULN_MS;
  addFloat(world, player.x, player.y, 'Caught!  -1 heart  -5s');
  if (player.hearts <= 0 || world.timeLeft <= 0) {
    world.timeLeft = Math.max(0, world.timeLeft);
    world.state = 'over';
  }
}

// Advance the game by dt seconds: the clock, the light, the walk, the
// wardens, and everything a tile does when it is stepped on.
export function update(world, dt) {
  if (world.state !== 'playing') return;
  world.timeMs += dt * 1000;
  world.timeLeft -= dt;
  if (world.timeLeft <= 0) {
    world.timeLeft = 0;
    world.state = 'over';
    return;
  }
  markSeen(world);
  const player = world.player;
  if (player.moving) {
    const arrived = stepPlayer(player, dt, 1000 / PLAYER_STEP_MS);
    if (arrived) onEnterCell(world);
  } else if (world.pathQueue.length > 0) {
    const next = world.pathQueue[0];
    if (next.x === player.x && next.y === player.y) {
      // A mushroom ring just dropped the gardener here: skip, do not stall.
      world.pathQueue.shift();
    } else {
      const dx = Math.sign(next.x - player.x);
      const dy = Math.sign(next.y - player.y);
      if (requestMove(world, dx, dy)) world.pathQueue.shift();
      else world.pathQueue = [];
    }
  }
  checkWardens(world);
  world.floats = world.floats.filter((f) => f.until > world.timeMs);
}
