// Frostvale Maze — keyboard and mouse input.
// One file, one job: translate keys and clicks into game actions.

import { VIEW_H, VIEW_W, boardGeometry } from './render.js';

const DIRS = {
  ArrowUp: { dx: 0, dy: -1 },
  ArrowDown: { dx: 0, dy: 1 },
  ArrowLeft: { dx: -1, dy: 0 },
  ArrowRight: { dx: 1, dy: 0 },
  KeyW: { dx: 0, dy: -1 },
  KeyS: { dx: 0, dy: 1 },
  KeyA: { dx: -1, dy: 0 },
  KeyD: { dx: 1, dy: 0 },
};

export function attachInput(canvas, hooks) {
  window.addEventListener('keydown', (event) => {
    const phase = hooks.getPhase();
    if (event.code === 'Enter') {
      hooks.pressEnter();
      event.preventDefault();
      return;
    }
    if (event.code === 'KeyM') {
      hooks.toggleMute();
      return;
    }
    if (event.code === 'KeyP' || event.code === 'Escape') {
      if (phase === 'playing' || phase === 'paused') hooks.pressPause();
      return;
    }
    if (event.code === 'KeyR') {
      if (phase === 'failed') hooks.pressRetry();
      return;
    }
    if (phase !== 'playing') return;
    const dir = DIRS[event.code];
    if (dir) {
      hooks.setHeldDir(dir);
      hooks.clearWalk();
      event.preventDefault();
      return;
    }
    if (event.code === 'KeyB') {
      hooks.pressTool('pickaxe');
      return;
    }
    if (event.code === 'KeyL') {
      hooks.pressTool('prism');
      return;
    }
    if (event.code === 'KeyC') {
      hooks.pressTool('compass');
    }
  });

  window.addEventListener('keyup', (event) => {
    const dir = DIRS[event.code];
    if (!dir) return;
    const held = hooks.getHeldDir();
    if (held && held.dx === dir.dx && held.dy === dir.dy) hooks.clearHeldDir();
  });

  canvas.addEventListener('mousedown', (event) => {
    if (hooks.getPhase() !== 'playing') return;
    const world = hooks.getWorld();
    const rect = canvas.getBoundingClientRect();
    // Map the click into the 1280x800 design space: the rect is in CSS
    // pixels and the design spans the element exactly, so this holds at
    // any window size and any device pixel ratio.
    const mx = (event.clientX - rect.left) * (VIEW_W / rect.width);
    const my = (event.clientY - rect.top) * (VIEW_H / rect.height);
    const { cell, ox, oy } = boardGeometry(world);
    const tx = Math.floor((mx - ox) / cell);
    const ty = Math.floor((my - oy) / cell);
    if (tx < 0 || ty < 0 || tx >= world.layout.size || ty >= world.layout.size) return;
    hooks.clickTile(tx, ty);
  });
}
