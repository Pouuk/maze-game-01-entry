// Thornwood Garden — the gardener: position, hearts and the tool pouch.
// One file, one job: what the player is, where they stand, and how they walk.

import { toolStart } from './config.js';

export function createPlayer(levelIndex, start) {
  const tools = toolStart(levelIndex);
  return {
    x: start.x,
    y: start.y,
    px: start.x,
    py: start.y,
    tx: start.x,
    ty: start.y,
    moving: false,
    hearts: 3,
    maxHearts: 5,
    keys: 0,
    pickaxes: tools.pickaxes,
    prisms: tools.prisms,
    compasses: tools.compasses,
    facing: { x: 1, y: 0 },
    invulnerableUntil: 0,
    prismUntil: 0,
    compassUntil: 0,
    portalCooldownUntil: 0,
  };
}

// Walk the player toward their target tile, one smooth step at a time.
// Returns true the moment the player arrives on the target tile.
export function stepPlayer(player, dt, cellsPerSecond) {
  if (!player.moving) return false;
  const dx = player.tx - player.px;
  const dy = player.ty - player.py;
  const dist = Math.hypot(dx, dy);
  const step = cellsPerSecond * dt;
  if (dist <= step) {
    player.px = player.tx;
    player.py = player.ty;
    player.x = player.tx;
    player.y = player.ty;
    player.moving = false;
    return true;
  }
  player.px += (dx / dist) * step;
  player.py += (dy / dist) * step;
  return false;
}

// Send the player back to the entrance, on foot from wherever they stand.
export function sendHome(player, start) {
  player.x = start.x;
  player.y = start.y;
  player.px = start.x;
  player.py = start.y;
  player.tx = start.x;
  player.ty = start.y;
  player.moving = false;
}
