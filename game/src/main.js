// Thornwood Garden — bootstrap: canvas, game loop, screens, responsive fit.
// One file, one job: wire the modules together and run the game.

import { VIEW_W, VIEW_H } from './config.js';
import { createWorld, update } from './world.js';
import { renderGame } from './render.js';
import { attachInput } from './input.js';
import { applyShot } from './shots.js';
import { sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '7');
const shot = params.get('shot');

const game = {
  world: createWorld(seed, 0),
  mode: 'title',
  muted: false,
  shotMode: false,
  totalScore: 0,
  onEnter() {
    if (this.mode === 'title') {
      this.world = createWorld(seed, 0);
      this.totalScore = 0;
      this.mode = 'play';
      sfx.tool();
    } else if (this.mode === 'clear') {
      if (this.world.levelIndex >= 4) {
        this.world = createWorld(seed, 0);
        this.totalScore = 0;
        this.mode = 'title';
      } else {
        const next = this.world.levelIndex + 1;
        const score = this.world.score;
        this.world = createWorld(seed, next, score);
        this.mode = 'play';
        sfx.tool();
      }
    } else if (this.mode === 'over') {
      const level = this.world.levelIndex;
      const score = this.totalScore;
      this.world = createWorld(seed, level, score);
      this.mode = 'play';
      sfx.tool();
    }
  },
  onPauseKey() {
    if (this.mode === 'play') this.mode = 'pause';
    else if (this.mode === 'pause') this.mode = 'play';
  },
};

if (shot) {
  game.mode = applyShot(game, shot, seed);
} else {
  game.mode = 'title';
}

// The game draws in its 1280x800 design space; the element takes the
// largest 16:10 box that fits the window, letterboxed on the page, with a
// backing store scaled by the device pixel ratio (capped at 2) so it stays
// sharp. Clicks map through the element's own rectangle, so they stay exact.
function fitCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const availW = window.innerWidth;
  const availH = window.innerHeight;
  const scale = Math.min(availW / VIEW_W, availH / VIEW_H);
  const cssW = Math.floor(VIEW_W * scale);
  const cssH = Math.floor(VIEW_H * scale);
  canvas.style.width = `${cssW}px`;
  canvas.style.height = `${cssH}px`;
  canvas.width = Math.max(1, Math.round(cssW * dpr));
  canvas.height = Math.max(1, Math.round(cssH * dpr));
  ctx.setTransform(canvas.width / VIEW_W, 0, 0, canvas.height / VIEW_H, 0, 0);
}

window.addEventListener('resize', () => {
  fitCanvas();
  renderGame(ctx, game);
});

attachInput(canvas, game);
fitCanvas();

let last = performance.now();
let clearSoundPlayed = false;
let overSoundPlayed = false;

function frame(now) {
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  if (game.mode === 'play') {
    const before = game.world.state;
    update(game.world, dt);
    if (game.world.state === 'clear' && before === 'playing') {
      game.mode = 'clear';
      game.totalScore = game.world.score;
      if (!clearSoundPlayed) {
        sfx.clear();
        clearSoundPlayed = true;
      }
      overSoundPlayed = false;
    } else if (game.world.state === 'over' && before === 'playing') {
      game.mode = 'over';
      if (!overSoundPlayed) {
        sfx.over();
        overSoundPlayed = true;
      }
      clearSoundPlayed = false;
    }
  }
  renderGame(ctx, game);
  requestAnimationFrame(frame);
}

if (shot) {
  // A staged shot renders once, exactly as staged, and stays still.
  renderGame(ctx, game);
} else {
  requestAnimationFrame(frame);
}
