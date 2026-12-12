// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between title, play, paused, level-clear, win and game-over
// screens.
//
// ?seed=N fixes the maze. ?shot=start|play|tools|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a
// screenshot.

import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import {
  ACTION_BOMB,
  ACTION_COMPASS,
  ACTION_CONFIRM,
  ACTION_MUTE,
  ACTION_OIL,
  ACTION_PAUSE,
  createInput,
} from './input.js';
import { createAudio } from './audio.js';
import { cellAt, createRenderer } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
canvas.width = 1280;
canvas.height = 800;
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

let best = 0;

function announce(message) {
  status.textContent = message;
}

function playEvents(events) {
  for (const event of events) {
    if (event === 'step') audio.step();
    else if (event === 'bump') audio.bump();
    else if (event === 'pickup') audio.pickup();
    else if (event === 'key') audio.keyPickup();
    else if (event === 'trap') audio.trap();
    else if (event === 'door') audio.door();
    else if (event === 'blast') audio.blast();
    else if (event === 'oil') audio.oil();
    else if (event === 'compass') audio.compass();
    else if (event === 'deadend') audio.deadEnd();
    else if (event === 'levelwin') audio.levelWin();
    else if (event === 'gamewin') audio.gameWin();
    else if (event === 'gameover') audio.gameOver();
    else if (event === 'start') audio.startPad();
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = 'title';
  let accumulator = 0;
  let last = performance.now();

  function startGame() {
    world.startRun();
    screen = 'play';
    announce('Playing. Three hearts. Find the green exit.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM) {
      if (screen === 'title' || screen === 'over' || screen === 'win') startGame();
      else if (screen === 'level') {
        world.nextLevel();
        screen = 'play';
        announce('Next maze. It is bigger and darker.');
      } else if (screen === 'paused') {
        screen = 'play';
        announce('Playing.');
      }
      return;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === 'play') {
        screen = 'paused';
        announce('Paused.');
      } else if (screen === 'paused') {
        screen = 'play';
        announce('Playing.');
      }
      return;
    }
    if (screen !== 'play') return;
    if (actions & ACTION_BOMB) {
      if (world.useBomb()) playEvents(world.takeEvents());
    }
    if (actions & ACTION_OIL) {
      if (world.useOil()) playEvents(world.takeEvents());
    }
    if (actions & ACTION_COMPASS) {
      if (world.useCompass()) playEvents(world.takeEvents());
    }
  }

  function handleClick() {
    const click = input.takeClick();
    if (click === null) return;
    const state = world.state;
    if (screen === 'title' || screen === 'over' || screen === 'win') {
      startGame();
      return;
    }
    if (screen === 'level') {
      world.nextLevel();
      screen = 'play';
      return;
    }
    if (screen !== 'play') return;
    const cell = cellAt(state, click.x, click.y);
    if (cell === null) return;
    const player = state.player;
    const adjacentWall =
      Math.abs(cell.x - player.x) + Math.abs(cell.y - player.y) === 1 &&
      state.maze.at(cell.x, cell.y) === 0;
    if (adjacentWall && player.inventory.bomb > 0) {
      if (world.useBomb(cell)) playEvents(world.takeEvents());
      return;
    }
    if (world.walkTo(cell)) audio.click();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    handleClick();
    if (screen === 'play') {
      while (accumulator >= STEP) {
        world.step(STEP, input);
        playEvents(world.takeEvents());
        accumulator -= STEP;
        if (world.state.screen !== 'play') {
          screen = world.state.screen;
          break;
        }
      }
    } else {
      accumulator = 0;
    }
    if (world.state.screen !== screen && (screen === 'play' || screen === 'paused')) {
      screen = world.state.screen;
    }
    renderer.draw(world.state, screen, best);
    const total = world.state.runScore + world.state.score;
    if (total > best) best = total;
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === 'play') {
      screen = 'paused';
      announce('Paused.');
    }
  });

  announce('Lumen Labyrinth. Press Enter or click to light your lantern.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
