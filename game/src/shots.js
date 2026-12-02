// Ember Ridge GP — deterministic screenshot modes.
// One job: given ?shot=start|play|overtake|end, put the game into a
// fixed, repeatable scene so a headless capture always shows the
// same frame. A seeded RNG drives every choice here.

import { mulberry32 } from "./config.js";
import { track, pointAt } from "./track.js";
import { stepPlayerCar } from "./car.js";
import { stepRivalCar } from "./rivals.js";

const FIXED_DT = 1 / 60;

// Drive the player with a simple scripted hand: full throttle, steer
// toward the racing line. Used to reach a mid-race scene without a
// human at the keyboard.
function autoDrive(game, steps) {
  for (let i = 0; i < steps; i++) {
    const lookIndex = (game.player.sampleIndex + 26) % track.count;
    const aim = pointAt(lookIndex, 0);
    const desired = Math.atan2(aim.y - game.player.y, aim.x - game.player.x);
    let error = desired - game.player.heading;
    while (error > Math.PI) error -= Math.PI * 2;
    while (error < -Math.PI) error += Math.PI * 2;
    const steer = Math.max(-1, Math.min(1, error * 2.2));
    const drive = { throttle: 1, brake: 0, steer };
    stepPlayerCar(game.player, drive, FIXED_DT, game.raceTime);
    game.raceTime += FIXED_DT;
    for (const rival of game.rivals) {
      stepRivalCar(rival, FIXED_DT, game.raceTime, game.playerProgress());
    }
    game.resolveCollisions();
  }
}

// Put every car at a fixed road position with a fixed speed, run the
// sim for a fixed number of steps, then pin the clocks so the HUD
// reads as a believable moment of the race.
//
// roadTravelled holds only the distance inside the current lap: the
// laps already banked live in car.lap, so nothing completes a lap
// the moment staging ends.
function stageCars(game, placements, steps, baseTime) {
  const cars = [game.player, ...game.rivals];
  placements.forEach((placement, i) => {
    const car = cars[i];
    const spot = pointAt(placement.sample, placement.offset);
    car.x = spot.x;
    car.y = spot.y;
    car.heading = spot.heading;
    car.speed = placement.speed;
    car.sampleIndex = placement.sample;
    car.lap = placement.lap;
    car.roadTravelled = track.cumulative[placement.sample];
    car.bestLapTime = placement.bestLap;
  });
  autoDrive(game, steps);
  game.raceTime = baseTime;
  placements.forEach((placement, i) => {
    const car = cars[i];
    // Current lap has been running for lapTime plus the staged steps.
    car.lapStartTime = baseTime - placement.lapTime - steps * FIXED_DT;
  });
}

export function applyShotMode(game, mode) {
  const rand = mulberry32(7);
  game.raceTime = 0;

  if (mode === "start") {
    // Title screen: cars on the grid behind the checkered line.
    game.state = "title";
    return;
  }

  if (mode === "play") {
    // Mid-race: lap 2, player cornering through the S-curves with
    // the field close behind.
    game.state = "racing";
    game.countdownStep = 3;
    stageCars(
      game,
      [
        { sample: 300, offset: -14, speed: 440, lap: 1, lapTime: 24.5, bestLap: 58.4 },
        { sample: 288, offset: 18, speed: 430, lap: 1, lapTime: 24.9, bestLap: 58.9 },
        { sample: 312, offset: 12, speed: 445, lap: 1, lapTime: 24.1, bestLap: 57.8 },
        { sample: 296, offset: -20, speed: 422, lap: 1, lapTime: 25.3, bestLap: 59.6 },
      ],
      150,
      62.4,
    );
    return;
  }

  if (mode === "overtake") {
    // Door to door on the long start straight: player diving inside
    // a rival at full speed, the pack nose to tail.
    game.state = "racing";
    game.countdownStep = 3;
    stageCars(
      game,
      [
        { sample: 56, offset: -18, speed: 545, lap: 2, lapTime: 18.2, bestLap: 57.9 },
        { sample: 60, offset: 20, speed: 530, lap: 2, lapTime: 18.4, bestLap: 58.2 },
        { sample: 48, offset: -8, speed: 520, lap: 2, lapTime: 18.8, bestLap: 58.8 },
        { sample: 64, offset: 14, speed: 538, lap: 2, lapTime: 17.9, bestLap: 57.6 },
      ],
      90,
      118.7,
    );
    return;
  }

  if (mode === "end") {
    // Results screen after a finished race: player wins by a nose.
    game.state = "results";
    const finishes = [178.42, 178.91, 184.36, 191.05];
    const cars = [game.player, ...game.rivals];
    cars.forEach((car, i) => {
      car.lap = 3;
      car.finished = true;
      car.finishTime = finishes[i];
      car.bestLapTime = 57.1 + i * 1.4 + rand() * 0.5;
      car.lastLapTime = car.bestLapTime;
    });
    game.raceTime = 191.05;
    return;
  }

  // Unknown mode: fall back to the title screen.
  game.state = "title";
}
