// Thornwood Garden — configuration: levels, timers, costs, palette, layout.
// One file, one job: every number the game tunes lives here, nowhere else.

export const VIEW_W = 1280;
export const VIEW_H = 800;

export const GAME_NAME = 'Thornwood Garden';
export const GAME_TAGLINE = 'A living hedge maze';

// Five levels, each harder for a reason: the maze grows, the clock tightens,
// and more traps, locked doors, mushroom rings and wardens appear.
export const LEVELS = [
  { size: 11, time: 150, traps: 2, doors: 0, portals: 1, wardens: 1 },
  { size: 15, time: 180, traps: 4, doors: 1, portals: 1, wardens: 1 },
  { size: 19, time: 220, traps: 6, doors: 2, portals: 2, wardens: 2 },
  { size: 23, time: 260, traps: 8, doors: 3, portals: 2, wardens: 2 },
  { size: 27, time: 300, traps: 10, doors: 4, portals: 3, wardens: 3 },
];

// Tools in the pouch at the start of a level (pickaxes grow with the level).
export function toolStart(levelIndex) {
  return {
    pickaxes: 1 + Math.floor(levelIndex / 2),
    prisms: 1,
    compasses: 1,
  };
}

export const LIGHT_RADIUS = 5; // lantern tiles of light around the player
export const PRISM_RADIUS = 7; // light radius while a prism burns
export const PRISM_MS = 20000; // a prism burns for 20 seconds
export const COMPASS_MS = 12000; // a compass points at the exit for 12 seconds
export const WARDEN_STEP_MS = 700; // a warden walks one tile every 700 ms
export const PLAYER_STEP_MS = 170; // the player walks one tile every 170 ms
export const INVULN_MS = 2000; // grace after a warden catches you
export const PORTAL_COOLDOWN_MS = 500; // no re-teleport for half a second

export const COSTS = {
  trapHearts: 1,
  trapSeconds: 5,
  deadEndSeconds: 3,
  shardScore: 50,
  shardSeconds: 3,
  wardenHearts: 1,
  wardenSeconds: 5,
  clearPerSecond: 10,
  clearPerHeart: 100,
};

export const PALETTE = {
  page: '#12291a',
  panel: '#f7f1e3',
  panelEdge: '#d8c9a3',
  hudBar: '#1e4d2b',
  hudText: '#f7f1e3',
  hudAccent: '#e8b64c',
  floorA: '#f2e7d0',
  floorB: '#e9dcbd',
  floorLine: '#dccfa8',
  hedge: '#1e4d2b',
  hedgeTop: '#3a7d44',
  hedgeLeaf: '#57a05a',
  hedgeDark: '#143522',
  exitGold: '#d4a017',
  exitGlow: '#ffe08a',
  exitDark: '#8a6508',
  playerBody: '#2a7f6f',
  playerHat: '#d9b36c',
  playerFace: '#f2d7b6',
  wardenBody: '#8a8f98',
  wardenMoss: '#5c8a4a',
  wardenEye: '#ffb347',
  blossom: '#e87ea1',
  blossomCore: '#fff3c4',
  thorn: '#7a2e3a',
  thornSpike: '#4a1a22',
  portalRing: '#e07b39',
  portalCap: '#f08c3c',
  portalDot: '#fff3e0',
  doorWood: '#7a5230',
  doorDark: '#5a3a20',
  keyGold: '#e8b64c',
  fog: 'rgba(8, 20, 12, 0.93)',
  textDark: '#2b2416',
  textMuted: '#6b5d43',
  danger: '#c0392b',
};

// Board area (left) and side panel (right) inside the 1280x800 design space.
export const BOARD = { x: 24, y: 80, w: 856, h: 696 };
export const PANEL = {
  x: 896,
  y: 80,
  w: 360,
  h: 696,
  minimap: { x: 916, y: 100, size: 300 },
  chips: { x: 916, y: 428, w: 320, h: 42, gap: 10 },
  legend: { x: 916, y: 584 },
};
