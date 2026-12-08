// Soccer game main entry point
// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there.
import { STEP, FIELD } from './config.js';
import { createInput } from './input.js';
import { World, MATCH_STATE } from './world.js';
import { createRenderer } from './render.js';

const MAX_FRAME = 0.25;

const canvas = document.getElementById('game');
const status = document.getElementById('status');

const world = new World();
const renderer = createRenderer(canvas);

function runGame() {
  const input = createInput(canvas);
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & 8) { // ACTION_PAUSE
      if (world.state === MATCH_STATE.PLAYING) {
        world.state = MATCH_STATE.PAUSED;
        announce('Paused.');
      } else if (world.state === MATCH_STATE.PAUSED) {
        world.state = MATCH_STATE.PLAYING;
        announce('Playing.');
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();

    if (world.state === MATCH_STATE.PLAYING || world.state === MATCH_STATE.KICK_OFF) {
      while (accumulator >= STEP) {
        world.update(STEP, input);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }

    renderer.draw(world);
  }

  // Leaving the tab pauses the game
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && world.state === MATCH_STATE.PLAYING) {
      world.state = MATCH_STATE.PAUSED;
      announce('Paused.');
    }
  });

  announce('Striker Soccer. Arrow keys to move, Space to pass, Shift to shoot, C to switch, Ctrl to sprint, P to pause.');
  requestAnimationFrame(frame);
}

runGame();

// v2: added visibilitychange handler for tab pause