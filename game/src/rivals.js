// Ember Ridge GP — the rival drivers.
// One job: make three AI cars race the line, brake for corners, and
// keep the field close for the whole race.

import { CAR, clamp, wrapAngle } from "./config.js";
import {
  track,
  nearestSample,
  isOffTrack,
  clampToRoad,
  updateLap,
  pointAt,
} from "./track.js";

export function createRivalCar(driver, slot) {
  return {
    name: driver.name,
    color: driver.color,
    dark: driver.dark,
    topSpeed: driver.topSpeed,
    nerve: driver.nerve,
    x: 0,
    y: 0,
    heading: 0,
    speed: 0,
    slide: 0,
    sampleIndex: 0,
    centreDistance: 0,
    offTrack: false,
    drifting: false,
    scraping: false,
    lap: 0,
    roadTravelled: 0,
    lapStartTime: 0,
    lastLapTime: null,
    bestLapTime: null,
    finished: false,
    finishTime: null,
    // Each driver holds a favourite line across the road.
    lane: (slot - 1.5) * 16,
    sparks: [],
    dust: [],
  };
}

// The corner ahead decides the speed: a rival reads the bend 24
// samples up the road and brakes early when it is sharp. The limit
// bottoms out at half top speed, so rivals carry pace through the
// hairpin instead of crawling.
function cornerSpeedLimit(index, nerve) {
  const bend = track.curve[index];
  const limit = CAR.maxSpeed * (1 - Math.min(0.5, bend * 0.8));
  return limit * (0.9 + 0.1 * nerve);
}

export function stepRivalCar(car, dt, raceTime, playerProgress) {
  const prevX = car.x;
  const prevY = car.y;

  // Aim at a point up the road, on the driver's own lane.
  const lookAhead = 26 + Math.abs(car.speed) * 0.16;
  const stepSamples = Math.max(4, Math.round(lookAhead / (track.length / track.count)));
  const aimIndex = (car.sampleIndex + stepSamples) % track.count;
  const aim = pointAt(aimIndex, car.lane);

  const desired = Math.atan2(aim.y - car.y, aim.x - car.x);
  const headingError = wrapAngle(desired - car.heading);

  // Steer toward the aim point, harder when the error is large.
  const steer = clamp(headingError * 2.4, -1, 1);
  const speedFactor = clamp(Math.abs(car.speed) / 260, 0, 1);
  car.heading += CAR.steerRate * steer * speedFactor * dt;

  // Catch-up: a rival far behind the player finds a little extra
  // pace, and one far ahead eases off. The field stays close.
  const myProgress = car.lap + track.cumulative[car.sampleIndex] / track.length;
  const gap = playerProgress - myProgress;
  const rubberBand = clamp(gap * 0.18, -0.06, 0.12);

  const limit = Math.min(
    CAR.maxSpeed * car.topSpeed,
    cornerSpeedLimit(aimIndex, car.nerve),
  );
  const targetSpeed = limit * (1 + rubberBand);

  if (car.speed < targetSpeed) {
    car.speed += CAR.accel * 0.92 * dt;
  } else if (car.speed > targetSpeed) {
    car.speed -= CAR.brake * 0.55 * dt;
  }
  car.speed -= car.speed * CAR.drag * dt * 0.5;
  car.speed = clamp(car.speed, 0, CAR.maxSpeed);

  // Gentle slide through fast corners so rivals drift visibly too.
  const wantDrift = Math.abs(steer) > 0.8 && Math.abs(car.speed) > 380;
  car.drifting = wantDrift;
  const targetSlide = wantDrift ? steer * Math.abs(car.speed) * 0.3 : 0;
  car.slide += (targetSlide - car.slide) * Math.min(1, 5 * dt);

  const forwardX = Math.cos(car.heading);
  const forwardY = Math.sin(car.heading);
  car.x += (forwardX * car.speed + -forwardY * car.slide) * dt;
  car.y += (forwardY * car.speed + forwardX * car.slide) * dt;

  const near = nearestSample(car.x, car.y, car.sampleIndex);
  car.sampleIndex = near.index;
  car.centreDistance = near.distance;
  car.offTrack = isOffTrack(near.distance);

  car.scraping = false;
  const clamped = clampToRoad(car.x, car.y, car.sampleIndex);
  if (clamped.hit) {
    car.x = clamped.x;
    car.y = clamped.y;
    car.sampleIndex = clamped.index;
    car.speed *= 0.96;
    car.scraping = true;
  }
  if (car.offTrack && Math.abs(car.speed) > 90) {
    car.speed -= CAR.grassDrag * 60 * dt;
  }

  const movedX = car.x - prevX;
  const movedY = car.y - prevY;
  const along =
    movedX * Math.cos(track.heading[car.sampleIndex]) +
    movedY * Math.sin(track.heading[car.sampleIndex]);
  const lapsDone = updateLap(car, along);
  if (lapsDone > 0 && !car.finished) {
    const lapTime = raceTime - car.lapStartTime;
    car.lastLapTime = lapTime;
    if (car.bestLapTime === null || lapTime < car.bestLapTime) {
      car.bestLapTime = lapTime;
    }
    car.lapStartTime = raceTime;
    if (car.lap >= 3) {
      car.finished = true;
      car.finishTime = raceTime;
    }
  }
  return lapsDone;
}

export function placeRivalOnGrid(car, slot) {
  const row = Math.floor(slot / 2);
  const column = slot % 2;
  const back = 46 + row * 52;
  const samplesBack = Math.round(back / (track.length / track.count));
  const index = (((track.count - samplesBack) % track.count) + track.count) % track.count;
  const lateral = column === 0 ? -26 : 26;
  const spot = pointAt(index, lateral);
  car.x = spot.x;
  car.y = spot.y;
  car.heading = spot.heading;
  car.sampleIndex = index;
  car.speed = 0;
  car.slide = 0;
  car.lap = 0;
  car.roadTravelled = 0;
  car.finished = false;
  car.finishTime = null;
  car.lastLapTime = null;
  car.bestLapTime = null;
}

// Push two overlapping cars apart and trade a little speed, so a
// bump is a nudge, not a wall.
export function resolveCarCollision(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const minDist = CAR.radius * 2 - 2;
  if (dist >= minDist || dist === 0) return;
  const push = (minDist - dist) / 2;
  const nx = dx / dist;
  const ny = dy / dist;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  const aSpeed = a.speed;
  const bSpeed = b.speed;
  a.speed = aSpeed * 0.94 + bSpeed * 0.06;
  b.speed = bSpeed * 0.94 + aSpeed * 0.06;
}
