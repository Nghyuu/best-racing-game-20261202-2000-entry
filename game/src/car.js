// Ember Ridge GP — the player's car: arcade physics, drift and scrapes.
// One job: turn throttle / brake / steering input into motion on the road.

import { CAR, clamp, wrapAngle } from "./config.js";
import {
  track,
  nearestSample,
  isOffTrack,
  clampToRoad,
  updateLap,
} from "./track.js";

export function createPlayerCar(startX, startY, startHeading) {
  return {
    name: "YOU",
    color: "#ffcf3d",
    dark: "#c79a12",
    x: startX,
    y: startY,
    heading: startHeading,
    speed: 0,
    // Sideways slide speed: what makes a drift feel like a drift.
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
    // Sparks and dust the renderer draws.
    sparks: [],
    dust: [],
  };
}

function pushSpark(car, x, y, heading) {
  car.sparks.push({
    x,
    y,
    vx: Math.cos(heading + Math.PI) * 140 + (Math.random() - 0.5) * 160,
    vy: Math.sin(heading + Math.PI) * 140 + (Math.random() - 0.5) * 160,
    life: 0.35,
    maxLife: 0.35,
  });
  if (car.sparks.length > 40) car.sparks.shift();
}

function pushDust(car, x, y) {
  car.dust.push({
    x: x + (Math.random() - 0.5) * 14,
    y: y + (Math.random() - 0.5) * 14,
    life: 0.7,
    maxLife: 0.7,
    size: 5 + Math.random() * 8,
  });
  if (car.dust.length > 60) car.dust.shift();
}

// Step the player car one frame. `drive` is { throttle, brake, steer }
// with steer in [-1, 1]. Returns how many laps were completed.
export function stepPlayerCar(car, drive, dt, raceTime) {
  const prevX = car.x;
  const prevY = car.y;

  // --- longitudinal: throttle, brake, drag -------------------------
  if (drive.throttle > 0) {
    car.speed += CAR.accel * drive.throttle * dt;
  }
  if (drive.brake > 0) {
    if (car.speed > 12) {
      car.speed -= CAR.brake * drive.brake * dt;
    } else {
      car.speed -= CAR.reverseAccel * drive.brake * dt;
    }
  }
  const drag = car.offTrack ? CAR.grassDrag : CAR.drag;
  // Drag grows with speed so the car settles at a top speed.
  car.speed -= car.speed * drag * dt * (0.4 + Math.abs(car.speed) / CAR.maxSpeed);
  car.speed = clamp(car.speed, -CAR.maxReverse, CAR.maxSpeed);

  // --- steering ----------------------------------------------------
  const speedFactor = clamp(Math.abs(car.speed) / 260, 0, 1);
  const steerAuthority = speedFactor * (car.speed < 0 ? -1 : 1);
  const turnRate = CAR.steerRate * drive.steer * steerAuthority;
  car.heading = wrapAngle(car.heading + turnRate * dt);
  // Tire scrub: turning hard at speed costs pace, so a corner taken
  // flat out is slower than one braked for and taken cleanly.
  car.speed -= Math.abs(turnRate) * Math.abs(car.speed) * 0.16 * dt;

  // --- drift: hard steering at speed breaks the rear loose --------
  const wantDrift =
    Math.abs(drive.steer) > 0.72 && Math.abs(car.speed) > 330;
  car.drifting = wantDrift;
  const grip = wantDrift ? CAR.driftGrip : CAR.grip;
  // Slide builds when the car turns faster than its grip allows.
  const targetSlide = wantDrift
    ? drive.steer * Math.abs(car.speed) * 0.42
    : 0;
  car.slide += (targetSlide - car.slide) * Math.min(1, grip * dt * 0.6);
  if (wantDrift) {
    car.speed -= CAR.driftSpeedLoss * Math.abs(car.slide) * dt;
  }

  // --- integrate ---------------------------------------------------
  const forwardX = Math.cos(car.heading);
  const forwardY = Math.sin(car.heading);
  const sideX = -forwardY;
  const sideY = forwardX;
  car.x += (forwardX * car.speed + sideX * car.slide) * dt;
  car.y += (forwardY * car.speed + sideY * car.slide) * dt;

  // --- road contact ------------------------------------------------
  const near = nearestSample(car.x, car.y, car.sampleIndex);
  car.sampleIndex = near.index;
  car.centreDistance = near.distance;
  car.offTrack = isOffTrack(near.distance);

  // Wall scrape: the road edge is a hard wall. It costs speed and
  // throws sparks, which is how the scrape reads without sound.
  car.scraping = false;
  const clamped = clampToRoad(car.x, car.y, car.sampleIndex);
  if (clamped.hit) {
    car.x = clamped.x;
    car.y = clamped.y;
    car.sampleIndex = clamped.index;
    if (Math.abs(car.speed) > 120) {
      car.speed *= 0.94;
      car.scraping = true;
      pushSpark(car, car.x, car.y, car.heading);
      pushSpark(car, car.x, car.y, car.heading);
    } else {
      car.speed *= 0.97;
    }
  }

  // Dust when sliding on grass or drifting.
  if ((car.offTrack && Math.abs(car.speed) > 90) || car.drifting) {
    pushDust(car, car.x - forwardX * 14, car.y - forwardY * 14);
  }

  // Fade effect particles.
  for (const s of car.sparks) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.life -= dt;
  }
  car.sparks = car.sparks.filter((s) => s.life > 0);
  for (const d of car.dust) d.life -= dt;
  car.dust = car.dust.filter((d) => d.life > 0);

  // --- lap bookkeeping --------------------------------------------
  // Road distance covered this frame, signed by direction of travel.
  const movedX = car.x - prevX;
  const movedY = car.y - prevY;
  const along =
    movedX * Math.cos(track.heading[car.sampleIndex]) +
    movedY * Math.sin(track.heading[car.sampleIndex]);
  const lapsDone = updateLap(car, along);

  // Lap timing: the first crossing starts lap 1's clock.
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

// Place the car on the grid, just behind the start line.
export function placeOnGrid(car, slot) {
  // Grid slots: two columns, staggered rows behind the line.
  const row = Math.floor(slot / 2);
  const column = slot % 2;
  const back = 46 + row * 52;
  const index = (track.count - Math.round(back / (track.length / track.count))) % track.count;
  const lateral = column === 0 ? -26 : 26;
  const spot = pointAtIndex(index, lateral);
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

function pointAtIndex(index, offset) {
  const p = track.centre[((index % track.count) + track.count) % track.count];
  const h = track.heading[((index % track.count) + track.count) % track.count];
  return {
    x: p[0] + -Math.sin(h) * offset,
    y: p[1] + Math.cos(h) * offset,
    heading: h,
  };
}

export function playerSpeedKmh(car) {
  return Math.abs(car.speed) * 0.36;
}
