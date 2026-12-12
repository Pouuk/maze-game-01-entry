// Frostvale Maze — the player: position, hearts and tool pouch.
// One file, one job: everything the player carries and where they stand.

import { START_HEARTS } from './config.js';

export function createPlayer(x, y) {
  return {
    x,
    y,
    // Render position, eased toward the grid cell each frame.
    rx: x,
    ry: y,
    facing: { dx: 1, dy: 0 },
    hearts: START_HEARTS,
    inv: { pickaxe: 1, keys: 0, prisms: 1, compasses: 1 },
  };
}

export function giveItem(player, kind, amount) {
  if (kind === 'pickaxe') player.inv.pickaxe += amount;
  if (kind === 'key') player.inv.keys += amount;
  if (kind === 'prism') player.inv.prisms += amount;
  if (kind === 'compass') player.inv.compasses += amount;
}

export function hurtPlayer(player) {
  player.hearts = Math.max(0, player.hearts - 1);
  return player.hearts;
}

export function healPlayer(player, amount) {
  player.hearts = Math.min(5, player.hearts + amount);
  return player.hearts;
}
