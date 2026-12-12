// Frostvale Maze — level table, palette and tuning constants.
// One file, one job: every number the game balances on lives here.

export const LEVELS = [
  { size: 11, time: 150, traps: 2, doors: 0, portals: 1, shards: 4 },
  { size: 15, time: 180, traps: 4, doors: 1, portals: 1, shards: 5 },
  { size: 19, time: 210, traps: 6, doors: 2, portals: 2, shards: 6 },
  { size: 23, time: 240, traps: 8, doors: 3, portals: 2, shards: 7 },
  { size: 27, time: 300, traps: 10, doors: 4, portals: 3, shards: 8 },
];

export const STEP_MS = 130; // eased slide per step, in milliseconds
export const VIEW_RADIUS = 5; // fog-of-war light radius, in cells
export const PRISM_RADIUS = 7; // light radius while a prism burns
export const PRISM_SECONDS = 20; // how long a prism burns
export const COMPASS_SECONDS = 12; // how long the compass needle points
export const DEAD_END_PENALTY_SECONDS = 3; // first visit to a dead end
export const TRAP_TIME_SECONDS = 5; // seconds a spike trap steals
export const SHARD_SCORE = 50; // points per crystal shard
export const SHARD_TIME_SECONDS = 3; // seconds a shard refunds
export const CLEAR_TIME_MULTIPLIER = 10; // time-left bonus per second
export const CLEAR_HEART_BONUS = 100; // bonus per heart left on clear
export const START_HEARTS = 3;

// Frost palette: cold navy and ice blue everywhere, one warm gold exit
// so the way out is findable at a glance on every screen.
export const PALETTE = {
  page: '#050b14',
  panel: '#0a1628',
  panelEdge: '#1e3a5f',
  hudText: '#e0f2fe',
  hudDim: '#7dd3fc',
  floorLit: '#1d4e6e',
  floorSeen: '#12324a',
  floorDark: '#050b14',
  wall: '#7dd3fc',
  wallTop: '#e0f2fe',
  wallSide: '#38bdf8',
  wallDark: '#155e75',
  grid: '#0e2a44',
  player: '#fb923c',
  playerEdge: '#fff7ed',
  exit: '#facc15',
  exitCore: '#fef9c3',
  trap: '#ef4444',
  trapDark: '#7f1d1d',
  door: '#a78bfa',
  doorEdge: '#ede9fe',
  key: '#fbbf24',
  shard: '#67e8f9',
  portal: ['#22d3ee', '#e879f9', '#4ade80'],
  pickaxe: '#cbd5e1',
  compass: '#4ade80',
  prism: '#22d3ee',
  wisp: '#c4b5fd',
  floaterGood: '#4ade80',
  floaterBad: '#f87171',
  title: '#e0f2fe',
  accent: '#facc15',
};

export const TOOL_INFO = {
  pickaxe: { name: 'Pickaxe', key: 'B', color: PALETTE.pickaxe },
  key: { name: 'Crystal Key', key: 'K', color: PALETTE.key },
  prism: { name: 'Prism', key: 'L', color: PALETTE.prism },
  compass: { name: 'Compass', key: 'C', color: PALETTE.compass },
};
