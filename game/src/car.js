// Dune Rush Rally — car physics.
// One step function drives every car: the player with keyboard input, the
// rivals with a target speed. A car hugs the dunes, launches off a crest
// when the ground falls away beneath it, flies under gravity, and lands
// with a suspension squash.

import { CONFIG } from './config.js';
import { heightAt, slopeAt } from './terrain.js';

export function makeCar(x) {
  return {
    x, // metres along the lap
    speed: 0, // metres per second along the ground
    y: 0, // height above the dune surface while airborne
    vy: 0, // vertical speed while airborne
    airborne: false,
    squash: 0, // suspension squash after a landing, 0..1
    wheelSpin: 0, // wheel rotation angle, for drawing
    dust: 0, // dust timer, for drawing
    distance: x, // total race distance covered (laps included)
  };
}

// Advance one car by dt seconds.
// drive: { throttle: 0..1, brake: 0..1, boost: boolean }
// topSpeed: the car's current speed cap (rivals vary it by profile).
export function stepCar(car, dt, drive, topSpeed) {
  const cfg = CONFIG;
  const slope = slopeAt(car.x);

  if (car.airborne) {
    // Flying: gravity pulls down, throttle barely helps, drag bites.
    car.vy -= cfg.gravity * dt;
    car.y += car.vy * dt;
    car.speed -= car.speed * cfg.airDrag * dt;
    car.x += car.speed * dt;
    car.distance += car.speed * dt;
    const ground = heightAt(car.x);
    if (car.y <= 0 && car.vy <= 0) {
      // Touchdown.
      car.y = 0;
      car.vy = 0;
      car.airborne = false;
      car.squash = 1;
      car.dust = 0.5;
      car.speed *= 1 - cfg.landingLoss;
    }
    void ground;
  } else {
    // On the ground: engine, brakes, drag, and the hill itself.
    let accel = 0;
    if (drive.throttle > 0) accel += cfg.engineAccel * drive.throttle;
    if (drive.brake > 0) {
      if (car.speed > 0.5) accel -= cfg.brakeDecel * drive.brake;
      else accel -= cfg.reverseAccel * drive.brake; // rolling back
    }
    if (drive.boost) accel += cfg.boostAccel;
    // Hills pull the car: downhill speeds it up, uphill slows it down.
    accel -= cfg.slopePull * slope;
    // Drag grows with speed; a little rolling resistance always.
    accel -= cfg.drag * car.speed * Math.abs(car.speed) + cfg.rollingDrag * Math.sign(car.speed);

    car.speed += accel * dt;
    const cap = drive.boost ? cfg.boostTopSpeed : topSpeed;
    if (car.speed > cap) car.speed = cap;
    if (car.speed < -cfg.maxReverse) car.speed = -cfg.maxReverse;
    if (Math.abs(car.speed) < 0.05 && drive.throttle === 0 && drive.brake === 0) car.speed = 0;

    car.x += car.speed * dt;
    car.distance += car.speed * dt;

    // Launch check: the ground is rising under the car and falling away
    // ahead, so the car leaves the crest airborne.
    const upSpeed = car.speed * slope;
    const slopeAhead = slopeAt(car.x + 6);
    if (upSpeed > cfg.launchSpeed && slopeAhead < slope - 0.06) {
      car.airborne = true;
      car.vy = upSpeed * 0.85;
      car.y = 0.05;
    }

    // Dust kicks up while the wheels work hard on the sand.
    if (drive.throttle > 0.4 && car.speed > 4) car.dust = Math.max(car.dust, 0.12);
  }

  // Suspension and wheels settle back over time.
  car.squash = Math.max(0, car.squash - dt * 3.2);
  car.dust = Math.max(0, car.dust - dt);
  car.wheelSpin += (car.speed * dt) / 0.34;

  // x is left unwrapped on purpose: the terrain functions are periodic, so
  // x and distance stay equal and the car always renders where it drives.
  // (Wrapping x here once teleported grid cars to the far end of the lap.)
}

// How fast the car looks on the speedometer.
export function speedKmh(car) {
  return Math.max(0, Math.round(car.speed * 3.6));
}
