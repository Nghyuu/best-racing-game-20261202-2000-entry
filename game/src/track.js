// Ember Ridge GP — circuit geometry, checkpoints and lap logic.
// One job: turn the control points into a drivable loop and answer
// "where on the track is this car, and has it finished a lap?"

import {
  TRACK_POINTS,
  TRACK_SAMPLES,
  TRACK_HALF_WIDTH,
  WORLD_WIDTH,
  WORLD_HEIGHT,
  clamp,
} from "./config.js";

// Catmull-Rom interpolation between four control points.
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  const x =
    0.5 *
    (2 * p1[0] +
      (-p0[0] + p2[0]) * t +
      (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
      (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
  const y =
    0.5 *
    (2 * p1[1] +
      (-p0[1] + p2[1]) * t +
      (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
      (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
  return [x, y];
}

// Sample the closed loop into evenly walked centreline points.
function sampleCentreline() {
  const points = [];
  const count = TRACK_POINTS.length;
  const perSegment = Math.floor(TRACK_SAMPLES / count);
  for (let i = 0; i < count; i++) {
    const p0 = TRACK_POINTS[(i - 1 + count) % count];
    const p1 = TRACK_POINTS[i];
    const p2 = TRACK_POINTS[(i + 1) % count];
    const p3 = TRACK_POINTS[(i + 2) % count];
    for (let j = 0; j < perSegment; j++) {
      points.push(catmullRom(p0, p1, p2, p3, j / perSegment));
    }
  }
  return points;
}

function buildTrack() {
  const centre = sampleCentreline();
  const n = centre.length;
  // Heading of each sample, from its neighbours.
  const heading = new Array(n);
  for (let i = 0; i < n; i++) {
    const a = centre[(i - 1 + n) % n];
    const b = centre[(i + 1) % n];
    heading[i] = Math.atan2(b[1] - a[1], b[0] - a[0]);
  }
  // Curvature ahead of each sample: how much the heading turns over
  // the next stretch. Rivals use it to brake early for corners.
  const curve = new Array(n);
  for (let i = 0; i < n; i++) {
    const ahead = heading[(i + 24) % n];
    const now = heading[i];
    let turn = ahead - now;
    while (turn > Math.PI) turn -= Math.PI * 2;
    while (turn < -Math.PI) turn += Math.PI * 2;
    curve[i] = Math.abs(turn);
  }
  // Cumulative length so progress can be measured in metres of road.
  const cumulative = new Array(n + 1);
  cumulative[0] = 0;
  for (let i = 1; i <= n; i++) {
    const a = centre[i - 1];
    const b = centre[i % n];
    cumulative[i] =
      cumulative[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return {
    centre,
    heading,
    curve,
    cumulative,
    count: n,
    length: cumulative[n],
    halfWidth: TRACK_HALF_WIDTH,
    worldWidth: WORLD_WIDTH,
    worldHeight: WORLD_HEIGHT,
  };
}

export const track = buildTrack();

// Where on the loop is (x, y)? Returns the nearest sample index and
// the distance from the centreline. The search walks a window around
// the caller's last known index, which keeps it cheap and stable.
export function nearestSample(x, y, hintIndex) {
  const n = track.count;
  const span = 40;
  let best = hintIndex;
  let bestDist = Infinity;
  for (let k = -span; k <= span; k++) {
    const i = (((hintIndex + k) % n) + n) % n;
    const p = track.centre[i];
    const dx = p[0] - x;
    const dy = p[1] - y;
    const d = dx * dx + dy * dy;
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  return { index: best, distance: Math.sqrt(bestDist) };
}

// Fraction of the lap covered at a sample index.
export function lapFraction(index) {
  return track.cumulative[index] / track.length;
}

// A point on the centreline, moved sideways by `offset` pixels.
export function pointAt(index, offset) {
  const i = ((index % track.count) + track.count) % track.count;
  const p = track.centre[i];
  const h = track.heading[i];
  const nx = -Math.sin(h);
  const ny = Math.cos(h);
  return { x: p[0] + nx * offset, y: p[1] + ny * offset, heading: h };
}

// How far along the road a car is, in laps + fraction, given its
// nearest sample and its accumulated road distance.
export function raceProgress(car) {
  return car.lap + lapFraction(car.sampleIndex);
}

// Advance a car's lap bookkeeping. `travelled` is the road distance
// covered since the last call (signed). Crossing the line the wrong
// way un-counts progress, so cutting the course never banks a lap.
export function updateLap(car, travelled) {
  car.roadTravelled += travelled;
  const lapsDone = Math.floor(car.roadTravelled / track.length);
  if (lapsDone > 0) {
    car.roadTravelled -= lapsDone * track.length;
    const previousLap = car.lap;
    car.lap = Math.min(car.lap + lapsDone, 3);
    return car.lap - previousLap;
  }
  if (car.roadTravelled < -track.length * 0.25) {
    car.roadTravelled = -track.length * 0.25;
  }
  return 0;
}

// Is the car off the asphalt?
export function isOffTrack(distanceFromCentre) {
  return distanceFromCentre > track.halfWidth;
}

export function clampToRoad(x, y, index) {
  const p = nearestSample(x, y, index);
  const limit = track.halfWidth + 26;
  if (p.distance <= limit) return { x, y, index: p.index, hit: false };
  const c = track.centre[p.index];
  const scale = limit / p.distance;
  return {
    x: c[0] + (x - c[0]) * scale,
    y: c[1] + (y - c[1]) * scale,
    index: p.index,
    hit: true,
  };
}

export function clamp01(v) {
  return clamp(v, 0, 1);
}
