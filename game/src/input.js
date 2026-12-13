// Thornwood Garden — keyboard and mouse: walk, tools, pause, click-to-walk.
// One file, one job: turn keys and clicks into game actions.

import { VIEW_W, VIEW_H } from './config.js';
import { boardGeometry, chipRects } from './render.js';
import { requestMove, queuePath, planPath } from './world.js';
import { usePickaxe, usePrism, useCompass } from './tools.js';
import { sfx } from './audio.js';

const KEYS = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  KeyW: [0, -1],
  KeyS: [0, 1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
};

function useTool(game, index) {
  const world = game.world;
  if (game.mode !== 'play') return;
  const result =
    index === 0 ? usePickaxe(world) : index === 1 ? usePrism(world) : useCompass(world);
  if (result.ok) sfx.tool();
  else sfx.deny();
}

// A client point on the canvas, mapped into the 1280x800 design space —
// exact at any window size or pixel ratio, because it measures the element.
function toDesign(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * VIEW_W,
    y: ((clientY - rect.top) / rect.height) * VIEW_H,
  };
}

function onKey(game, event) {
  const key = event.code;
  if (key === 'Enter' || key === 'NumpadEnter') {
    game.onEnter();
    event.preventDefault();
    return;
  }
  if (key === 'KeyM') {
    game.muted = !game.muted;
    sfx.setMuted(game.muted);
    return;
  }
  if (key === 'KeyP' || key === 'Escape') {
    game.onPauseKey();
    return;
  }
  if (game.mode !== 'play') return;
  if (key === 'KeyB') {
    useTool(game, 0);
    return;
  }
  if (key === 'KeyL') {
    useTool(game, 1);
    return;
  }
  if (key === 'KeyC') {
    useTool(game, 2);
    return;
  }
  const dir = KEYS[key];
  if (!dir) return;
  event.preventDefault();
  const world = game.world;
  world.pathQueue = [];
  if (requestMove(world, dir[0], dir[1])) sfx.step();
}

function onPointer(game, canvas, event) {
  const at = toDesign(canvas, event.clientX, event.clientY);
  if (game.mode === 'title' || game.mode === 'clear' || game.mode === 'over') {
    game.onEnter();
    return;
  }
  if (game.mode !== 'play') return;
  for (const chip of chipRects()) {
    if (at.x >= chip.x && at.x <= chip.x + chip.w && at.y >= chip.y && at.y <= chip.y + chip.h) {
      useTool(game, chip.index);
      return;
    }
  }
  const world = game.world;
  const geom = boardGeometry(world.level);
  const tx = Math.floor((at.x - geom.x) / geom.tile);
  const ty = Math.floor((at.y - geom.y) / geom.tile);
  if (tx < 0 || ty < 0 || tx >= world.level.size || ty >= world.level.size) return;
  if (tx === world.player.x && ty === world.player.y) return;
  const path = planPath(world, { x: tx, y: ty }, true);
  if (path && path.length > 0) {
    queuePath(world, path);
    sfx.step();
  } else {
    sfx.deny();
  }
}

export function attachInput(canvas, game) {
  window.addEventListener('keydown', (event) => onKey(game, event));
  canvas.addEventListener('pointerdown', (event) => onPointer(game, canvas, event));
}
