// Frostvale Maze — bootstrap and game loop.
// One file, one job: own the phase machine (title, playing, paused,
// clear, failed, won) and drive one frame after another.

import { LEVELS } from './config.js';
import { createWorld, queueWalk, stepWorld, tryStep } from './world.js';
import { useCompass, usePickaxe, usePrism } from './tools.js';
import { VIEW_H, VIEW_W, drawGame } from './render.js';
import { attachInput } from './input.js';
import { isMuted, playSound, setMuted } from './audio.js';
import { buildShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number(params.get('seed') || '7');

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

// Responsive fit: the game always draws in its 1280x800 design space.
// The canvas element takes the largest 16:10 box that fits the window,
// letterboxed on the navy page background, with a backing store scaled by
// the device pixel ratio (capped at 2) so it stays sharp on dense screens.
const DPR_CAP = 2;

function fitCanvas() {
  const fit = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  const cssW = Math.max(1, Math.floor(VIEW_W * fit));
  const cssH = Math.max(1, Math.floor(VIEW_H * fit));
  const dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
  canvas.style.width = `${cssW}px`;
  canvas.style.height = `${cssH}px`;
  const pxW = Math.round(cssW * dpr);
  const pxH = Math.round(cssH * dpr);
  if (canvas.width !== pxW || canvas.height !== pxH) {
    canvas.width = pxW;
    canvas.height = pxH;
  }
}

// Draw one frame: map the design space exactly onto the backing store,
// so a 1280x800 window renders pixel-identical to the fixed canvas.
function drawScene(world, phase, time) {
  ctx.setTransform(canvas.width / VIEW_W, 0, 0, canvas.height / VIEW_H, 0, 0);
  drawGame(ctx, { world, phase, time });
}

fitCanvas();

const app = {
  world: null,
  phase: 'title',
  time: 0,
  seedBase: (Date.now() % 90000) + 11,
  scoreAtLevelStart: 0,
};

function startLevel(index, carryScore, carryHearts) {
  const seed = app.seedBase + index * 101;
  app.world = createWorld(index, LEVELS[index], seed, true);
  app.world.score = carryScore;
  app.world.player.hearts = carryHearts;
  app.scoreAtLevelStart = carryScore;
  app.phase = 'playing';
}

function beginGame() {
  app.seedBase = (Date.now() % 90000) + 11;
  startLevel(0, 0, 3);
}

function nextAfterClear() {
  const world = app.world;
  const nextIndex = world.levelIndex + 1;
  if (nextIndex >= LEVELS.length) {
    app.phase = 'won';
    return;
  }
  const hearts = Math.min(5, world.player.hearts + 1);
  startLevel(nextIndex, world.score, hearts);
}

function drainEvents() {
  for (const name of app.world.events) playSound(name);
  app.world.events.length = 0;
}

const hooks = {
  getPhase: () => app.phase,
  getWorld: () => app.world,
  getHeldDir: () => app.world.heldDir,
  setHeldDir: (dir) => {
    app.world.heldDir = dir;
  },
  clearHeldDir: () => {
    app.world.heldDir = null;
  },
  clearWalk: () => {
    app.world.walkPath = [];
  },
  clickTile: (tx, ty) => {
    const world = app.world;
    const player = world.player;
    const dx = tx - player.x;
    const dy = ty - player.y;
    if (Math.abs(dx) + Math.abs(dy) === 1 && world.layout.grid[ty][tx] === 1) {
      usePickaxe(world, tx, ty);
      return;
    }
    queueWalk(world, tx, ty);
  },
  pressEnter: () => {
    if (app.phase === 'title') {
      beginGame();
    } else if (app.phase === 'clear') {
      nextAfterClear();
    } else if (app.phase === 'won') {
      beginGame();
    }
  },
  pressPause: () => {
    if (app.phase === 'playing') app.phase = 'paused';
    else if (app.phase === 'paused') app.phase = 'playing';
  },
  pressRetry: () => {
    startLevel(app.world.levelIndex, app.scoreAtLevelStart, 3);
  },
  pressTool: (tool) => {
    if (app.phase !== 'playing') return;
    const world = app.world;
    if (tool === 'pickaxe') {
      const target = {
        x: world.player.x + world.player.facing.dx,
        y: world.player.y + world.player.facing.dy,
      };
      usePickaxe(world, target.x, target.y);
    } else if (tool === 'prism') {
      usePrism(world);
    } else if (tool === 'compass') {
      useCompass(world);
    }
  },
  toggleMute: () => setMuted(!isMuted()),
};

if (shotName) {
  // Screenshot mode: one fixed frame, no loop, no sound.
  const scene = buildShot(shotName, seedParam);
  app.world = scene.world;
  app.phase = scene.phase;
  drawScene(scene.world, scene.phase, 0);
  document.title = `Frostvale Maze — shot ${shotName}`;
  window.addEventListener('resize', () => {
    fitCanvas();
    drawScene(scene.world, scene.phase, 0);
  });
} else {
  app.world = createWorld(0, LEVELS[0], app.seedBase, true);
  app.phase = 'title';
  attachInput(canvas, hooks);
  window.addEventListener('resize', fitCanvas);
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(100, now - last);
    last = now;
    app.time += dt;
    if (app.phase === 'playing') {
      stepWorld(app.world, dt);
      if (app.world.status === 'clear') app.phase = 'clear';
      else if (app.world.status === 'failed') app.phase = 'failed';
    }
    drainEvents();
    drawScene(app.world, app.phase, app.time);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
