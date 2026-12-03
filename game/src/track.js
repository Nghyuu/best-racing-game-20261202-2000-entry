// Neon Coast Rush — the seeded coastal course.
// Builds the loop of road slices (curves, hills, roadside props, boost pads)
// and answers questions about where a given distance along the road is.

import {
  SEGMENT_LENGTH,
  SEGMENTS_PER_LAP,
  TOTAL_LAPS,
  TRACK_SEED,
  RUMBLE_LENGTH,
} from './config.js';

/** A tiny deterministic generator so the course is the same on every load. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function easeInOut(start, end, t) {
  return start + (end - start) * (-Math.cos(t * Math.PI) / 2 + 0.5);
}

function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

/**
 * One slice of road. p1/p2 are its world endpoints, curve bends the road,
 * sprites are roadside props, cars are traffic on it, pad marks a boost strip.
 */
export class Segment {
  constructor(index) {
    this.index = index;
    this.curve = 0;
    this.p1 = { world: { x: 0, y: 0, z: index * SEGMENT_LENGTH }, camera: {}, screen: {} };
    this.p2 = { world: { x: 0, y: 0, z: (index + 1) * SEGMENT_LENGTH }, camera: {}, screen: {} };
    this.sprites = [];
    this.cars = [];
    this.pad = false;
    this.clip = 0;
    this.fog = 0;
  }
}

/**
 * Adds a stretch of slices that bends from `curveFrom` to `curveTo` while the
 * ground rises from `hillFrom` to `hillTo`. `length` is in slices.
 */
function addRoad(segments, startY, length, curveFrom, curveTo, heightFrom, heightTo) {
  const startIndex = segments.length;
  for (let n = 0; n < length; n++) {
    const seg = new Segment(startIndex + n);
    const t = n / length;
    seg.curve = easeInOut(curveFrom, curveTo, t);
    // Heights are absolute: heightFrom is where this stretch starts.
    // Each slice slopes from its own height to the next slice's, so hills roll.
    seg.p1.world.y = easeInOut(heightFrom, heightTo, n / length);
    seg.p2.world.y = easeInOut(heightFrom, heightTo, (n + 1) / length);
    segments.push(seg);
  }
  // The last slice's far end sets the height the next stretch starts from.
  const last = segments[segments.length - 1];
  return last.p2.world.y;
}

/** Places a roadside prop at a lateral offset on a slice. */
function addSprite(segments, index, kind, offset) {
  if (index < 0 || index >= segments.length) return;
  segments[index].sprites.push({ kind, offset });
}

/** Builds the whole loop and returns its slices plus the loop length. */
export function buildTrack() {
  const segments = [];
  const rand = mulberry32(TRACK_SEED);
  let y = 0;

  // Opening straight along the beach, then a climb with a long right sweeper.
  y = addRoad(segments, y, 60, 0, 0, 0, 0);
  y = addRoad(segments, y, 50, 0, 2.2, 0, 500);
  y = addRoad(segments, y, 60, 2.2, 2.2, 500, 500);
  y = addRoad(segments, y, 50, 2.2, 0, 500, 0);
  // A left hairpin down to the promenade.
  y = addRoad(segments, y, 40, 0, -4.2, 0, -260);
  y = addRoad(segments, y, 40, -4.2, -4.2, -260, -260);
  y = addRoad(segments, y, 40, -4.2, 0, -260, 0);
  // Gentle S-curves past the lighthouse point.
  y = addRoad(segments, y, 30, 0, 1.6, 0, 320);
  y = addRoad(segments, y, 30, 1.6, -1.6, 320, 320);
  y = addRoad(segments, y, 30, -1.6, 0, 320, 0);
  // Final straight back to the start gantry.
  y = addRoad(segments, y, SEGMENTS_PER_LAP - segments.length, 0, 0, 0, 0);

  const total = segments.length;

  // The loop must close flat: force the last slice's heights to zero.
  segments[total - 1].p2.world.y = 0;

  // Roadside dressing: palms line the sea side, lamps the cliff side,
  // signs warn before the hairpin and the S-curves.
  for (let n = 0; n < total; n++) {
    const seg = segments[n];
    if (n % 6 === 0) addSprite(segments, n, 'palm', -1.6 - rand() * 0.7);
    if (n % 8 === 4) addSprite(segments, n, 'lamp', 1.7 + rand() * 0.4);
    if (n % 24 === 12) addSprite(segments, n, 'sign', 1.5);
  }
  addSprite(segments, 148, 'signHairpin', 1.5);
  addSprite(segments, 300, 'signCurves', -1.5);

  // Boost pads: one on the opening straight, one after the hairpin, one on the final straight.
  for (const at of [30, 235, 385]) {
    segments[at].pad = true;
    segments[at + 1].pad = true;
  }

  return { segments, trackLength: total * SEGMENT_LENGTH, totalLaps: TOTAL_LAPS };
}

/** The slice that holds distance `z` along the loop (wraps around). */
export function findSegment(track, z) {
  const wrapped = ((z % track.trackLength) + track.trackLength) % track.trackLength;
  return track.segments[Math.floor(wrapped / SEGMENT_LENGTH)];
}

/** How far a slice sits from the camera, for fog and draw order. */
export function segmentFog(distance, drawDistance) {
  return clamp(distance / drawDistance, 0, 1);
}

/** Which colour band a slice belongs to (alternating rumble strips). */
export function rumbleBand(index) {
  return Math.floor(index / RUMBLE_LENGTH) % 2 === 0;
}
