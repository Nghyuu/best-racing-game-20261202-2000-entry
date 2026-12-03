// Dune Rush Rally — the game itself.
// State machine (title → countdown → racing → results, with pause), the
// frame loop, lap and position tracking, the camera, dust, and the
// deterministic screenshot presets (?shot=cover|race|jump|finish|start)
// plus the scripted playtest (?autotest=1). Screenshot mode freezes the
// scene after setup so each capture is composed and stable.

import { CONFIG, PLAYER, RIVALS } from './config.js';
import { heightAt, slopeAt, buildScenery, findJumpCrest } from './terrain.js';
import { makeCar, stepCar, speedKmh } from './car.js';
import { makeRivals, stepRivals, raceOrder, playerPosition } from './rivals.js';
import { makeInput, makeButtons, readUrlModes } from './input.js';
import { makeAudio } from './audio.js';
import { drawScene, worldToScreenX, worldToScreenY } from './render.js';
import { drawHud, drawCountdown, drawTitle, drawPaused, drawResults, formatTime } from './hud.js';

const W = 1280;
const H = 720;
const L = CONFIG.trackLength;
const BEST_KEY = 'dune-rush-rally-best';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = makeInput();
const buttons = makeButtons();
buttons.attach(canvas);
const audio = makeAudio();
const modes = readUrlModes();
const scenery = buildScenery();

// ---------------------------------------------------------------- state

let state = 'title'; // title | countdown | racing | paused | results
let player = makeCar(0);
let rivals = makeRivals();
let lap = 1;
let raceTime = 0;
let lapStartTime = 0;
let lapTimes = [];
let bestLap = Infinity;
let topSpeed = 0;
let boost = 100;
let countdownT = 0;
let countdownShown = '';
let camLeft = -47;
let result = null;
let bestTime = loadBest();
let particles = [];
let shotFrozen = false;
let wasAirborne = false;
let jumps = 0;

function loadBest() {
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    return raw ? Number.parseFloat(raw) : null;
  } catch (err) {
    return null;
  }
}

function saveBest(seconds) {
  try {
    window.localStorage.setItem(BEST_KEY, String(seconds));
  } catch (err) {
    // Storage may be unavailable; the game plays on regardless.
  }
}

function resetRace() {
  player = makeCar(-42); // the player starts at the back of the grid, 4th
  rivals = makeRivals();
  lap = 1;
  raceTime = 0;
  lapStartTime = 0;
  lapTimes = [];
  bestLap = Infinity;
  topSpeed = 0;
  boost = 100;
  particles = [];
  result = null;
  camLeft = -70; // title framing: the whole grid fits on screen
  wasAirborne = false;
  jumps = 0;
}

function startRace() {
  resetRace();
  state = 'countdown';
  countdownT = 3.0;
  countdownShown = '3';
}

function finishRace() {
  const position = playerPosition(player, rivals);
  const total = raceTime;
  result = {
    position,
    totalTime: total,
    bestLap: bestLap === Infinity ? total : bestLap,
    topSpeed,
  };
  if (position === 1 && (bestTime === null || total < bestTime)) {
    bestTime = total;
    saveBest(total);
  }
  state = 'results';
  audio.silence();
  audio.jingle();
}

// ------------------------------------------------------- screenshot shots

function applyShot(shot) {
  shotFrozen = true;
  if (shot === 'start') {
    resetRace();
    state = 'title';
    return;
  }
  if (shot === 'finish') {
    resetRace();
    state = 'results';
    result = { position: 1, totalTime: 167.32, bestLap: 52.41, topSpeed: 158 };
    return;
  }
  resetRace();
  state = 'racing';
  if (shot === 'cover') {
    // Lap 3, hunting the finish flag, leading the pack.
    player.distance = 2 * L + 1120;
    player.x = player.distance;
    player.speed = 34;
    boost = 62;
    lap = 3;
    raceTime = 158.4;
    lapStartTime = 106.1;
    placeRival(0, player.distance - 18, 33);
    placeRival(1, player.distance - 34, 32.5);
    placeRival(2, player.distance - 52, 32);
  } else if (shot === 'race') {
    // Lap 1, mid-pack, elbows out.
    player.distance = 430;
    player.x = 430;
    player.speed = 27;
    boost = 45;
    lap = 1;
    raceTime = 24.6;
    placeRival(0, player.distance + 18, 29);
    placeRival(1, player.distance - 16, 27.5);
    placeRival(2, player.distance - 44, 27);
  } else if (shot === 'jump') {
    // Lap 2, caught mid-air off a dune crest.
    const crest = findJumpCrest(600, 760);
    player.distance = L + crest;
    player.x = player.distance;
    player.speed = 33;
    player.y = 4.5;
    player.vy = 2.5;
    player.airborne = true;
    boost = 78;
    lap = 2;
    raceTime = 81.2;
    lapStartTime = 54.3;
    placeRival(0, player.distance - 26, 31);
    placeRival(1, player.distance - 48, 30.5);
    placeRival(2, player.distance + 20, 31.5);
    for (let i = 0; i < 14; i++) {
      particles.push({
        wx: player.x - 6 - i * 1.6,
        wy: heightAt(player.x - 6 - i * 1.6) + 0.6 + (i % 3) * 0.8,
        life: 0.75 - i * 0.04,
        size: 5 + (i % 4) * 2,
      });
    }
  } else {
    // Unknown shot name: fall back to a plain race frame.
    player.distance = 300;
    player.x = 300;
    player.speed = 25;
    raceTime = 16.0;
    placeRival(0, player.distance - 10, 26);
    placeRival(1, player.distance + 8, 26.5);
    placeRival(2, player.distance - 30, 25);
  }
  camLeft = player.x - 47;
}

function placeRival(index, distance, speed) {
  const r = rivals[index];
  r.car.distance = distance;
  r.car.x = distance;
  r.car.speed = speed;
}

// ------------------------------------------------------------------ loop

let lastNow = performance.now();

function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
  lastNow = now;
  if (!shotFrozen) update(dt);
  render();
  requestAnimationFrame(frame);
}

function update(dt) {
  const presses = input.consumePresses();

  if (state === 'title') {
    if (presses.has('Enter')) startRace();
    buttons.register([{ x: 530, y: 520, w: 220, h: 52, onClick: startRace }]);
    return;
  }

  if (state === 'results') {
    buttons.register([{ x: 530, y: 470, w: 220, h: 52, onClick: startRace }]);
    if (presses.has('Enter') || presses.has('KeyR')) startRace();
    return;
  }

  if (state === 'countdown') {
    countdownT -= dt;
    const shown = countdownT > 2 ? '3' : countdownT > 1 ? '2' : countdownT > 0 ? '1' : 'GO!';
    countdownShown = shown;
    if (countdownT <= -0.6) {
      state = 'racing';
      audio.engine(0, 0, false, true);
    }
    if (presses.has('KeyR')) startRace();
    return;
  }

  if (state === 'paused') {
    if (presses.has('KeyP') || presses.has('Enter')) state = 'racing';
    if (presses.has('KeyR')) startRace();
    return;
  }

  // state === 'racing'
  if (presses.has('KeyP')) {
    state = 'paused';
    audio.silence();
    return;
  }
  if (presses.has('KeyR')) {
    startRace();
    return;
  }

  const drive = input.drive();
  const boosting = drive.boost && boost > 0 && drive.throttle > 0;
  if (boosting) boost = Math.max(0, boost - CONFIG.boostDrain * dt);
  else boost = Math.min(100, boost + CONFIG.boostRecharge * dt);

  const beforeLap = lap;
  stepCar(player, dt, { throttle: drive.throttle, brake: drive.brake, boost: boosting }, CONFIG.maxSpeed);
  stepRivals(rivals, dt, lap, player.distance);

  // Landing thud when the player comes back down.
  if (wasAirborne && !player.airborne) audio.thud(player.speed > 25);
  if (!wasAirborne && player.airborne) jumps++;
  wasAirborne = player.airborne;

  raceTime += dt;
  topSpeed = Math.max(topSpeed, speedKmh(player));

  // Lap crossings, by total distance.
  const crossed = Math.floor(player.distance / L);
  if (crossed + 1 > lap) {
    const lapTime = raceTime - lapStartTime;
    lapTimes.push(lapTime);
    bestLap = Math.min(bestLap, lapTime);
    lapStartTime = raceTime;
    lap = crossed + 1;
    if (lap > CONFIG.laps) {
      finishRace();
      return;
    }
  }
  void beforeLap;

  // Dust behind the player's wheels.
  if (player.dust > 0) {
    particles.push({
      wx: player.x - 3.2,
      wy: heightAt(player.x - 3.2) + 0.5,
      life: 0.7,
      size: 4 + Math.random() * 5,
    });
  }
  for (const p of particles) p.life -= dt * 1.4;
  particles = particles.filter((p) => p.life > 0);

  // Camera: follow the player with a little lookahead by speed.
  const target = player.x - 47 + player.speed * 0.55;
  camLeft += (target - camLeft) * Math.min(1, dt * 4);

  audio.engine(speedKmh(player), drive.throttle, boosting, true);
}

function render() {
  const order = raceOrder(player, rivals);
  const cars = [];
  const px = CONFIG.pixelsPerMetre;
  void px;

  // Rivals and player as drawable cars, in world coordinates.
  for (const r of rivals) {
    cars.push({
      wx: r.car.x,
      yOff: r.car.y,
      opts: {
        colour: r.profile.colour,
        body: r.profile.body,
        tilt: r.car.airborne ? 0.06 : Math.atan(slopeAt(r.car.x)) * 0.7,
        squash: r.car.squash,
        wheelSpin: r.car.wheelSpin,
        airborne: r.car.airborne,
        name: r.profile.name,
      },
    });
  }
  cars.push({
    wx: player.x,
    yOff: player.y,
    opts: {
      colour: PLAYER.colour,
      body: PLAYER.body,
      tilt: player.airborne ? 0.08 : Math.atan(slopeAt(player.x)) * 0.7,
      squash: player.squash,
      wheelSpin: player.wheelSpin,
      airborne: player.airborne,
      name: 'YOU',
    },
  });

  const screenParticles = particles.map((p) => ({
    sx: worldToScreenX(p.wx, camLeft),
    sy: worldToScreenY(p.wy),
    life: p.life,
    size: p.size,
  }));

  drawScene(ctx, camLeft, scenery, cars, screenParticles);

  if (state === 'racing' || state === 'paused' || state === 'countdown') {
    drawHud(ctx, {
      lap: Math.min(lap, CONFIG.laps),
      position: playerPosition(player, rivals),
      raceTime,
      speedKmh: speedKmh(player),
      boost,
      order,
      raceDistance: CONFIG.laps * L,
    });
  }

  if (state === 'title') {
    const btn = drawTitle(ctx, bestTime);
    buttons.register([{ ...btn, onClick: startRace }]);
  } else if (state === 'countdown') {
    drawCountdown(ctx, countdownShown, countdownShown === 'GO!' ? 'GO GO GO!' : 'Get ready…');
  } else if (state === 'paused') {
    drawPaused(ctx);
  } else if (state === 'results' && result) {
    const btn = drawResults(ctx, result);
    buttons.register([{ ...btn, onClick: startRace }]);
  }
}

// ------------------------------------------------------------ playtest hook

const testErrors = [];
window.addEventListener('error', (e) => testErrors.push(String(e.message || e.error)));

function runAutotest() {
  const log = [];
  const samples = [];
  let phase = 'start';
  let phaseT = 0;
  let lastRaceTime = 0;
  input.press('ArrowUp');
  input.press('Enter');
  const started = performance.now();
  const timer = window.setInterval(() => {
    const t = (performance.now() - started) / 1000;
    phaseT = t;
    if (phase === 'start' && state !== 'title') {
      phase = 'pause-test';
      log.push('started');
    }
    if (phase === 'pause-test' && state === 'racing' && raceTime > 4) {
      input.press('KeyP');
      window.setTimeout(() => {
        log.push(`pause:${state === 'paused' ? 'ok' : 'FAIL(' + state + ')'}`);
        input.press('KeyP');
      }, 400);
      phase = 'restart-test';
    }
    if (phase === 'restart-test' && state === 'racing' && raceTime > 9 && lastRaceTime < raceTime) {
      input.press('KeyR');
      window.setTimeout(() => {
        log.push(`restart:${state === 'countdown' || state === 'racing' ? 'ok' : 'FAIL(' + state + ')'}`);
      }, 900);
      phase = 'race';
    }
    if (phase === 'race') {
      // Boost in bursts: on for 2s, off for 3s.
      if (Math.floor(t) % 5 < 2) input.press('Space');
      else input.release('Space');
      if (state === 'racing') {
        samples.push(playerPosition(player, rivals));
        lastRaceTime = raceTime;
      }
      if (state === 'results') {
        finishAutotest('finished', log, samples);
        return;
      }
      if (t > 300) {
        finishAutotest('timeout', log, samples);
        return;
      }
    }
    void phaseT;
  }, 100);

  function finishAutotest(outcome, logLines, positionSamples) {
    window.clearInterval(timer);
    const positionsSeen = [...new Set(positionSamples)];
    const report = {
      outcome,
      state,
      lap,
      raceTime: Number(raceTime.toFixed(2)),
      result,
      positionsSeen,
      jumps,
      log: logLines,
      errors: testErrors,
      topSpeed,
    };
    const el = document.getElementById('test-result');
    if (el) el.textContent = JSON.stringify(report);
    document.title = 'AUTOTEST DONE';
    window.__autotest = report;
  }
}

// ------------------------------------------------------------------- boot

if (modes.shot) {
  applyShot(modes.shot);
} else {
  state = 'title';
}

if (modes.autotest) {
  window.setTimeout(runAutotest, 300);
}

requestAnimationFrame(frame);

// Handle for manual and automated testing: live race state, read-only.
window.DUNE = {
  get state() {
    return state;
  },
  get lap() {
    return lap;
  },
  get raceTime() {
    return raceTime;
  },
  get position() {
    return playerPosition(player, rivals);
  },
  get speedKmh() {
    return speedKmh(player);
  },
  get boost() {
    return boost;
  },
  get jumps() {
    return jumps;
  },
  get result() {
    return result;
  },
  startRace,
  get playerX() {
    return player.x;
  },
  get playerDistance() {
    return player.distance;
  },
};
