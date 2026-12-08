// Soccer game input - keyboard for movement and actions
// Arrow keys: move controlled player
// Space: pass (short) / cross (long if near wing)
// Shift: shoot
// C: switch controlled player
// P/Escape: pause

export const ACTION_PASS = 1;
export const ACTION_SHOOT = 2;
export const ACTION_SWITCH = 4;
export const ACTION_PAUSE = 8;
export const ACTION_SPRINT = 16;

const MOVE_UP = new Set(['ArrowUp', 'KeyW']);
const MOVE_DOWN = new Set(['ArrowDown', 'KeyS']);
const MOVE_LEFT = new Set(['ArrowLeft', 'KeyA']);
const MOVE_RIGHT = new Set(['ArrowRight', 'KeyD']);
const PASS_KEY = new Set(['Space']);
const SHOOT_KEY = new Set(['ShiftLeft', 'ShiftRight']);
const SWITCH_KEY = new Set(['KeyC']);
const PAUSE_KEY = new Set(['KeyP', 'Escape']);
const SPRINT_KEY = new Set(['ControlLeft', 'ControlRight']);

export function createInput(target) {
  const move = { up: false, down: false, left: false, right: false };
  let actions = 0;
  let sprintHeld = false;

  window.addEventListener('keydown', (event) => {
    if (MOVE_UP.has(event.code)) move.up = true;
    else if (MOVE_DOWN.has(event.code)) move.down = true;
    else if (MOVE_LEFT.has(event.code)) move.left = true;
    else if (MOVE_RIGHT.has(event.code)) move.right = true;
    else if (SPRINT_KEY.has(event.code)) sprintHeld = true;
    else if (PASS_KEY.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PASS;
    } else if (SHOOT_KEY.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SHOOT;
    } else if (SWITCH_KEY.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SWITCH;
    } else if (PAUSE_KEY.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else return;
    event.preventDefault();
  });

  window.addEventListener('keyup', (event) => {
    if (MOVE_UP.has(event.code)) move.up = false;
    else if (MOVE_DOWN.has(event.code)) move.down = false;
    else if (MOVE_LEFT.has(event.code)) move.left = false;
    else if (MOVE_RIGHT.has(event.code)) move.right = false;
    else if (SPRINT_KEY.has(event.code)) sprintHeld = false;
  });

  window.addEventListener('blur', () => {
    move.up = move.down = move.left = move.right = false;
    sprintHeld = false;
  });

  return {
    /** Returns { x, y } direction vector (-1 to 1 each) */
    direction() {
      let x = 0, y = 0;
      if (move.left) x -= 1;
      if (move.right) x += 1;
      if (move.up) y -= 1;
      if (move.down) y += 1;
      // Normalize diagonal
      if (x !== 0 && y !== 0) {
        const inv = 1 / Math.sqrt(2);
        x *= inv;
        y *= inv;
      }
      return { x, y };
    },
    /** Whether sprint is held */
    isSprinting() {
      return sprintHeld;
    },
    /** One-shot actions since last call */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}