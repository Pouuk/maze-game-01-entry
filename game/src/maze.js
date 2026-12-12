// The maze itself: a perfect maze grown by recursive backtracking, then loosened with a
// few loops so a wrong turn is a detour instead of a life sentence. Everything placed in it
// (exit, doors, keys, traps, tools, embers) is picked from floor cells the player can reach,
// and every key lands on the start side of the door it opens.

export const WALL = 0;
export const FLOOR = 1;

const DIRS = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
];

export function keyOf(x, y) {
  return `${x},${y}`;
}

/** Breadth-first distances from `from`, over floor cells; `blocked` cells are never entered. */
export function bfsDistances(maze, from, blocked) {
  const dist = new Map();
  const queue = [from];
  dist.set(keyOf(from.x, from.y), 0);
  for (let head = 0; head < queue.length; head += 1) {
    const cell = queue[head];
    const d = dist.get(keyOf(cell.x, cell.y));
    for (const dir of DIRS) {
      const next = { x: cell.x + dir.x, y: cell.y + dir.y };
      if (next.x < 0 || next.y < 0 || next.x >= maze.size || next.y >= maze.size) continue;
      if (maze.at(next.x, next.y) !== FLOOR) continue;
      if (blocked && blocked.has(keyOf(next.x, next.y))) continue;
      if (dist.has(keyOf(next.x, next.y))) continue;
      dist.set(keyOf(next.x, next.y), d + 1);
      queue.push(next);
    }
  }
  return dist;
}

/** The shortest walk from `from` to `to` over floor cells, as a list of cells (to excluded). */
export function bfsPath(maze, from, to, blocked) {
  const prev = new Map();
  const queue = [from];
  prev.set(keyOf(from.x, from.y), null);
  for (let head = 0; head < queue.length; head += 1) {
    const cell = queue[head];
    if (cell.x === to.x && cell.y === to.y) break;
    for (const dir of DIRS) {
      const next = { x: cell.x + dir.x, y: cell.y + dir.y };
      if (next.x < 0 || next.y < 0 || next.x >= maze.size || next.y >= maze.size) continue;
      if (maze.at(next.x, next.y) !== FLOOR) continue;
      if (blocked && blocked.has(keyOf(next.x, next.y))) continue;
      if (prev.has(keyOf(next.x, next.y))) continue;
      prev.set(keyOf(next.x, next.y), cell);
      queue.push(next);
    }
  }
  if (!prev.has(keyOf(to.x, to.y))) return [];
  const path = [];
  let cell = to;
  while (cell !== null && !(cell.x === from.x && cell.y === from.y)) {
    path.unshift(cell);
    cell = prev.get(keyOf(cell.x, cell.y));
  }
  return path;
}

/** A floor cell with exactly one floor neighbour: a dead end, where a wrong turn costs time. */
export function isDeadEnd(maze, x, y) {
  if (maze.at(x, y) !== FLOOR) return false;
  let open = 0;
  for (const dir of DIRS) {
    if (maze.at(x + dir.x, y + dir.y) === FLOOR) open += 1;
  }
  return open === 1;
}

export function createMaze(random, level) {
  const size = level.size;
  const grid = new Uint8Array(size * size);
  const at = (x, y) => (x < 0 || y < 0 || x >= size || y >= size ? WALL : grid[y * size + x]);
  const set = (x, y, value) => {
    grid[y * size + x] = value;
  };

  // Recursive backtracker on the odd lattice: carve passages two cells at a time.
  const stack = [{ x: 1, y: 1 }];
  set(1, 1, FLOOR);
  while (stack.length > 0) {
    const cell = stack[stack.length - 1];
    const options = [];
    for (const dir of DIRS) {
      const nx = cell.x + dir.x * 2;
      const ny = cell.y + dir.y * 2;
      if (nx > 0 && ny > 0 && nx < size - 1 && ny < size - 1 && at(nx, ny) === WALL) {
        options.push(dir);
      }
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const dir = random.pick(options);
    set(cell.x + dir.x, cell.y + dir.y, FLOOR);
    set(cell.x + dir.x * 2, cell.y + dir.y * 2, FLOOR);
    stack.push({ x: cell.x + dir.x * 2, y: cell.y + dir.y * 2 });
  }

  // Open a few loops: knock out walls between two floor cells so the maze breathes.
  const loops = Math.floor((size * size) / 90);
  for (let i = 0; i < loops; i += 1) {
    const x = 1 + random.int(size - 2);
    const y = 1 + random.int(size - 2);
    if (at(x, y) !== WALL) continue;
    const horizontal = at(x - 1, y) === FLOOR && at(x + 1, y) === FLOOR;
    const vertical = at(x, y - 1) === FLOOR && at(x, y + 1) === FLOOR;
    if (horizontal !== vertical) set(x, y, FLOOR);
  }

  const maze = {
    size,
    at,
    set,
    start: { x: 1, y: 1 },
    exit: { x: size - 2, y: size - 2 },
    doors: new Map(),
    keys: new Set(),
    traps: new Set(),
    embers: new Set(),
    pickups: new Map(),
  };

  const fromStart = bfsDistances(maze, maze.start, null);
  const far = (cell) => fromStart.get(keyOf(cell.x, cell.y)) ?? 0;
  const freeFloor = () => {
    const cells = [];
    for (let y = 1; y < size - 1; y += 1) {
      for (let x = 1; x < size - 1; x += 1) {
        if (at(x, y) === FLOOR) cells.push({ x, y });
      }
    }
    return random.shuffle(cells);
  };
  const taken = new Set([keyOf(1, 1), keyOf(size - 2, size - 2)]);
  const claim = (cells, minDist) => {
    for (const cell of cells) {
      const k = keyOf(cell.x, cell.y);
      if (taken.has(k)) continue;
      if (far(cell) < minDist) continue;
      taken.add(k);
      return cell;
    }
    return null;
  };

  // Locked doors first, then a key for each on the start side of every door so far.
  const doorCells = new Set();
  for (let i = 0; i < level.doors; i += 1) {
    const cell = claim(freeFloor(), 6);
    if (cell === null) break;
    maze.doors.set(keyOf(cell.x, cell.y), { x: cell.x, y: cell.y, locked: true });
    doorCells.add(keyOf(cell.x, cell.y));
    const reachable = bfsDistances(maze, maze.start, doorCells);
    const spots = [];
    for (const [k, d] of reachable) {
      if (d >= 4 && !taken.has(k)) spots.push(k);
    }
    if (spots.length === 0) {
      maze.doors.delete(keyOf(cell.x, cell.y));
      doorCells.delete(keyOf(cell.x, cell.y));
      taken.delete(keyOf(cell.x, cell.y));
      continue;
    }
    const spot = random.pick(spots);
    maze.keys.add(spot);
    taken.add(spot);
  }

  // Traps sit where a careless step finds them, never where they block the way: each
  // trap is only placed if the exit and every key stay reachable from the start with
  // all traps avoided (doors count as open here — the keeper opens them with a key).
  // A careful keeper can always walk a whole run without touching a spike.
  for (let i = 0; i < level.traps; i += 1) {
    const cells = freeFloor();
    let placed = false;
    for (const cell of cells) {
      const k = keyOf(cell.x, cell.y);
      if (taken.has(k)) continue;
      if (far(cell) < 5) continue;
      const blocked = new Set([...maze.traps, k]);
      const reach = bfsDistances(maze, maze.start, blocked);
      if (!reach.has(keyOf(maze.exit.x, maze.exit.y))) continue;
      let keysCutOff = false;
      for (const key of maze.keys) {
        if (!reach.has(key)) {
          keysCutOff = true;
          break;
        }
      }
      if (keysCutOff) continue;
      maze.traps.add(k);
      taken.add(k);
      placed = true;
      break;
    }
    if (!placed) break;
  }
  for (let i = 0; i < level.embers; i += 1) {
    const cell = claim(freeFloor(), 3);
    if (cell !== null) maze.embers.add(keyOf(cell.x, cell.y));
  }
  const pickupKinds = [
    ...Array(level.bombs).fill('bomb'),
    ...Array(level.oils).fill('oil'),
    ...Array(level.compasses).fill('compass'),
  ];
  for (const kind of pickupKinds) {
    const cell = claim(freeFloor(), 4);
    if (cell !== null) maze.pickups.set(keyOf(cell.x, cell.y), kind);
  }

  return maze;
}
