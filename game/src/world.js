// Frostvale Maze — the level in motion: timer, movement, pickups,
// traps, doors, portals, dead ends and win/lose.
// One file, one job: the rules of a run, with no drawing and no sound.

import {
  CLEAR_HEART_BONUS,
  CLEAR_TIME_MULTIPLIER,
  DEAD_END_PENALTY_SECONDS,
  PRISM_RADIUS,
  SHARD_SCORE,
  SHARD_TIME_SECONDS,
  STEP_MS,
  TRAP_TIME_SECONDS,
  VIEW_RADIUS,
} from './config.js';
import { bfs, cellKey, edgeKey, generateLevel, isDeadEnd } from './maze.js';
import { createPlayer, hurtPlayer } from './player.js';
import { doorOnEdge, openDoor } from './tools.js';

// The level table is passed in by main.js / shots.js so this module stays
// importable from a bare Node test without pulling in the browser code.
export function createWorld(levelIndex, def, seed, fog = true) {
  const layout = generateLevel(def, seed);
  const world = {
    levelIndex,
    def,
    layout,
    player: createPlayer(layout.start.x, layout.start.y),
    timeLeft: def.time,
    score: 0,
    status: 'playing',
    failReason: null,
    now: 0,
    explored: new Set([cellKey(layout.start.x, layout.start.y)]),
    visitedDeadEnds: new Set(),
    triggeredTraps: new Set(),
    prismUntil: 0,
    compassUntil: 0,
    portalCooldownUntil: 0,
    walkPath: [],
    heldDir: null,
    moveAcc: 0,
    floaters: [],
    events: [],
    stats: { steps: 0, trapsHit: 0, doorsOpened: 0, portalsUsed: 0, shardsGot: 0 },
    clearBonus: null,
    fog,
  };
  markVisible(world);
  return world;
}

export function viewRadius(world) {
  return world.now < world.prismUntil ? PRISM_RADIUS : VIEW_RADIUS;
}

export function isVisible(world, x, y) {
  if (!world.fog) return true;
  const dx = x - world.player.x;
  const dy = y - world.player.y;
  return dx * dx + dy * dy <= viewRadius(world) * viewRadius(world) + 0.5;
}

export function markVisible(world) {
  const r = viewRadius(world);
  const size = world.layout.size;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = x - world.player.x;
      const dy = y - world.player.y;
      if (dx * dx + dy * dy <= r * r + 0.5) world.explored.add(cellKey(x, y));
    }
  }
}

function closedDoorEdges(world) {
  const edges = new Set();
  for (const door of world.layout.doors) {
    if (!door.open) edges.add(edgeKey(door.x1, door.y1, door.x2, door.y2));
  }
  return edges;
}

// One cell step, orthogonally only. Returns true when the player moved.
export function tryStep(world, dx, dy) {
  if (world.status !== 'playing') return false;
  if (Math.abs(dx) + Math.abs(dy) !== 1) return false;
  const player = world.player;
  const nx = player.x + dx;
  const ny = player.y + dy;
  const size = world.layout.size;
  if (nx < 0 || nx >= size || ny < 0 || ny >= size) {
    world.events.push('bump');
    return false;
  }
  if (world.layout.grid[ny][nx] === 1) {
    world.events.push('bump');
    return false;
  }
  const door = doorOnEdge(world, player.x, player.y, nx, ny);
  if (door && !door.open) {
    if (!openDoor(world, door)) return false;
  }
  player.x = nx;
  player.y = ny;
  player.facing = { dx, dy };
  world.stats.steps += 1;
  world.events.push('step');
  markVisible(world);
  afterArrive(world, nx, ny);
  return true;
}

function afterArrive(world, x, y) {
  const player = world.player;
  const key = cellKey(x, y);

  const trap = world.layout.traps.find((t) => t.x === x && t.y === y);
  if (trap && !world.triggeredTraps.has(key)) {
    world.triggeredTraps.add(key);
    world.stats.trapsHit += 1;
    hurtPlayer(player);
    world.timeLeft = Math.max(0, world.timeLeft - TRAP_TIME_SECONDS);
    world.events.push('trap');
    world.floaters.push({ x, y, text: `Spikes! -1 heart -${TRAP_TIME_SECONDS}s`, color: '#f87171', t: 0 });
    if (player.hearts <= 0) {
      world.status = 'failed';
      world.failReason = 'hearts';
      world.events.push('fail');
      return;
    }
  }

  const keyIndex = world.layout.keys.findIndex((k) => k.x === x && k.y === y);
  if (keyIndex >= 0) {
    world.layout.keys.splice(keyIndex, 1);
    player.inv.keys += 1;
    world.events.push('key');
    world.floaters.push({ x, y, text: 'Crystal key!', color: '#fbbf24', t: 0 });
  }

  const shardIndex = world.layout.shards.findIndex((s) => s.x === x && s.y === y);
  if (shardIndex >= 0) {
    world.layout.shards.splice(shardIndex, 1);
    world.stats.shardsGot += 1;
    world.score += SHARD_SCORE;
    world.timeLeft += SHARD_TIME_SECONDS;
    world.events.push('shard');
    world.floaters.push({ x, y, text: `+${SHARD_SCORE}  +${SHARD_TIME_SECONDS}s`, color: '#4ade80', t: 0 });
  }

  const pad = world.layout.portals.find((p) => p.x === x && p.y === y);
  if (pad && world.now >= world.portalCooldownUntil) {
    const twin = world.layout.portals.find((p) => p.pair === pad.pair && (p.x !== pad.x || p.y !== pad.y));
    if (twin) {
      player.x = twin.x;
      player.y = twin.y;
      player.rx = twin.x;
      player.ry = twin.y;
      world.walkPath = [];
      world.portalCooldownUntil = world.now + 500;
      world.stats.portalsUsed += 1;
      world.events.push('portal');
      world.floaters.push({ x: twin.x, y: twin.y, text: 'Portal!', color: '#22d3ee', t: 0 });
      markVisible(world);
    }
  }

  if (world.layout.exit.x === player.x && world.layout.exit.y === player.y) {
    clearLevel(world);
    return;
  }

  if (isDeadEnd(world.layout.grid, world.layout.size, player.x, player.y)) {
    const dkey = cellKey(player.x, player.y);
    if (!world.visitedDeadEnds.has(dkey)) {
      world.visitedDeadEnds.add(dkey);
      world.timeLeft = Math.max(0, world.timeLeft - DEAD_END_PENALTY_SECONDS);
      world.events.push('deadend');
      world.floaters.push({
        x: player.x,
        y: player.y,
        text: `Dead end -${DEAD_END_PENALTY_SECONDS}s`,
        color: '#c4b5fd',
        t: 0,
      });
    }
  }
}

function clearLevel(world) {
  const timeBonus = Math.ceil(world.timeLeft) * CLEAR_TIME_MULTIPLIER;
  const heartBonus = world.player.hearts * CLEAR_HEART_BONUS;
  world.clearBonus = { timeBonus, heartBonus, total: world.score + timeBonus + heartBonus };
  world.score = world.clearBonus.total;
  world.status = 'clear';
  world.events.push('clear');
}

// Queue a click-to-walk path. Returns true when a path was found.
export function queueWalk(world, tx, ty) {
  if (world.status !== 'playing') return false;
  if (tx < 0 || ty < 0 || tx >= world.layout.size || ty >= world.layout.size) return false;
  if (world.layout.grid[ty][tx] === 1) return false;
  const blockedEdges = world.player.inv.keys > 0 ? new Set() : closedDoorEdges(world);
  const dist = bfs(world.layout.grid, world.layout.size, world.player.x, world.player.y, blockedEdges, null);
  const targetKey = cellKey(tx, ty);
  if (!dist.has(targetKey)) return false;
  const path = [];
  let key = targetKey;
  while (key && key !== cellKey(world.player.x, world.player.y)) {
    const [x, y] = key.split(',').map(Number);
    path.unshift({ x, y });
    key = dist.get(key).prev;
  }
  world.walkPath = path;
  world.heldDir = null;
  return path.length > 0;
}

export function stepWorld(world, dtMs) {
  if (world.status !== 'playing') return;
  world.now += dtMs;
  world.timeLeft -= dtMs / 1000;
  if (world.timeLeft <= 0) {
    world.timeLeft = 0;
    world.status = 'failed';
    world.failReason = 'time';
    world.events.push('fail');
    return;
  }
  world.moveAcc += dtMs;
  while (world.moveAcc >= STEP_MS) {
    world.moveAcc -= STEP_MS;
    if (world.walkPath.length > 0) {
      const next = world.walkPath[0];
      const dx = Math.sign(next.x - world.player.x);
      const dy = Math.sign(next.y - world.player.y);
      world.walkPath.shift();
      if (!tryStep(world, dx, dy)) world.walkPath = [];
      if (world.status !== 'playing') break;
    } else if (world.heldDir) {
      if (!tryStep(world, world.heldDir.dx, world.heldDir.dy)) {
        // Held into a wall: stop pushing, keep the key held for retry.
      }
      if (world.status !== 'playing') break;
    }
  }
  // Ease the drawn position toward the grid cell.
  const player = world.player;
  const ease = Math.min(1, dtMs / 50);
  player.rx += (player.x - player.rx) * ease;
  player.ry += (player.y - player.ry) * ease;
  for (const floater of world.floaters) floater.t += dtMs;
  world.floaters = world.floaters.filter((f) => f.t < 1400);
}
