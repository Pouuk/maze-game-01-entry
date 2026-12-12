// The run itself: levels, the clock, hearts, score, traps, tools and the price of a wrong
// turn. One world step advances the timer, the slide and the click-to-walk queue, and reports
// what happened as event names the boot code turns into sound and words.

import { COST, HEARTS, LEVELS, LIGHT, STEP } from './config.js';
import { createMaze, bfsPath, isDeadEnd, keyOf, WALL, FLOOR } from './maze.js';
import { advanceMove, beginMove, createPlayer, lightRadius } from './player.js';
import { giveTool, spendTool } from './tools.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_WIN = 4;
export const EVENT_LEVEL = 8;

export function createWorld(random) {
  const state = {
    screen: 'title',
    levelIndex: 0,
    maze: null,
    player: null,
    timeLeft: 0,
    score: 0,
    runScore: 0,
    explored: new Set(),
    paidDeadEnds: new Set(),
    floaters: [],
    message: '',
    messageT: 0,
    walkQueue: [],
    overReason: '',
    levelBonus: null,
    pendingHearts: HEARTS,
    stats: { steps: 0, embers: 0, trapsHit: 0, bombsUsed: 0, deadEnds: 0 },
    events: [],
  };

  function revealAround() {
    const radius = lightRadius(state.player, LIGHT.radius, LIGHT.oilRadius);
    for (let dy = -radius; dy <= radius; dy += 1) {
      for (let dx = -radius; dx <= radius; dx += 1) {
        if (Math.abs(dx) + Math.abs(dy) > radius) continue;
        const x = state.player.x + dx;
        const y = state.player.y + dy;
        if (x < 0 || y < 0 || x >= state.maze.size || y >= state.maze.size) continue;
        state.explored.add(keyOf(x, y));
      }
    }
  }

  function floater(text, x, y, color) {
    state.floaters.push({ text, x, y, color: color ?? '#eef1f5', life: 1.4 });
  }

  function say(text, seconds) {
    state.message = text;
    state.messageT = seconds ?? 2.2;
  }

  function startLevel(index, hearts) {
    const level = LEVELS[index];
    state.levelIndex = index;
    state.maze = createMaze(random, level);
    state.player = createPlayer(state.maze.start);
    state.player.hearts = hearts ?? HEARTS;
    state.levelBonus = null;
    state.timeLeft = level.seconds;
    state.score = 0;
    state.explored = new Set();
    state.paidDeadEnds = new Set();
    state.floaters = [];
    state.walkQueue = [];
    state.screen = 'play';
    revealAround();
  }

  function reset() {
    state.runScore = 0;
    state.stats = { steps: 0, embers: 0, trapsHit: 0, bombsUsed: 0, deadEnds: 0 };
    startLevel(0);
    state.screen = 'title';
  }

  function startRun() {
    reset();
    state.screen = 'play';
    state.events.push('start');
  }

  /** What stands in the cell ahead: wall, a locked door, or open floor. */
  function cellAhead(dir) {
    const x = state.player.x + dir.x;
    const y = state.player.y + dir.y;
    if (state.maze.at(x, y) !== FLOOR) return { kind: 'wall', x, y };
    const door = state.maze.doors.get(keyOf(x, y));
    if (door && door.locked) return { kind: 'door', x, y, door };
    return { kind: 'floor', x, y };
  }

  function arriveAt(cell) {
    const k = keyOf(cell.x, cell.y);
    revealAround();
    state.stats.steps += 1;
    if (state.maze.traps.has(k) && state.player.invulnerable <= 0) {
      state.player.hearts -= COST.trapHearts;
      state.timeLeft = Math.max(0, state.timeLeft - COST.trapSeconds);
      state.player.invulnerable = 1.5;
      state.stats.trapsHit += 1;
      state.maze.traps.delete(k);
      floater(`Trap! −${COST.trapHearts} heart, −${COST.trapSeconds}s`, cell.x, cell.y, '#e5534b');
      state.events.push('trap');
      if (state.player.hearts <= 0) return endRun('The spikes took your last heart.');
    }
    if (state.maze.embers.has(k)) {
      state.maze.embers.delete(k);
      state.score += COST.emberScore;
      state.timeLeft += COST.emberSeconds;
      state.stats.embers += 1;
      floater(`+${COST.emberScore} ember, +${COST.emberSeconds}s`, cell.x, cell.y, '#ffb454');
      state.events.push('pickup');
    }
    const pickup = state.maze.pickups.get(k);
    if (pickup) {
      state.maze.pickups.delete(k);
      if (giveTool(state.player.inventory, pickup)) {
        floater(pickup === 'bomb' ? 'Bomb +1' : pickup === 'oil' ? 'Lantern oil +1' : 'Compass +1', cell.x, cell.y, '#7dd3fc');
        state.events.push(pickup === 'key' ? 'key' : 'pickup');
      }
    }
    if (state.maze.keys.has(k)) {
      state.maze.keys.delete(k);
      giveTool(state.player.inventory, 'key');
      floater('Key +1', cell.x, cell.y, '#7dd3fc');
      state.events.push('key');
    }
    if (isDeadEnd(state.maze, cell.x, cell.y) && !state.paidDeadEnds.has(k)) {
      state.paidDeadEnds.add(k);
      state.timeLeft = Math.max(0, state.timeLeft - COST.deadEndSeconds);
      state.stats.deadEnds += 1;
      floater(`Dead end −${COST.deadEndSeconds}s`, cell.x, cell.y, '#7c6aa8');
      state.events.push('deadend');
      say('A dead end. The dark takes its due.', 2.2);
    }
    if (cell.x === state.maze.exit.x && cell.y === state.maze.exit.y) {
      completeLevel();
    }
    return null;
  }

  function completeLevel() {
    const timeBonus = Math.floor(state.timeLeft) * 10;
    const heartBonus = state.player.hearts * COST.heartBonus;
    const gained = state.score + timeBonus + heartBonus;
    state.runScore += gained;
    state.score = 0;
    state.floaters = [];
    state.events.push(state.levelIndex === LEVELS.length - 1 ? 'gamewin' : 'levelwin');
    if (state.levelIndex === LEVELS.length - 1) {
      state.screen = 'win';
      return;
    }
    state.screen = 'level';
    state.levelBonus = { time: timeBonus, hearts: heartBonus, gained };
    state.pendingHearts = Math.min(HEARTS, state.player.hearts + 1);
  }

  function nextLevel() {
    startLevel(state.levelIndex + 1, state.pendingHearts);
  }

  function endRun(reason) {
    state.screen = 'over';
    state.overReason = reason;
    state.events.push('gameover');
  }

  function tryStep(dir) {
    if (state.player.moving || state.screen !== 'play') return false;
    const ahead = cellAhead(dir);
    if (ahead.kind === 'wall') {
      state.events.push('bump');
      return false;
    }
    if (ahead.kind === 'door') {
      if (spendTool(state.player.inventory, 'key')) {
        ahead.door.locked = false;
        floater('Door unlocked', ahead.x, ahead.y, '#9b7ede');
        state.events.push('door');
      } else {
        say('Locked. A key hides somewhere in the dark.', 2.2);
        state.events.push('bump');
      }
      return false;
    }
    beginMove(state.player, { x: ahead.x, y: ahead.y });
    state.events.push('step');
    return true;
  }

  /** Blast the wall in the facing direction, or a named adjacent wall cell. */
  function useBomb(target) {
    const player = state.player;
    let cell = target;
    if (!cell) {
      cell = { x: player.x + player.facing.x, y: player.y + player.facing.y };
    }
    const adjacent = Math.abs(cell.x - player.x) + Math.abs(cell.y - player.y) === 1;
    if (!adjacent || state.maze.at(cell.x, cell.y) !== WALL) {
      say('No wall there to blast.', 1.6);
      return false;
    }
    if (!spendTool(player.inventory, 'bomb')) {
      say('No bombs left. Find one in the maze.', 1.8);
      return false;
    }
    state.maze.set(cell.x, cell.y, FLOOR);
    state.stats.bombsUsed += 1;
    state.explored.add(keyOf(cell.x, cell.y));
    floater('Wall blasted!', cell.x, cell.y, '#f97316');
    state.events.push('blast');
    return true;
  }

  function useOil() {
    if (!spendTool(state.player.inventory, 'oil')) {
      say('No lantern oil left.', 1.6);
      return false;
    }
    state.player.oilLeft = LIGHT.oilSeconds;
    state.events.push('oil');
    say('The lantern burns bright and wide.', 2);
    revealAround();
    return true;
  }

  function useCompass() {
    if (!spendTool(state.player.inventory, 'compass')) {
      say('No compass left.', 1.6);
      return false;
    }
    state.player.compassLeft = LIGHT.compassSeconds;
    state.events.push('compass');
    say('The needle swings toward the exit.', 2);
    return true;
  }

  /** Walk toward `cell` along the shortest open path (mouse click). A locked door only
   *  blocks the way when the player holds no key: with a key in hand the door opens on
   *  the step through, so the path runs straight through it. */
  function walkTo(cell) {
    if (state.screen !== 'play' || state.maze.at(cell.x, cell.y) !== FLOOR) return false;
    const blocked = new Set();
    if (state.player.inventory.key === 0) {
      for (const [k, door] of state.maze.doors) {
        if (door.locked) blocked.add(k);
      }
    }
    const path = bfsPath(state.maze, { x: state.player.x, y: state.player.y }, cell, blocked);
    if (path.length === 0) return false;
    state.walkQueue = path;
    return true;
  }

  function step(dt, input) {
    if (state.screen === 'play') {
      state.timeLeft -= dt;
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        endRun('The lantern guttered out — out of time.');
        return EVENT_OVER;
      }
      if (state.player.oilLeft > 0) state.player.oilLeft -= dt;
      if (state.player.compassLeft > 0) state.player.compassLeft -= dt;
      if (state.player.invulnerable > 0) state.player.invulnerable -= dt;
      if (state.messageT > 0) state.messageT -= dt;
      for (const floater of state.floaters) floater.life -= dt;
      state.floaters = state.floaters.filter((item) => item.life > 0);

      if (!state.player.moving && state.walkQueue.length > 0) {
        const next = state.walkQueue[0];
        const dir = { x: next.x - state.player.x, y: next.y - state.player.y };
        if (tryStep(dir)) state.walkQueue.shift();
        else state.walkQueue = [];
      }
      if (!state.player.moving && input) {
        const dir = input.direction();
        if (dir) {
          state.walkQueue = [];
          tryStep(dir);
        }
      }
      const wasMoving = state.player.moving;
      advanceMove(state.player, dt);
      if (wasMoving && !state.player.moving) arriveAt({ x: state.player.x, y: state.player.y });
      revealAround();
    }
    if (state.screen === 'over') return EVENT_OVER;
    if (state.screen === 'win') return EVENT_WIN;
    if (state.screen === 'level') return EVENT_LEVEL;
    return 0;
  }

  reset();

  return {
    state,
    reset,
    startRun,
    nextLevel,
    tryStep,
    useBomb,
    useOil,
    useCompass,
    walkTo,
    step,
    takeEvents() {
      const found = state.events;
      state.events = [];
      return found;
    },
  };
}
