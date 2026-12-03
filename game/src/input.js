// Dune Rush Rally — keyboard, mouse and URL modes.
// Arrow keys / WASD drive, Space boosts, P pauses, R restarts, Enter
// starts. The title and results screens also have clickable buttons, so
// the game plays with the mouse alone. URL queries switch on the
// deterministic screenshot presets (?shot=...) and the scripted playtest
// (?autotest=1); neither changes normal play.

const GAME_KEYS = [
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space',
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyP', 'KeyR', 'Enter',
];

export function makeInput() {
  const keys = new Set();
  const pressed = new Set(); // keys hit since the last frame was read

  function onKeyDown(e) {
    if (GAME_KEYS.includes(e.code)) e.preventDefault();
    if (!e.repeat) pressed.add(e.code);
    keys.add(e.code);
  }
  function onKeyUp(e) {
    keys.delete(e.code);
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  return {
    // Held down right now?
    down(code) {
      return keys.has(code);
    },
    // Hit since the last call to consumePresses()?
    consumePresses() {
      const out = new Set(pressed);
      pressed.clear();
      return out;
    },
    // Driving state for this frame.
    drive() {
      const throttle = this.down('ArrowUp') || this.down('ArrowRight') || this.down('KeyW') || this.down('KeyD') ? 1 : 0;
      const brake = this.down('ArrowDown') || this.down('ArrowLeft') || this.down('KeyS') || this.down('KeyA') ? 1 : 0;
      const boost = this.down('Space');
      return { throttle, brake, boost };
    },
    // For the scripted playtest: pretend keys are held.
    press(code) {
      keys.add(code);
      pressed.add(code);
    },
    release(code) {
      keys.delete(code);
    },
  };
}

// Clickable rectangles drawn on the canvas (start / restart buttons).
export function makeButtons() {
  const buttons = [];
  function onClick(e) {
    const rect = e.target.getBoundingClientRect();
    const scaleX = e.target.width / rect.width;
    const scaleY = e.target.height / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;
    for (const b of buttons) {
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        b.onClick();
        return;
      }
    }
  }
  return {
    register(list) {
      buttons.length = 0;
      buttons.push(...list);
      return buttons;
    },
    attach(canvas) {
      canvas.addEventListener('click', onClick);
    },
  };
}

// Read the page's URL query once: ?shot=start|cover|race|jump|finish,
// ?autotest=1, ?seed=1. Screenshot mode never changes normal play.
export function readUrlModes() {
  const params = new URLSearchParams(window.location.search);
  return {
    shot: params.get('shot') || null,
    autotest: params.get('autotest') === '1',
    seed: Number.parseInt(params.get('seed') || '', 10) || null,
  };
}
