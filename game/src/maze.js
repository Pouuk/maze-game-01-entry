// Thornwood Garden — maze generation, placement and pathfinding.
// One file, one job: build a level (hedges, doors, keys, thorns, blossoms,
// mushroom rings, warden patrols) and prove it can be won before it ships.

import { createRng, rngInt, rngPick, rngShuffle } from './random.js';
import { LEVELS } from './config.js';

const DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

export function cellKey(x, y) {
  return y * 1000 + x;
}

function inBounds(level, x, y) {
  return x >= 0 && y >= 0 && x < level.size && y < level.size;
}

export function isFloorCell(level, x, y) {
  return inBounds(level, x, y) && level.grid[y * level.size + x] === 0;
}

export function doorAt(level, x, y) {
  return level.doors.find((d) => d.x === x && d.y === y) || null;
}

export function keyAt(level, x, y) {
  return level.keys.find((k) => k.x === x && k.y === y && !k.taken) || null;
}

export function trapAt(level, x, y) {
  return level.traps.find((t) => t.x === x && t.y === y && !t.spent) || null;
}

export function shardAt(level, x, y) {
  return level.shards.find((s) => s.x === x && s.y === y && !s.taken) || null;
}

export function portalAt(level, x, y) {
  return level.portals.find((p) => p.x === x && p.y === y) || null;
}

export function portalTwin(level, x, y) {
  const pad = portalAt(level, x, y);
  return pad ? pad.twin : null;
}

// A floor cell with exactly one walkable neighbour: a dead end.
export function isDeadEnd(level, x, y) {
  if (!isFloorCell(level, x, y)) return false;
  let open = 0;
  for (const [dx, dy] of DIRS) if (isFloorCell(level, x + dx, y + dy)) open++;
  return open === 1;
}

// Breadth-first distances over walkable floor from `from`. `pass` decides
// what counts as ground (bare floor by default); callers can block doors,
// traps or anything else.
export function bfsDistances(level, from, pass) {
  const walkable = pass || ((x, y) => isFloorCell(level, x, y));
  const dist = new Map();
  const queue = [from];
  dist.set(cellKey(from.x, from.y), 0);
  while (queue.length > 0) {
    const cur = queue.shift();
    const d = dist.get(cellKey(cur.x, cur.y));
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (!walkable(nx, ny)) continue;
      const k = cellKey(nx, ny);
      if (dist.has(k)) continue;
      dist.set(k, d + 1);
      queue.push({ x: nx, y: ny });
    }
  }
  return dist;
}

// Shortest floor path from `from` to `to` (plain BFS, no doors, no portals).
export function bfsPath(level, from, to) {
  const prev = new Map();
  const queue = [from];
  prev.set(cellKey(from.x, from.y), null);
  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.x === to.x && cur.y === to.y) break;
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (!isFloorCell(level, nx, ny)) continue;
      const k = cellKey(nx, ny);
      if (prev.has(k)) continue;
      prev.set(k, cur);
      queue.push({ x: nx, y: ny });
    }
  }
  if (!prev.has(cellKey(to.x, to.y))) return null;
  const path = [];
  let cur = to;
  while (cur !== null) {
    path.push({ x: cur.x, y: cur.y });
    cur = prev.get(cellKey(cur.x, cur.y));
  }
  path.reverse();
  return path;
}

// A walkable path for the player, with the true key-and-door model: the
// search carries (cell, keys held, doors opened, keys collected), so a
// route that picks up a key first and then opens a door is found, exactly
// like the winnability proof. Mushroom rings are teleport edges, traps can
// be avoided on request. Returns the cells after `from`, up to and
// including `to`, or null. The ring edge is not offered from the starting
// cell itself: standing on a ring teleports nobody, only stepping onto one
// does, and the search applies the jump the moment a ring is stepped on.
export function findPath(level, from, to, opts) {
  const options = opts || {};
  const startKeys = options.keysHeld || 0;
  const startOpened = options.openedDoors || new Set();
  const avoidTraps = !!options.avoidTraps;
  const doorIndex = new Map(level.doors.map((d, i) => [cellKey(d.x, d.y), i]));
  const keyIndex = new Map(
    level.keys.filter((k) => !k.taken).map((k, i) => [cellKey(k.x, k.y), i]),
  );
  let startOpenedMask = 0;
  for (const k of startOpened) {
    const i = doorIndex.get(k);
    if (i !== undefined) startOpenedMask |= 1 << i;
  }
  const stateKey = (s) => `${s.x},${s.y},${s.keys},${s.opened},${s.collected}`;
  const startState = { x: from.x, y: from.y, keys: startKeys, opened: startOpenedMask, collected: 0 };
  const prev = new Map();
  prev.set(stateKey(startState), null);
  const queue = [startState];
  let goal = null;
  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.x === to.x && cur.y === to.y) {
      goal = cur;
      break;
    }
    const isStart = cur.x === from.x && cur.y === from.y && cur.keys === startKeys && cur.opened === startOpenedMask && cur.collected === 0;
    const neighbours = [];
    for (const [dx, dy] of DIRS) neighbours.push({ x: cur.x + dx, y: cur.y + dy });
    if (!isStart) {
      const twin = portalTwin(level, cur.x, cur.y);
      if (twin) neighbours.push({ x: twin.x, y: twin.y });
    }
    for (const next of neighbours) {
      if (!isFloorCell(level, next.x, next.y)) continue;
      if (avoidTraps && trapAt(level, next.x, next.y)) continue;
      let keys = cur.keys;
      let opened = cur.opened;
      let collected = cur.collected;
      const di = doorIndex.get(cellKey(next.x, next.y));
      if (di !== undefined && !(opened & (1 << di))) {
        if (keys <= 0) continue;
        keys -= 1;
        opened |= 1 << di;
      }
      const ki = keyIndex.get(cellKey(next.x, next.y));
      if (ki !== undefined && !(collected & (1 << ki))) {
        collected |= 1 << ki;
        keys = Math.min(4, keys + 1);
      }
      let fx = next.x;
      let fy = next.y;
      const jumped = portalTwin(level, next.x, next.y);
      if (jumped) {
        fx = jumped.x;
        fy = jumped.y;
      }
      const ns = { x: fx, y: fy, keys, opened, collected };
      const sk = stateKey(ns);
      if (prev.has(sk)) continue;
      // Remember the tile stepped on as well as where it ended: stepping
      // on a ring teleports, so the ring itself belongs in the path before
      // its twin — otherwise a follower would walk toward the twin instead
      // of onto the ring and never teleport.
      prev.set(sk, { state: cur, via: { x: next.x, y: next.y } });
      queue.push(ns);
    }
  }
  if (goal === null) return null;
  const cells = [];
  let cur = goal;
  while (cur !== null) {
    const entry = prev.get(stateKey(cur));
    cells.push({ x: cur.x, y: cur.y });
    if (entry === null || entry === undefined) break;
    const via = entry.via;
    if (via.x !== cur.x || via.y !== cur.y) cells.push({ x: via.x, y: via.y });
    cur = entry.state;
  }
  cells.reverse();
  if (cells.length > 0 && cells[0].x === from.x && cells[0].y === from.y) cells.shift();
  return cells;
}

// The real winnability proof: a state search over (cell, keys held, doors
// opened, keys collected) with the true portal model — stepping on a ring
// teleports you off it, so a ring can never be walked through like floor.
// An exit reachable in any state means the level can be won.
export function levelIsWinnable(level) {
  const doorIndex = new Map(level.doors.map((d, i) => [cellKey(d.x, d.y), i]));
  const keyIndex = new Map(level.keys.map((k, i) => [cellKey(k.x, k.y), i]));
  const ringMap = new Map();
  for (const pad of level.portals) ringMap.set(cellKey(pad.x, pad.y), pad.twin);
  const startState = { x: level.start.x, y: level.start.y, keys: 0, opened: 0, collected: 0 };
  const seen = new Set([JSON.stringify(startState)]);
  const queue = [startState];
  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.x === level.exit.x && cur.y === level.exit.y) return true;
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (!isFloorCell(level, nx, ny)) continue;
      let keys = cur.keys;
      let opened = cur.opened;
      let collected = cur.collected;
      const di = doorIndex.get(cellKey(nx, ny));
      if (di !== undefined && !(opened & (1 << di))) {
        if (keys <= 0) continue;
        keys -= 1;
        opened |= 1 << di;
      }
      const ki = keyIndex.get(cellKey(nx, ny));
      if (ki !== undefined && !(collected & (1 << ki))) {
        collected |= 1 << ki;
        keys = Math.min(4, keys + 1);
      }
      let fx = nx;
      let fy = ny;
      const twin = ringMap.get(cellKey(nx, ny));
      if (twin) {
        fx = twin.x;
        fy = twin.y;
      }
      const next = { x: fx, y: fy, keys, opened, collected };
      const sk = JSON.stringify(next);
      if (seen.has(sk)) continue;
      seen.add(sk);
      queue.push(next);
    }
  }
  return false;
}

// Where a warden stands at a given game time: it walks its patrol path back
// and forth, one tile per step, starting after its offset.
export function wardenCellAt(warden, timeMs, stepMs) {
  const path = warden.path;
  if (path.length < 2) return { x: path[0].x, y: path[0].y };
  const steps = Math.floor((timeMs + warden.offset) / stepMs);
  const cycle = 2 * (path.length - 1);
  const at = steps % cycle;
  const idx = at < path.length ? at : cycle - at;
  return { x: path[idx].x, y: path[idx].y };
}

// Build one level: carve the hedges, then place doors, keys, thorns,
// blossoms, mushroom rings and warden patrols, dropping rings until the
// level proves winnable.
export function generateLevel(levelIndex, seed) {
  const cfg = LEVELS[levelIndex];
  const rng = createRng(seed * 7919 + levelIndex * 104729 + 13);
  const size = cfg.size;
  const grid = new Uint8Array(size * size).fill(1);
  const carved = new Set([cellKey(1, 1)]);
  const stack = [{ x: 1, y: 1 }];
  grid[1 * size + 1] = 0;
  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const options = [];
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx * 2;
      const ny = cur.y + dy * 2;
      if (nx > 0 && nx < size - 1 && ny > 0 && ny < size - 1 && !carved.has(cellKey(nx, ny))) {
        options.push([dx, dy, nx, ny]);
      }
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const picked = rngPick(rng, options);
    const dx = picked[0];
    const dy = picked[1];
    const nx = picked[2];
    const ny = picked[3];
    grid[(cur.y + dy) * size + (cur.x + dx)] = 0;
    grid[ny * size + nx] = 0;
    carved.add(cellKey(nx, ny));
    stack.push({ x: nx, y: ny });
  }

  const level = {
    index: levelIndex,
    size,
    timeLimit: cfg.time,
    grid,
    start: { x: 1, y: 1 },
    exit: { x: size - 2, y: size - 2 },
    doors: [],
    keys: [],
    traps: [],
    shards: [],
    portals: [],
    wardens: [],
  };

  const taken = new Set([cellKey(1, 1), cellKey(size - 2, size - 2)]);
  const isTaken = (x, y) => taken.has(cellKey(x, y));
  const claim = (x, y) => taken.add(cellKey(x, y));
  const freeFloor = () => {
    const cells = [];
    for (let y = 1; y < size - 1; y++) {
      for (let x = 1; x < size - 1; x++) {
        if (isFloorCell(level, x, y) && !isTaken(x, y)) cells.push({ x, y });
      }
    }
    return cells;
  };

  // Doors sit on the main route, spread along it; keys sit where the start
  // can reach without crossing a door, so no key is ever locked behind one.
  const route = bfsPath(level, level.start, level.exit) || [];
  const doorSpots = [];
  for (let i = 0; i < cfg.doors; i++) {
    const at = Math.floor((route.length * (i + 1)) / (cfg.doors + 1));
    const cell = route[at];
    if (!cell) continue;
    if (cell.x === 1 && cell.y === 1) continue;
    if (cell.x === size - 2 && cell.y === size - 2) continue;
    if (doorSpots.some((d) => Math.abs(d.x - cell.x) + Math.abs(d.y - cell.y) < 3)) continue;
    doorSpots.push(cell);
  }
  for (const cell of doorSpots) {
    level.doors.push({ x: cell.x, y: cell.y, open: false });
    claim(cell.x, cell.y);
  }
  const reachable = bfsDistances(level, level.start, (x, y) => isFloorCell(level, x, y) && !doorAt(level, x, y));
  const keySpots = freeFloor().filter((c) => {
    if (doorAt(level, c.x, c.y)) return false;
    const d = reachable.get(cellKey(c.x, c.y));
    return d !== undefined && d >= 3;
  });
  for (let i = 0; i < level.doors.length; i++) {
    if (keySpots.length === 0) break;
    const spot = rngPick(rng, keySpots);
    level.keys.push({ x: spot.x, y: spot.y, taken: false });
    claim(spot.x, spot.y);
    keySpots.splice(keySpots.indexOf(spot), 1);
  }

  // Thorns anywhere but the entrance, the gate, the special cells — and
  // never on the main route. In a perfect maze the route is the only way
  // through, so a thorn on it is unavoidable damage, not a wrong turn.
  // Thorns guard the side branches instead, where a wrong turn costs.
  const routeCells = new Set(route.map((c) => cellKey(c.x, c.y)));
  const trapSpots = freeFloor().filter(
    (c) =>
      Math.abs(c.x - 1) + Math.abs(c.y - 1) > 1 &&
      Math.abs(c.x - (size - 2)) + Math.abs(c.y - (size - 2)) > 1 &&
      !routeCells.has(cellKey(c.x, c.y)),
  );
  for (let i = 0; i < cfg.traps && trapSpots.length > 0; i++) {
    const spot = rngPick(rng, trapSpots);
    level.traps.push({ x: spot.x, y: spot.y, spent: false });
    claim(spot.x, spot.y);
    trapSpots.splice(trapSpots.indexOf(spot), 1);
  }

  // Blossoms scattered through the maze, worth time and score.
  const shardSpots = freeFloor();
  const shardCount = size + levelIndex * 2;
  for (let i = 0; i < shardCount && shardSpots.length > 0; i++) {
    const spot = rngPick(rng, shardSpots);
    level.shards.push({ x: spot.x, y: spot.y, taken: false });
    claim(spot.x, spot.y);
    shardSpots.splice(shardSpots.indexOf(spot), 1);
  }

  // Mushroom rings: two pads far apart, so the jump means something.
  const ringSpots = freeFloor();
  const distances = bfsDistances(level, level.start);
  for (let i = 0; i < cfg.portals; i++) {
    let pair = null;
    for (let tries = 0; tries < 60 && pair === null; tries++) {
      if (ringSpots.length < 2) break;
      const a = rngPick(rng, ringSpots);
      const far = ringSpots.filter((c) => {
        const da = distances.get(cellKey(c.x, c.y));
        const db = distances.get(cellKey(a.x, a.y));
        return da !== undefined && db !== undefined && Math.abs(da - db) >= 10;
      });
      if (far.length === 0) continue;
      const b = rngPick(rng, far);
      pair = [a, b];
    }
    if (pair === null) break;
    const a = pair[0];
    const b = pair[1];
    level.portals.push({ x: a.x, y: a.y, twin: { x: b.x, y: b.y }, id: i });
    level.portals.push({ x: b.x, y: b.y, twin: { x: a.x, y: a.y }, id: i });
    claim(a.x, a.y);
    claim(b.x, b.y);
    ringSpots.splice(ringSpots.indexOf(a), 1);
    ringSpots.splice(ringSpots.indexOf(b), 1);
  }
  // A ring on a chokepoint can strand the exit: drop pairs until winnable.
  while (level.portals.length > 0 && !levelIsWinnable(level)) {
    level.portals.splice(level.portals.length - 2, 2);
  }

  // Wardens patrol a long corridor each, back and forth.
  for (let i = 0; i < cfg.wardens; i++) {
    let path = null;
    for (let tries = 0; tries < 50 && path === null; tries++) {
      const spots = freeFloor();
      if (spots.length < 2) break;
      const a = rngPick(rng, spots);
      const d = bfsDistances(level, a);
      const far = spots.filter((c) => {
        const dd = d.get(cellKey(c.x, c.y));
        return dd !== undefined && dd >= 8;
      });
      if (far.length === 0) continue;
      const b = rngPick(rng, far);
      path = bfsPath(level, a, b);
      if (path && path.length < 9) path = null;
    }
    if (path === null) continue;
    level.wardens.push({ path, offset: rngInt(rng, 0, 2000) });
  }

  return level;
}
