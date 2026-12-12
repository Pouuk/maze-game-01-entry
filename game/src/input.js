// Keyboard and mouse, read once a frame. Arrow keys and WASD walk; B, L and C use tools;
// Space or Enter confirms; P pauses; M mutes. A mouse click on a floor cell walks there
// along the shortest open path, and a click on a wall beside the player, with a bomb in hand,
// blasts it.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_BOMB = 8;
export const ACTION_OIL = 16;
export const ACTION_COMPASS = 32;

const KEY_DIRS = {
  ArrowUp: { x: 0, y: -1 },
  KeyW: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  KeyS: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  KeyA: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  KeyD: { x: 1, y: 0 },
};

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  let queuedDir = null;
  let click = null;

  function onKeyDown(event) {
    if (event.repeat) return;
    held.add(event.code);
    pressed.add(event.code);
    const dir = KEY_DIRS[event.code];
    if (dir) {
      queuedDir = dir;
      event.preventDefault();
    }
    if (event.code === 'Space' || event.code === 'ArrowUp' || event.code === 'ArrowDown') {
      event.preventDefault();
    }
  }

  function onKeyUp(event) {
    held.delete(event.code);
  }

  function onMouseDown(event) {
    const rect = canvas.getBoundingClientRect();
    click = {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
      scaleX: canvas.width / rect.width,
      scaleY: canvas.height / rect.height,
    };
  }

  function onBlur() {
    held.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousedown', onMouseDown);

  return {
    /** The walk direction pressed this frame, or null. Held keys keep walking. */
    direction() {
      if (queuedDir !== null) {
        const dir = queuedDir;
        queuedDir = null;
        return dir;
      }
      for (const code of Object.keys(KEY_DIRS)) {
        if (held.has(code)) return KEY_DIRS[code];
      }
      return null;
    },
    /** One-shot actions pressed since the last call (confirm, pause, mute, tools). */
    takeActions() {
      let actions = 0;
      if (pressed.has('Space') || pressed.has('Enter')) actions |= ACTION_CONFIRM;
      if (pressed.has('KeyP') || pressed.has('Escape')) actions |= ACTION_PAUSE;
      if (pressed.has('KeyM')) actions |= ACTION_MUTE;
      if (pressed.has('KeyB')) actions |= ACTION_BOMB;
      if (pressed.has('KeyL')) actions |= ACTION_OIL;
      if (pressed.has('KeyC')) actions |= ACTION_COMPASS;
      pressed.clear();
      return actions;
    },
    /** The mouse click since the last call, in canvas pixels, or null. */
    takeClick() {
      const found = click;
      click = null;
      return found === null ? null : { x: found.x * found.scaleX, y: found.y * found.scaleY };
    },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      canvas.removeEventListener('mousedown', onMouseDown);
    },
  };
}
