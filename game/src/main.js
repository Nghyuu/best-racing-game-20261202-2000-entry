// Neon Coast Rush — game state, the race loop and the rules.
// Wires config, track, traffic, input, sound and rendering together.

import {
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  SEGMENT_LENGTH,
  ROAD_HALF_WIDTH,
  TOP_SPEED,
  OFFROAD_TOP_SPEED,
  ACCELERATION,
  BRAKING,
  NATURAL_DECEL,
  OFFROAD_DECEL,
  CENTRIFUGAL,
  BOOST_MULTIPLIER,
  BOOST_DRAIN_PER_SECOND,
  BOOST_PAD_REFILL,
  STEER_SPEED,
  TOTAL_LAPS,
} from './config.js';
import { buildTrack, findSegment } from './track.js';
import { spawnTraffic, spawnRivals, racePosition, ordinal } from './traffic.js';
import { Input } from './input.js';
import { SoundEngine } from './audio.js';
import { drawWorld, drawHud, drawTitle, drawCountdown, drawFinish, formatTime } from './render.js';

const COUNTDOWN_STEP = 0.85;

function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

/** A fresh race: player on the grid, rivals beside, traffic ahead. */
function freshRace(track) {
  return {
    phase: 'title', // title | countdown | racing | finished
    countdown: 0,
    countdownLabel: '3',
    lap: 1,
    raceTime: 0,
    boost: 1,
    boosting: false,
    steer: 0,
    topSpeedKmh: 0,
    position: 4,
    player: { x: 0, z: 0, speed: 0 },
    rivals: spawnRivals(),
    traffic: spawnTraffic(track, 14),
    time: 0,
    best: null,
  };
}

class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.track = buildTrack();
    this.state = freshRace(this.track);
    this.input = new Input();
    this.sound = new SoundEngine();
    this.lastTimestamp = 0;
    this.bestFinish = null;
    this._loop = (timestamp) => this.frame(timestamp);

    canvas.addEventListener('click', () => {
      this.sound.ensure();
      if (this.state.phase === 'title') this.startCountdown();
    });
    requestAnimationFrame(this._loop);
  }

  startCountdown() {
    this.state = freshRace(this.track);
    this.state.best = this.bestFinish;
    this.state.phase = 'countdown';
    this.state.countdown = 0;
    this.state.countdownLabel = '3';
    this.sound.ensure();
    this.sound.beep(false);
  }

  /** Advances the countdown; returns the label to show, or null when done. */
  advanceCountdown(dt) {
    const s = this.state;
    s.countdown += dt;
    const step = Math.floor(s.countdown / COUNTDOWN_STEP);
    const labels = ['3', '2', '1', 'GO!'];
    const label = labels[Math.min(step, 3)];
    if (label !== s.countdownLabel) {
      s.countdownLabel = label;
      this.sound.beep(label === 'GO!');
    }
    if (s.countdown >= COUNTDOWN_STEP * 3.5) {
      s.phase = 'racing';
      s.countdownLabel = '';
    }
    return label;
  }

  update(dt) {
    const s = this.state;
    const player = s.player;
    const playerSegment = findSegment(this.track, player.z);
    const speedFraction = player.speed / TOP_SPEED;

    // Pedals.
    if (this.input.up) player.speed += ACCELERATION * dt;
    else if (this.input.down) player.speed += BRAKING * dt;
    else player.speed += NATURAL_DECEL * dt;

    // Boost: Space spends the meter for a surge of speed and speed lines.
    s.boosting = false;
    if (this.input.boost && s.boost > 0 && player.speed > TOP_SPEED * 0.3) {
      s.boosting = true;
      s.boost = Math.max(0, s.boost - BOOST_DRAIN_PER_SECOND * dt);
      player.speed += ACCELERATION * (BOOST_MULTIPLIER - 1) * dt;
    }

    // Curves push the car outward; steering fights it.
    s.steer = this.input.steerDirection();
    const dx = dt * STEER_SPEED * speedFraction;
    player.x += dx * s.steer;
    player.x -= dx * speedFraction * playerSegment.curve * CENTRIFUGAL;

    // Off the road the car scrubs speed down to the off-road pace, no lower.
    const offroad = Math.abs(player.x) > 1;
    if (offroad && player.speed > OFFROAD_TOP_SPEED) {
      player.speed += OFFROAD_DECEL * dt;
      if (player.speed < OFFROAD_TOP_SPEED) player.speed = OFFROAD_TOP_SPEED;
    }
    player.speed = clamp(player.speed, 0, TOP_SPEED * BOOST_MULTIPLIER);

    // Boost pads refill the meter when the car rolls over one.
    if (playerSegment.pad && Math.abs(player.x) < 1 && player.speed > 0) {
      s.boost = Math.min(1, s.boost + BOOST_PAD_REFILL * dt);
    }

    // Move along the road; crossing the start slice completes a lap.
    player.z += player.speed * dt;
    if (player.z >= this.track.trackLength) {
      player.z -= this.track.trackLength;
      s.lap += 1;
    }
    player.x = clamp(player.x, -2.2, 2.2);

    // Traffic: slow cars cruise on; a bump costs speed and shakes the car.
    for (const car of s.traffic) {
      car.update(dt);
      if (car.z > this.track.trackLength) car.z -= this.track.trackLength;
      const dz = Math.abs(car.z - player.z);
      const near = dz < SEGMENT_LENGTH * 0.9 || dz > this.track.trackLength - SEGMENT_LENGTH * 0.9;
      if (near && Math.abs(car.offset - player.x) < 0.55 && player.speed > car.speed) {
        player.speed = car.speed * 0.55;
        player.x += player.x < car.offset ? -0.12 : 0.12;
        this.sound.thud();
      }
    }

    // Rivals race their own laps; a rival crossing the line records its time.
    const playerProgress = (s.lap - 1) * this.track.trackLength + player.z;
    for (const rival of s.rivals) {
      rival.update(dt, playerProgress, this.track.trackLength);
      if (!rival.finished && rival.lap >= TOTAL_LAPS) {
        rival.finished = true;
        rival.finishTime = s.raceTime;
      }
    }
    s.position = racePosition(playerProgress, s.rivals);

    // Race clock and top speed.
    s.raceTime += dt;
    const kmh = (player.speed / TOP_SPEED) * 320;
    if (kmh > s.topSpeedKmh) s.topSpeedKmh = kmh;

    // Finish: the player crosses the line on lap 3.
    if (s.lap > TOTAL_LAPS) {
      s.phase = 'finished';
      s.lap = TOTAL_LAPS;
      const finishText = `${ordinal(s.position)} — ${formatTime(s.raceTime)}`;
      this.bestFinish = finishText;
      s.best = finishText;
      for (const rival of s.rivals) {
        if (!rival.finished) {
          rival.finished = true;
          rival.finishTime = null;
        }
      }
    }

    this.sound.update(speedFraction, s.boosting);
  }

  frame(timestamp) {
    requestAnimationFrame(this._loop);
    const dt = Math.min(0.05, (timestamp - this.lastTimestamp) / 1000 || 0.016);
    this.lastTimestamp = timestamp;
    const s = this.state;
    s.time += dt;

    if (this.input.takeEnter()) {
      if (s.phase === 'title' || s.phase === 'finished') this.startCountdown();
    }
    if (this.input.takeMute()) {
      this.sound.muted = !this.sound.muted;
    }

    let countdownLabel = '';
    if (s.phase === 'countdown') countdownLabel = this.advanceCountdown(dt) ?? '';
    else if (s.phase === 'racing') this.update(dt);

    // Draw the world for every phase so the title sits over a live road.
    const view = {
      player: s.player,
      traffic: s.traffic,
      rivals: s.rivals,
      time: s.time,
      steer: s.steer,
      boosting: s.boosting,
    };
    drawWorld(this.ctx, view, this.track);

    if (s.phase === 'title') {
      drawTitle(this.ctx, this.bestFinish);
    } else if (s.phase === 'countdown') {
      drawCountdown(this.ctx, countdownLabel);
      drawHud(this.ctx, this.hudState());
    } else if (s.phase === 'racing') {
      drawHud(this.ctx, this.hudState());
    } else if (s.phase === 'finished') {
      drawHud(this.ctx, this.hudState());
      drawFinish(this.ctx, this.finishState());
    }
  }

  hudState() {
    const s = this.state;
    return {
      player: s.player,
      lap: s.lap,
      position: s.position,
      raceTime: s.raceTime,
      boost: s.boost,
      boosting: s.boosting,
      rivals: s.rivals,
      trackLength: this.track.trackLength,
    };
  }

  finishState() {
    const s = this.state;
    return {
      position: s.position,
      raceTime: s.raceTime,
      topSpeedKmh: s.topSpeedKmh,
      rivals: s.rivals,
    };
  }
}

const canvas = document.getElementById('game');
canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;
const game = new Game(canvas);

// A small test hook for automated playtests: warp the race to a chosen lap
// and distance, refill boost, or jump straight to the finish straight.
// It only moves the race state; it changes no rule of the game.
window.__neonCoast = {
  game,
  state: () => game.state,
  warpTo(lap, z) {
    const s = game.state;
    s.phase = 'racing';
    s.lap = lap;
    s.player.z = z;
    s.player.speed = TOP_SPEED * 0.7;
    s.player.x = 0;
    for (const rival of s.rivals) {
      rival.lap = lap - 1;
      rival.z = z * 0.9;
      rival.totalProgress = (lap - 1) * game.track.trackLength + rival.z;
    }
  },
  boost() {
    game.state.boost = 1;
  },
};
