// Frostvale Maze — maze generation and level layout.
// One file, one job: build a solvable maze, then place doors, keys,
// traps, portals and shards so the level is always winnable.

import { makeRng, randomInt, randomPick } from './random.js';

export function cellKey(x, y) {
  return `${x},${y}`;
}

// Canonical key for the edge between two adjacent cells.
export function edgeKey(x1, y1, x2, y2) {
  if (x1 < x2 || (x1 === x2 && y1 < y2)) return `${x1},${y1}|${x2},${y2}`;
  return `${x2},${y2}|${x1},${y1}`;
}

function buildGrid(size, rng) {
  const grid = [];
  for (let y = 0; y < size; y += 1) {
    grid.push(new Array(size).fill(1));
  }
  const stack = [{ x: 1, y: 1 }];
  grid[1][1] = 0;
  const seen = new Set(['1,1']);
  while (stack.length > 0) {
    const top = stack[stack.length - 1];
    const options = [];
    const dirs = [
      { dx: 2, dy: 0 },
      { dx: -2, dy: 0 },
      { dx: 0, dy: 2 },
      { dx: 0, dy: -2 },
    ];
    for (const d of dirs) {
      const nx = top.x + d.dx;
      const ny = top.y + d.dy;
      if (nx > 0 && nx < size - 1 && ny > 0 && ny < size - 1 && !seen.has(cellKey(nx, ny))) {
        options.push(d);
      }
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const pick = randomPick(rng, options);
    const nx = top.x + pick.dx;
    const ny = top.y + pick.dy;
    grid[top.y + pick.dy / 2][top.x + pick.dx / 2] = 0;
    grid[ny][nx] = 0;
    seen.add(cellKey(nx, ny));
    stack.push({ x: nx, y: ny });
  }
  // Knock out a few extra walls so alternate routes exist.
  const loops = Math.floor(size / 2);
  for (let i = 0; i < loops; i += 1) {
    const x = randomInt(rng, 1, size - 2);
    const y = randomInt(rng, 1, size - 2);
    if (grid[y][x] !== 1) continue;
    const horizontal = grid[y][x - 1] === 0 && grid[y][x + 1] === 0;
    const vertical = grid[y - 1][x] === 0 && grid[y + 1][x] === 0;
    if (horizontal !== vertical) grid[y][x] = 0;
  }
  return grid;
}

function floorCells(grid, size) {
  const cells = [];
  for (let y = 1; y < size - 1; y += 1) {
    for (let x = 1; x < size - 1; x += 1) {
      if (grid[y][x] === 0) cells.push({ x, y });
    }
  }
  return cells;
}

// Breadth-first search. blockedEdges is a Set of edge keys that count as
// walls; blockedCells is a Set of cell keys that count as walls. Returns
// a Map from cell key to { dist, prev }.
export function bfs(grid, size, sx, sy, blockedEdges, blockedCells) {
  const dist = new Map();
  const queue = [{ x: sx, y: sy }];
  dist.set(cellKey(sx, sy), { dist: 0, prev: null });
  const dirs = [
    { dx: 1, dy: 0 },
    { dx: -1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: 0, dy: -1 },
  ];
  while (queue.length > 0) {
    const cur = queue.shift();
    const curDist = dist.get(cellKey(cur.x, cur.y)).dist;
    for (const d of dirs) {
      const nx = cur.x + d.dx;
      const ny = cur.y + d.dy;
      if (nx < 0 || nx >= size || ny < 0 || ny >= size) continue;
      if (grid[ny][nx] === 1) continue;
      if (blockedEdges && blockedEdges.has(edgeKey(cur.x, cur.y, nx, ny))) continue;
      if (blockedCells && blockedCells.has(cellKey(nx, ny))) continue;
      const key = cellKey(nx, ny);
      if (!dist.has(key)) {
        dist.set(key, { dist: curDist + 1, prev: cellKey(cur.x, cur.y) });
        queue.push({ x: nx, y: ny });
      }
    }
  }
  return dist;
}

function farthestCell(dist) {
  let best = null;
  let bestDist = -1;
  for (const [key, info] of dist) {
    if (info.dist > bestDist) {
      bestDist = info.dist;
      best = key;
    }
  }
  const [x, y] = best.split(',').map(Number);
  return { x, y, dist: bestDist };
}

function pathFrom(dist, tx, ty) {
  const path = [];
  let key = cellKey(tx, ty);
  while (key) {
    const [x, y] = key.split(',').map(Number);
    path.unshift({ x, y });
    key = dist.get(key).prev;
  }
  return path;
}

// Breadth-first search where portal pads are teleport edges: stepping
// onto a pad moves the walker to its twin at once — the pad itself is
// never a cell you walk away from, so its other neighbours are not
// explored from it. The twin, once landed on, is walked from normally.
// A pad can be reached both ways: walked onto (stepped on, teleports
// away) and landed on (teleport destination, walkable). Those are
// separate states — a pad first stepped on must still be expanded when
// it is later landed on, or whole regions past it look unreachable.
export function bfsWithPortals(grid, size, sx, sy, blockedEdges, blockedCells, portals) {
  const seen = new Set([cellKey(sx, sy)]);
  const landed = new Set();
  const queue = [{ x: sx, y: sy }];
  const dirs = [
    { dx: 1, dy: 0 },
    { dx: -1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: 0, dy: -1 },
  ];
  while (queue.length > 0) {
    const cur = queue.shift();
    for (const d of dirs) {
      const nx = cur.x + d.dx;
      const ny = cur.y + d.dy;
      if (nx < 0 || nx >= size || ny < 0 || ny >= size) continue;
      if (grid[ny][nx] === 1) continue;
      if (blockedEdges && blockedEdges.has(edgeKey(cur.x, cur.y, nx, ny))) continue;
      if (blockedCells && blockedCells.has(cellKey(nx, ny))) continue;
      const key = cellKey(nx, ny);
      const pad = portals.find((p) => p.x === nx && p.y === ny);
      if (pad) {
        seen.add(key);
        const twin = portals.find((p) => p.pair === pad.pair && (p.x !== pad.x || p.y !== pad.y));
        if (twin) {
          const twinKey = cellKey(twin.x, twin.y);
          if (!landed.has(twinKey)) {
            landed.add(twinKey);
            seen.add(twinKey);
            queue.push({ x: twin.x, y: twin.y });
          }
        }
      } else if (!seen.has(key)) {
        seen.add(key);
        queue.push({ x: nx, y: ny });
      }
    }
  }
  return seen;
}

// True when the exit and every key are reachable in the real portal
// model, collecting keys and opening their doors as play would.
export function levelIsWinnable(layout, start) {
  const openDoors = new Set();
  const reached = new Set();
  let changed = true;
  while (changed) {
    changed = false;
    const blockedEdges = new Set();
    for (const door of layout.doors) {
      if (!door.open && !openDoors.has(door.id)) {
        blockedEdges.add(edgeKey(door.x1, door.y1, door.x2, door.y2));
      }
    }
    const seen = bfsWithPortals(layout.grid, layout.size, start.x, start.y, blockedEdges, null, layout.portals);
    for (const key of seen) reached.add(key);
    for (const k of layout.keys) {
      if (reached.has(cellKey(k.x, k.y)) && !openDoors.has(k.doorId)) {
        openDoors.add(k.doorId);
        changed = true;
      }
    }
  }
  if (!reached.has(cellKey(layout.exit.x, layout.exit.y))) return false;
  return layout.keys.every((k) => reached.has(cellKey(k.x, k.y)));
}

export function isDeadEnd(grid, size, x, y) {
  if (grid[y][x] !== 0) return false;
  let open = 0;
  const dirs = [
    { dx: 1, dy: 0 },
    { dx: -1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: 0, dy: -1 },
  ];
  for (const d of dirs) {
    const nx = x + d.dx;
    const ny = y + d.dy;
    if (nx >= 0 && nx < size && ny >= 0 && ny < size && grid[ny][nx] === 0) open += 1;
  }
  return open === 1;
}

// Build one level layout. Everything placed here keeps the exit and every
// key reachable, so the level is always winnable.
export function generateLevel(def, seed) {
  const rng = makeRng(seed);
  const size = def.size;
  const grid = buildGrid(size, rng);
  const start = { x: 1, y: 1 };
  const fromStart = bfs(grid, size, start.x, start.y, null, null);
  const exit = farthestCell(fromStart);
  const solution = pathFrom(fromStart, exit.x, exit.y);

  // Locked doors sit on the solution path; each key hides in the region
  // reachable without crossing any door placed so far.
  const doors = [];
  const keys = [];
  const blockedEdges = new Set();
  const doorCount = Math.min(def.doors, Math.floor((solution.length - 6) / 4));
  const usedEdgeIndex = new Set();
  for (let d = 0; d < doorCount; d += 1) {
    let placed = false;
    for (let attempt = 0; attempt < 60 && !placed; attempt += 1) {
      const idx = 3 + Math.floor(rng() * (solution.length - 6));
      if (usedEdgeIndex.has(idx) || usedEdgeIndex.has(idx - 1) || usedEdgeIndex.has(idx + 1)) continue;
      const a = solution[idx];
      const b = solution[idx + 1];
      const key = edgeKey(a.x, a.y, b.x, b.y);
      if (blockedEdges.has(key)) continue;
      blockedEdges.add(key);
      const component = bfs(grid, size, start.x, start.y, blockedEdges, null);
      const candidates = [];
      for (const [cell] of component) {
        const [cx, cy] = cell.split(',').map(Number);
        if (cx === start.x && cy === start.y) continue;
        if (cx === exit.x && cy === exit.y) continue;
        if (keys.some((k) => k.x === cx && k.y === cy)) continue;
        candidates.push({ x: cx, y: cy });
      }
      if (candidates.length === 0) {
        blockedEdges.delete(key);
        continue;
      }
      const keyCell = randomPick(rng, candidates);
      usedEdgeIndex.add(idx);
      doors.push({ id: d, x1: a.x, y1: a.y, x2: b.x, y2: b.y, open: false });
      keys.push({ x: keyCell.x, y: keyCell.y, doorId: d });
      placed = true;
    }
  }

  // Traps only land where the exit and every key stay reachable while
  // stepping around all traps.
  const traps = [];
  const taken = new Set([cellKey(start.x, start.y), cellKey(exit.x, exit.y)]);
  for (const k of keys) taken.add(cellKey(k.x, k.y));
  for (let t = 0; t < def.traps; t += 1) {
    let placed = false;
    for (let attempt = 0; attempt < 40 && !placed; attempt += 1) {
      const cells = floorCells(grid, size).filter((c) => !taken.has(cellKey(c.x, c.y)));
      if (cells.length === 0) break;
      const spot = randomPick(rng, cells);
      const blockedCells = new Set(traps.map((tr) => cellKey(tr.x, tr.y)));
      blockedCells.add(cellKey(spot.x, spot.y));
      const reach = bfs(grid, size, start.x, start.y, blockedEdges, blockedCells);
      if (!reach.has(cellKey(exit.x, exit.y))) continue;
      if (keys.some((k) => !reach.has(cellKey(k.x, k.y)))) continue;
      traps.push({ x: spot.x, y: spot.y });
      taken.add(cellKey(spot.x, spot.y));
      placed = true;
    }
  }

  // Portal pads come in linked pairs; stepping on one jumps to its twin.
  // They are shortcuts only, so they never affect winnability.
  const portals = [];
  const padTaken = new Set(taken);
  for (const tr of traps) padTaken.add(cellKey(tr.x, tr.y));
  for (let p = 0; p < def.portals; p += 1) {
    const pair = [];
    for (let half = 0; half < 2; half += 1) {
      let placed = false;
      for (let attempt = 0; attempt < 40 && !placed; attempt += 1) {
        const cells = floorCells(grid, size).filter(
          (c) => !padTaken.has(cellKey(c.x, c.y)) && !isDeadEnd(grid, size, c.x, c.y),
        );
        if (cells.length === 0) break;
        const spot = randomPick(rng, cells);
        pair.push({ x: spot.x, y: spot.y, pair: p });
        padTaken.add(cellKey(spot.x, spot.y));
        placed = true;
      }
      if (!placed) break;
    }
    if (pair.length === 2) portals.push(pair[0], pair[1]);
  }

  // A portal pad on a chokepoint corridor can cut the maze in two in
  // real play (you teleport off it, never walk through it). Drop pairs
  // until the exit and every key stay reachable in the portal model.
  while (portals.length > 0) {
    const layout = { size, grid, start, exit, doors, keys, traps, portals };
    if (levelIsWinnable(layout, start)) break;
    portals.splice(portals.length - 2, 2);
  }

  // Crystal shards: small pickups that refund score and seconds.
  const shards = [];
  for (let s = 0; s < def.shards; s += 1) {
    const cells = floorCells(grid, size).filter((c) => !padTaken.has(cellKey(c.x, c.y)));
    if (cells.length === 0) break;
    const spot = randomPick(rng, cells);
    shards.push({ x: spot.x, y: spot.y });
    padTaken.add(cellKey(spot.x, spot.y));
  }

  return { size, grid, start, exit, doors, keys, traps, portals, shards };
}
