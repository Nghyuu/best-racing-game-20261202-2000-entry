// Neon Coast Rush — slower traffic cars and the three AI rivals.
// Traffic dawdles along the coast road; rivals race the player for position.

import { mulberry32 } from './track.js';
import { RIVALS, TRAFFIC_COLORS, SEGMENT_LENGTH, TOP_SPEED } from './config.js';

/** One slow car the player must overtake. */
export class TrafficCar {
  constructor(z, offset, speed, color) {
    this.z = z;
    this.offset = offset; // lateral position, -1..1 across the road
    this.speed = speed;
    this.color = color;
    this.width = 0.62; // car width in road-half-width units
    this.wobble = 0;
  }

  update(dt) {
    this.z += this.speed * dt;
    // Gentle lane drift so traffic never sits perfectly still sideways.
    this.wobble += dt;
    this.offset += Math.sin(this.wobble * 0.7) * 0.02 * dt;
  }
}

/** Scatters slow cars around the loop, clear of the start line and the pads. */
export function spawnTraffic(track, count) {
  const rand = mulberry32(777);
  const cars = [];
  const minGap = track.trackLength / count;
  for (let i = 0; i < count; i++) {
    const z = i * minGap + rand() * minGap * 0.6 + SEGMENT_LENGTH * 4;
    const offset = (rand() * 2 - 1) * 0.55;
    const speed = TOP_SPEED * (0.32 + rand() * 0.14);
    const color = TRAFFIC_COLORS[Math.floor(rand() * TRAFFIC_COLORS.length)];
    cars.push(new TrafficCar(z, offset, speed, color));
  }
  return cars;
}

/** One AI rival: a named driver with its own pace and a rubber band. */
export class Rival {
  constructor(spec, index) {
    this.name = spec.name;
    this.color = spec.color;
    this.pace = spec.pace;
    this.offset = -0.5 + index * 0.45;
    this.z = 0;
    this.lap = 0;
    this.finished = false;
    this.finishTime = null;
    this.totalProgress = 0;
  }

  /** Advances the rival; the rubber band keeps the field close all race. */
  update(dt, playerProgress, trackLength) {
    if (this.finished) return;
    const gap = playerProgress - this.totalProgress;
    // Up to 6% faster when behind, 4% slower when ahead: the pack never splits.
    const band = gap > 0 ? 1 + Math.min(0.06, gap / trackLength * 0.4) : 1 - Math.min(0.04, -gap / trackLength * 0.3);
    const speed = TOP_SPEED * this.pace * band;
    this.z += speed * dt;
    if (this.z >= trackLength) {
      this.z -= trackLength;
      this.lap += 1;
    }
    this.totalProgress = this.lap * trackLength + this.z;
    // Rivals drift gently across the road so they read as alive.
    this.offset += Math.sin(this.totalProgress * 0.00012 + this.pace * 20) * 0.08 * dt;
    this.offset = Math.max(-0.75, Math.min(0.75, this.offset));
  }
}

export function spawnRivals() {
  return RIVALS.map((spec, i) => new Rival(spec, i));
}

/**
 * Race position from total progress: 1 plus the number of rivals ahead.
 * `progressOf` maps a racer to its total distance covered.
 */
export function racePosition(playerProgress, rivals) {
  let ahead = 0;
  for (const rival of rivals) {
    if (!rival.finished && rival.totalProgress > playerProgress) ahead++;
    else if (rival.finished && rival.finishTime !== null) ahead++;
  }
  return 1 + ahead;
}

/** Ordinal label for a position: 1st, 2nd, 3rd, 4th. */
export function ordinal(position) {
  return ['1st', '2nd', '3rd', '4th'][position - 1] ?? `${position}th`;
}
