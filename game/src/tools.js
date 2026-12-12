// Frostvale Maze — tools: pickaxe, crystal key, prism, compass.
// One file, one job: what each tool does to the world when it is used.

import { COMPASS_SECONDS, PRISM_SECONDS } from './config.js';
import { cellKey, edgeKey } from './maze.js';

export function doorOnEdge(world, x1, y1, x2, y2) {
  const key = edgeKey(x1, y1, x2, y2);
  for (const door of world.layout.doors) {
    if (edgeKey(door.x1, door.y1, door.x2, door.y2) === key) return door;
  }
  return null;
}

export function openDoor(world, door) {
  if (world.player.inv.keys <= 0) {
    world.events.push('deny');
    world.floaters.push({
      x: world.player.x,
      y: world.player.y,
      text: 'Locked — find a crystal key',
      color: '#f87171',
      t: 0,
    });
    return false;
  }
  world.player.inv.keys -= 1;
  door.open = true;
  world.stats.doorsOpened += 1;
  world.events.push('door');
  world.floaters.push({
    x: door.x1,
    y: door.y1,
    text: 'Door unlocked',
    color: '#4ade80',
    t: 0,
  });
  return true;
}

// Blast the wall the player faces (or the named adjacent cell) into floor.
export function usePickaxe(world, tx, ty) {
  const player = world.player;
  if (player.inv.pickaxe <= 0) {
    world.events.push('deny');
    world.floaters.push({ x: player.x, y: player.y, text: 'No pickaxe left', color: '#f87171', t: 0 });
    return false;
  }
  const dx = tx - player.x;
  const dy = ty - player.y;
  if (Math.abs(dx) + Math.abs(dy) !== 1) return false;
  if (tx < 0 || ty < 0 || tx >= world.layout.size || ty >= world.layout.size) return false;
  if (world.layout.grid[ty][tx] !== 1) return false;
  if (tx === 0 || ty === 0 || tx === world.layout.size - 1 || ty === world.layout.size - 1) return false;
  world.layout.grid[ty][tx] = 0;
  player.inv.pickaxe -= 1;
  world.explored.add(cellKey(tx, ty));
  world.events.push('blast');
  world.floaters.push({ x: tx, y: ty, text: 'Wall shattered!', color: '#67e8f9', t: 0 });
  return true;
}

// A prism burns bright and widens the light for a while.
export function usePrism(world) {
  const player = world.player;
  if (player.inv.prisms <= 0) {
    world.events.push('deny');
    world.floaters.push({ x: player.x, y: player.y, text: 'No prism left', color: '#f87171', t: 0 });
    return false;
  }
  player.inv.prisms -= 1;
  world.prismUntil = world.now + PRISM_SECONDS * 1000;
  world.events.push('prism');
  world.floaters.push({ x: player.x, y: player.y, text: 'Light widens!', color: '#22d3ee', t: 0 });
  return true;
}

// A compass needle points at the exit for a while.
export function useCompass(world) {
  const player = world.player;
  if (player.inv.compasses <= 0) {
    world.events.push('deny');
    world.floaters.push({ x: player.x, y: player.y, text: 'No compass left', color: '#f87171', t: 0 });
    return false;
  }
  player.inv.compasses -= 1;
  world.compassUntil = world.now + COMPASS_SECONDS * 1000;
  world.events.push('compass');
  world.floaters.push({ x: player.x, y: player.y, text: 'Needle points to the exit', color: '#4ade80', t: 0 });
  return true;
}
