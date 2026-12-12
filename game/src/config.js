// Every tuning number and colour in one place. The playfield is a fixed 1280x800 logical
// area; the renderer scales it to the window, so no rule below depends on screen size.

export const FIELD = { width: 1280, height: 800 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seconds one grid step of smooth movement takes. */
export const MOVE_SECONDS = 0.13;

/** Hearts the lantern keeper starts each run with. */
export const HEARTS = 3;

/** One level's shape: maze size (odd), seconds on the clock, and what hides inside it. */
export const LEVELS = [
  { size: 11, seconds: 150, traps: 2, doors: 0, bombs: 1, oils: 1, compasses: 0, embers: 8 },
  { size: 15, seconds: 180, traps: 4, doors: 1, bombs: 2, oils: 1, compasses: 1, embers: 10 },
  { size: 19, seconds: 210, traps: 6, doors: 2, bombs: 2, oils: 2, compasses: 1, embers: 12 },
  { size: 23, seconds: 240, traps: 8, doors: 3, bombs: 3, oils: 2, compasses: 1, embers: 14 },
  { size: 27, seconds: 300, traps: 10, doors: 4, bombs: 3, oils: 3, compasses: 2, embers: 16 },
];

/** What a wrong turn costs, in seconds and in hearts. */
export const COST = {
  trapHearts: 1,
  trapSeconds: 5,
  deadEndSeconds: 3,
  emberSeconds: 3,
  emberScore: 50,
  heartBonus: 100,
};

/** How far the lantern reaches, in cells; oil widens it for a while. */
export const LIGHT = { radius: 5, oilRadius: 7, oilSeconds: 20, compassSeconds: 12 };

export const PALETTE = {
  backdrop: '#0d1320',
  panel: '#131c2e',
  panelEdge: '#26334d',
  floor: '#1d2839',
  floorSeen: '#1c2942',
  floorDark: '#0a0e17',
  wall: '#3d5a80',
  wallTop: '#5b7fa6',
  wallEdge: '#22344f',
  text: '#eef1f5',
  muted: '#8b93a3',
  gold: '#f2c94c',
  ember: '#ffb454',
  player: '#ffd97a',
  playerRing: '#f2c94c',
  exit: '#34d399',
  exitGlow: '#6ee7b7',
  trap: '#e5534b',
  door: '#9b7ede',
  key: '#7dd3fc',
  bomb: '#f97316',
  compass: '#a5b4fc',
  heart: '#f87171',
  heartEmpty: '#3a4356',
  deadEnd: '#7c6aa8',
  pathHint: '#f2c94c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** The maze cell size is picked at draw time so the whole maze fits the board. */
export const BOARD = { x: 24, y: 76, size: 700 };
export const PANEL = { x: 748, y: 76, width: 508, height: 700 };

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'lumen-labyrinth.best';
