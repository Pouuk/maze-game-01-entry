// The lantern keeper: where they stand, where they are sliding to, and what they carry.
// Movement is one cell at a time with a short slide, so the maze stays readable and a bump
// into a wall is a clear, instant answer.

import { MOVE_SECONDS } from './config.js';
import { createInventory } from './tools.js';

export function createPlayer(start) {
  return {
    x: start.x,
    y: start.y,
    // Render position in cell units; eases toward the cell during a slide.
    rx: start.x,
    ry: start.y,
    fromX: start.x,
    fromY: start.y,
    moving: false,
    moveT: 0,
    facing: { x: 1, y: 0 },
    hearts: 3,
    inventory: createInventory(),
    oilLeft: 0,
    compassLeft: 0,
    invulnerable: 0,
    steps: 0,
  };
}

/** Begin sliding to the next cell; returns false when already sliding. */
export function beginMove(player, to) {
  if (player.moving) return false;
  player.fromX = player.x;
  player.fromY = player.y;
  player.x = to.x;
  player.y = to.y;
  player.facing = { x: to.x - player.fromX, y: to.y - player.fromY };
  player.moving = true;
  player.moveT = 0;
  player.steps += 1;
  return true;
}

/** Advance the slide by `dt` seconds; snaps home when it lands. */
export function advanceMove(player, dt) {
  if (!player.moving) return;
  player.moveT += dt / MOVE_SECONDS;
  const t = Math.min(player.moveT, 1);
  // Ease out: fast off the mark, gentle on arrival.
  const eased = 1 - (1 - t) * (1 - t);
  player.rx = player.fromX + (player.x - player.fromX) * eased;
  player.ry = player.fromY + (player.y - player.fromY) * eased;
  if (player.moveT >= 1) {
    player.moving = false;
    player.rx = player.x;
    player.ry = player.y;
  }
}

/** The light radius right now: wider while oil burns. */
export function lightRadius(player, base, oilBase) {
  return player.oilLeft > 0 ? oilBase : base;
}
