// Ember Ridge GP — keyboard and mouse input.
// One job: turn key presses and clicks into a clean drive state.

export function createInput(canvas) {
  const keys = new Set();
  const clicks = [];

  const keyName = (event) => {
    const k = event.key.toLowerCase();
    return k === " " ? "space" : k;
  };

  window.addEventListener("keydown", (event) => {
    const k = keyName(event);
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) {
      event.preventDefault();
    }
    keys.add(k);
  });
  window.addEventListener("keyup", (event) => {
    keys.delete(keyName(event));
  });
  window.addEventListener("blur", () => keys.clear());

  canvas.addEventListener("mousedown", (event) => {
    const rect = canvas.getBoundingClientRect();
    clicks.push({
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    });
  });

  return {
    keys,
    clicks,
    // Current drive intent, read once per frame.
    driveState() {
      const up = keys.has("arrowup") || keys.has("w");
      const down = keys.has("arrowdown") || keys.has("s");
      const left = keys.has("arrowleft") || keys.has("a");
      const right = keys.has("arrowright") || keys.has("d");
      return {
        throttle: up ? 1 : 0,
        brake: down ? 1 : 0,
        steer: (left ? -1 : 0) + (right ? 1 : 0),
      };
    },
    pressed(key) {
      return keys.has(key.toLowerCase());
    },
    // Take and clear the clicks since the last frame.
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
  };
}

// A rectangular button in screen space. Drawn by the HUD, hit-tested here.
export function createButton(x, y, width, height, label) {
  return {
    x,
    y,
    width,
    height,
    label,
    contains(px, py) {
      return px >= x && px <= x + width && py >= y && py <= y + height;
    },
  };
}
