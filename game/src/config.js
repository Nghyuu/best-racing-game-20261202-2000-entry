// Ember Ridge GP — tuning constants and shared helpers.
// One job: every number the rest of the game tunes against lives here.

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;

export const WORLD_WIDTH = 3600;
export const WORLD_HEIGHT = 2400;

export const TOTAL_LAPS = 3;
export const RIVAL_COUNT = 3;

// Track shape: control points for the closed Catmull-Rom loop.
// The loop runs clockwise: a long start straight, a tight hairpin at
// the east end, an S-curve through the north, and a fast top sweep.
export const TRACK_POINTS = [
  [700, 1950],
  [1500, 1960],
  [2400, 1950],
  [3050, 1900],
  [3340, 1680],
  [3300, 1300],
  [3050, 1080],
  [2620, 1120],
  [2250, 960],
  [1750, 820],
  [1200, 840],
  [760, 1010],
  [480, 1330],
  [500, 1720],
];

export const TRACK_HALF_WIDTH = 58;
export const TRACK_SAMPLES = 720;

// Car physics, in pixels and seconds.
export const CAR = {
  length: 34,
  width: 18,
  radius: 15,
  accel: 400,
  brake: 620,
  reverseAccel: 260,
  maxSpeed: 560,
  maxReverse: 170,
  drag: 0.55,
  grassDrag: 2.6,
  steerRate: 2.9,
  grip: 8.5,
  driftGrip: 3.2,
  driftSpeedLoss: 0.5,
};

// Rival drivers: name, colour, top speed factor, cornering nerve.
export const DRIVERS = [
  { name: "YOU", color: "#ffcf3d", dark: "#c79a12", topSpeed: 1.0, nerve: 1.0 },
  { name: "ASH", color: "#ff5a4e", dark: "#b3271f", topSpeed: 0.985, nerve: 0.97 },
  { name: "IVY", color: "#4ecbff", dark: "#1d7fb0", topSpeed: 0.965, nerve: 1.0 },
  { name: "MOSS", color: "#7ee081", dark: "#3d8f43", topSpeed: 0.945, nerve: 0.94 },
];

export const CAMERA_SCALE = 0.62;
export const KMH_PER_PX_S = 0.36;

// Small deterministic RNG so screenshot modes render identically.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

export function wrapAngle(angle) {
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}
