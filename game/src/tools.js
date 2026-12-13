// Thornwood Garden — the tools: pickaxe, prism and compass.
// One file, one job: what each tool does, what it costs, and when it refuses.

import { PRISM_MS, COMPASS_MS, PRISM_RADIUS, LIGHT_RADIUS } from './config.js';
import { isFloorCell } from './maze.js';

// Blast the hedge in the direction the gardener faces. A blasted hedge only
// ever opens new ground, so it can never strand the exit.
export function usePickaxe(world) {
  const player = world.player;
  if (player.pickaxes <= 0) return { ok: false, why: 'No pickaxes left' };
  const tx = player.x + player.facing.x;
  const ty = player.y + player.facing.y;
  if (tx < 0 || ty < 0 || tx >= world.level.size || ty >= world.level.size) {
    return { ok: false, why: 'Nothing to blast there' };
  }
  if (isFloorCell(world.level, tx, ty)) return { ok: false, why: 'That is open ground' };
  world.level.grid[ty * world.level.size + tx] = 0;
  player.pickaxes -= 1;
  world.blasted.add(`${tx},${ty}`);
  return { ok: true, why: 'Hedge blasted open' };
}

// Burn a prism: the light widens for twenty seconds.
export function usePrism(world) {
  const player = world.player;
  if (player.prisms <= 0) return { ok: false, why: 'No prisms left' };
  if (world.timeMs < player.prismUntil) return { ok: false, why: 'A prism is already burning' };
  player.prisms -= 1;
  player.prismUntil = world.timeMs + PRISM_MS;
  return { ok: true, why: 'Prism burning: wide light' };
}

// Read a compass: a gold arrow points at the gate for twelve seconds.
export function useCompass(world) {
  const player = world.player;
  if (player.compasses <= 0) return { ok: false, why: 'No compasses left' };
  if (world.timeMs < player.compassUntil) return { ok: false, why: 'The compass already points' };
  player.compasses -= 1;
  player.compassUntil = world.timeMs + COMPASS_MS;
  return { ok: true, why: 'Compass points at the gate' };
}

export function lightRadius(world) {
  return world.timeMs < world.player.prismUntil ? PRISM_RADIUS : LIGHT_RADIUS;
}
