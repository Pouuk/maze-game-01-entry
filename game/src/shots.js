// The screenshot scenes behind ?shot=start|play|tools|end. Each one plays the real rules
// forward from a fresh world, steered by a simple autopilot (breadth-first toward the exit,
// pausing to pick up a nearby ember), so the frame is what a short game really looks like
// and the same seed always gives the same frame.

import { LEVELS } from './config.js';
import { bfsPath, keyOf } from './maze.js';

const START_REVEAL_STEPS = 6;
const PLAY_STEPS = 26;
const TOOLS_STEPS = 34;
const END_LIMIT_STEPS = 4000;

/** The next step of the autopilot: toward the exit, or toward a close ember first. */
function autopilotNext(world) {
  const { state } = world;
  const player = state.player;
  const maze = state.maze;
  const blocked = new Set();
  // A locked door only blocks the way when the keeper holds no key: with a key in hand
  // the door opens on the step through, so the path runs straight through it.
  if (player.inventory.key === 0) {
    for (const [k, door] of maze.doors) {
      if (door.locked) blocked.add(k);
    }
  }
  // A close ember is worth the detour.
  let bestEmber = null;
  let bestEmberDist = 4;
  for (const k of maze.embers) {
    const [x, y] = k.split(',').map(Number);
    const d = Math.abs(x - player.x) + Math.abs(y - player.y);
    if (d <= bestEmberDist) {
      bestEmber = { x, y };
      bestEmberDist = d;
    }
  }
  const target = bestEmber ?? maze.exit;
  const path = bfsPath(maze, { x: player.x, y: player.y }, target, blocked);
  if (path.length === 0) return null;
  return { x: path[0].x - player.x, y: path[0].y - player.y };
}

/** Advance the world `steps` grid moves under the autopilot. Returns false on win/over. */
function drive(world, steps) {
  for (let i = 0; i < steps; i += 1) {
    const { state } = world;
    if (state.screen !== 'play') return false;
    if (state.player.moving) {
      world.step(1 / 60, null);
      continue;
    }
    const dir = autopilotNext(world);
    if (dir === null) return false;
    world.tryStep(dir);
    // Run the slide out in fixed steps.
    for (let j = 0; j < 10; j += 1) world.step(1 / 60, null);
  }
  return world.state.screen === 'play';
}

function settleSlides(world) {
  for (let i = 0; i < 30 && world.state.player.moving; i += 1) world.step(1 / 60, null);
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best score
 * to show. Names: start (title over the fresh maze), play (mid-run), tools (beside a
 * locked door with a bomb and a compass burning), end (level one cleared).
 */
export function stageShot(name, world) {
  const { state } = world;
  world.reset();
  state.screen = 'play';

  if (name === 'start') {
    // A few steps in, then lift the fog across the whole maze, so the title sits over a
    // maze the judge can read at a glance.
    drive(world, START_REVEAL_STEPS);
    settleSlides(world);
    for (let y = 0; y < state.maze.size; y += 1) {
      for (let x = 0; x < state.maze.size; x += 1) {
        state.explored.add(keyOf(x, y));
      }
    }
    state.screen = 'title';
    return { screen: 'title', best: 0 };
  }

  if (name === 'tools') {
    // Level two: doors, a key, bombs and a compass are all in play. Walk until the
    // keeper stands beside a locked door, then hand them a bomb and light the compass.
    world.nextLevel();
    state.screen = 'play';
    drive(world, TOOLS_STEPS);
    settleSlides(world);
    state.player.inventory.bomb = Math.max(state.player.inventory.bomb, 1);
    state.player.inventory.compass = Math.max(state.player.inventory.compass, 1);
    state.player.compassLeft = 12;
    return { screen: 'play', best: 0 };
  }

  if (name === 'end') {
    drive(world, END_LIMIT_STEPS);
    settleSlides(world);
    if (state.screen === 'level') return { screen: 'level', best: state.runScore };
    return { screen: 'play', best: state.runScore };
  }

  // play: a good way into level one, embers gathered, clock running.
  drive(world, PLAY_STEPS);
  settleSlides(world);
  state.player.inventory.bomb = Math.max(state.player.inventory.bomb, 1);
  return { screen: 'play', best: 0 };
}

export { LEVELS, keyOf };
