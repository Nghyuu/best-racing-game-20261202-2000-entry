// Dune Rush Rally — the rival drivers.
// Three AI cars with different personalities: one jumps off the line, one
// holds a metronome pace, one saves everything for the last lap. They
// chase a target speed that bends with the hills, and rubber-banding keeps
// the field close: a rival left behind gets a small push, a runaway leader
// gets a small drag.

import { CONFIG, RIVALS } from './config.js';
import { makeCar, stepCar } from './car.js';
import { slopeAt } from './terrain.js';

export function makeRivals() {
  return RIVALS.map((profile, i) => ({
    profile,
    car: makeCar(-i * 14), // staggered on the grid ahead of the player
    gridSlot: i + 1, // Zara on pole; the player starts at the back, 4th
  }));
}

// Each rival's target speed right now: base pace, shaped by which lap it
// is and by how far ahead of or behind the player it sits.
function targetSpeed(rival, lap, playerDistance) {
  const p = rival.profile;
  const lapPhase = lap === 1 ? p.startBoost : lap >= CONFIG.laps ? p.finishBoost : 1;
  let target = p.baseSpeed * lapPhase;
  // Hills: slower climbing, quicker dropping.
  const slope = slopeAt(rival.car.x);
  target -= slope * 4.5;
  // Rubber-banding: the field never spreads out for long.
  const gap = rival.car.distance - playerDistance;
  if (gap < -50) target *= 1.07; // far behind: a push to catch up
  else if (gap < -25) target *= 1.03;
  else if (gap > 60) target *= 0.95; // far ahead: a drag to let others close
  else if (gap > 35) target *= 0.98;
  return Math.max(12, target);
}

export function stepRivals(rivals, dt, lap, playerDistance) {
  for (const rival of rivals) {
    const target = targetSpeed(rival, lap, playerDistance);
    const car = rival.car;
    // Throttle toward the target speed, brake when over it.
    const drive = {
      throttle: car.speed < target ? 1 : 0,
      brake: car.speed > target + 1.5 ? 0.7 : 0,
      boost: false,
    };
    stepCar(car, dt, drive, target + 2);
  }
}

// Race order right now, best first, by total distance covered.
export function raceOrder(playerCar, rivals) {
  const entries = [
    { name: 'YOU', colour: '#ff8c1a', distance: playerCar.distance },
    ...rivals.map((r) => ({ name: r.profile.name, colour: r.profile.colour, distance: r.car.distance })),
  ];
  entries.sort((a, b) => b.distance - a.distance);
  return entries;
}

export function playerPosition(playerCar, rivals) {
  return raceOrder(playerCar, rivals).findIndex((e) => e.name === 'YOU') + 1;
}
