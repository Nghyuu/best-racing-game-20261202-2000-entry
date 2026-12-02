// Ember Ridge GP — game loop and state machine.
// One job: own the race states (title, countdown, racing, paused,
// results) and step the world once per frame.

import { VIEW_WIDTH, VIEW_HEIGHT, TOTAL_LAPS, DRIVERS } from "./config.js";
import { raceProgress, track } from "./track.js";
import { createPlayerCar, stepPlayerCar, placeOnGrid, playerSpeedKmh } from "./car.js";
import { createRivalCar, stepRivalCar, placeRivalOnGrid, resolveCarCollision } from "./rivals.js";
import { drawWorld, drawSpeedLines, TITLE_CAMERA } from "./render.js";
import { createInput } from "./input.js";
import { createAudio } from "./audio.js";
import {
  drawHud,
  drawTitleScreen,
  drawStartLights,
  drawPauseScreen,
  drawResultsScreen,
  drawToast,
} from "./hud.js";
import { applyShotMode } from "./shots.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
canvas.width = VIEW_WIDTH;
canvas.height = VIEW_HEIGHT;

const input = createInput(canvas);
const audio = createAudio();

function buildCars() {
  const player = createPlayerCar(0, 0, 0);
  const rivals = DRIVERS.slice(1).map((driver, i) => createRivalCar(driver, i + 1));
  return { player, rivals };
}

const game = {
  state: "title",
  player: null,
  rivals: [],
  raceTime: 0,
  countdownStep: 0,
  countdownTimer: 0,
  finishDelay: 0,
  toast: "",
  toastTimer: 0,
  titleButton: null,
  resultsButton: null,
  shotMode: null,

  playerProgress() {
    return raceProgress(this.player);
  },
  resolveCollisions() {
    const cars = [this.player, ...this.rivals];
    for (let i = 0; i < cars.length; i++) {
      for (let j = i + 1; j < cars.length; j++) {
        resolveCarCollision(cars[i], cars[j]);
      }
    }
  },
};

// Read-only handle for playtesting and debugging: the live game state
// and the track, exposed so an automated driver can read them.
window.__emberRidge = game;
window.__emberTrack = track;

function resetRace() {
  const cars = buildCars();
  game.player = cars.player;
  game.rivals = cars.rivals;
  placeOnGrid(game.player, 0);
  game.rivals.forEach((rival, i) => placeRivalOnGrid(rival, i + 1));
  game.raceTime = 0;
  game.countdownStep = 0;
  game.countdownTimer = 0;
  game.finishDelay = 0;
  game.toast = "";
  game.toastTimer = 0;
  game.state = "countdown";
  audio.countdownBeep(0);
}

function showToast(message, seconds = 2) {
  game.toast = message;
  game.toastTimer = seconds;
}

function stepCountdown(dt) {
  game.countdownTimer += dt;
  const step = Math.floor(game.countdownTimer / 0.8);
  if (step !== game.countdownStep && step <= 3) {
    game.countdownStep = step;
    audio.countdownBeep(step);
  }
  if (game.countdownTimer >= 3.2) {
    game.state = "racing";
    game.countdownStep = 3;
    showToast("GO!");
  }
}

function stepRacing(dt) {
  const drive = input.driveState();
  const lapsDone = stepPlayerCar(game.player, drive, dt, game.raceTime);
  game.raceTime += dt;
  for (const rival of game.rivals) {
    stepRivalCar(rival, dt, game.raceTime, game.playerProgress());
  }
  game.resolveCollisions();

  if (lapsDone > 0) {
    if (game.player.lap === 1) showToast("LAP 2");
    else if (game.player.lap === 2) showToast("FINAL LAP!");
  }

  audio.update(playerSpeedKmh(game.player), game.player.drifting, game.player.scraping);

  if (game.toastTimer > 0) game.toastTimer -= dt;

  // The player has crossed the line after lap 3. Let the field
  // finish, then show the results.
  if (game.player.finished) {
    game.finishDelay += dt;
    const everyoneDone =
      game.rivals.every((rival) => rival.finished) || game.finishDelay > 25;
    if (everyoneDone) {
      game.state = "results";
      audio.stopEngine();
    }
  }
}

function render() {
  ctx.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  // On the title screen the camera pulls back to show the whole
  // circuit; everywhere else it follows the player.
  const camera = game.state === "title" ? TITLE_CAMERA : null;
  drawWorld(ctx, game, camera);

  if (game.state === "title") {
    game.titleButton = drawTitleScreen(ctx, game);
  } else if (game.state === "countdown") {
    drawHud(ctx, game);
    drawStartLights(ctx, game.countdownStep);
  } else if (game.state === "racing" || game.state === "paused") {
    drawHud(ctx, game);
    drawSpeedLines(ctx, playerSpeedKmh(game.player), game.raceTime * 1000);
    if (game.state === "paused") drawPauseScreen(ctx);
    if (game.toastTimer > 0) drawToast(ctx, game.toast);
  } else if (game.state === "results") {
    game.resultsButton = drawResultsScreen(ctx, game);
  }
}

// Edge-triggered keys: pressed this frame but not last frame.
const previousKeys = new Set();
function pressedEdge(key) {
  const now = input.pressed(key);
  const was = previousKeys.has(key);
  if (now) previousKeys.add(key);
  else previousKeys.delete(key);
  return now && !was;
}

function handleGlobalKeys() {
  if (pressedEdge("m")) audio.toggleMute();
  if (pressedEdge("r") && game.state !== "title") {
    resetRace();
    return;
  }
  if (pressedEdge("p")) {
    if (game.state === "racing") {
      game.state = "paused";
      audio.stopEngine();
    } else if (game.state === "paused") {
      game.state = "racing";
    }
    return;
  }
  if (pressedEdge("enter")) {
    if (game.state === "title") resetRace();
    else if (game.state === "results") resetRace();
  }
  // Any key or click unlocks audio on first use.
  if (input.keys.size > 0) audio.unlock();
}

function handleClicks() {
  for (const click of input.takeClicks()) {
    audio.unlock();
    if (game.state === "title" && game.titleButton) {
      const b = game.titleButton;
      if (click.x >= b.x && click.x <= b.x + b.width && click.y >= b.y && click.y <= b.y + b.height) {
        resetRace();
        return;
      }
    }
    if (game.state === "results" && game.resultsButton) {
      const b = game.resultsButton;
      if (click.x >= b.x && click.x <= b.x + b.width && click.y >= b.y && click.y <= b.y + b.height) {
        resetRace();
        return;
      }
    }
  }
}

let lastTime = 0;
function frame(timestamp) {
  const dt = Math.min(0.05, (timestamp - lastTime) / 1000 || 0.016);
  lastTime = timestamp;

  if (game.shotMode) {
    // Frozen deterministic scene: render only.
    render();
    requestAnimationFrame(frame);
    return;
  }

  handleGlobalKeys();
  handleClicks();

  if (game.state === "countdown") stepCountdown(dt);
  else if (game.state === "racing") stepRacing(dt);

  render();
  requestAnimationFrame(frame);
}

// Boot: cars on the grid, title screen up.
function resetRaceToTitle() {
  const cars = buildCars();
  game.player = cars.player;
  game.rivals = cars.rivals;
  placeOnGrid(game.player, 0);
  game.rivals.forEach((rival, i) => placeRivalOnGrid(rival, i + 1));
  game.state = "title";
}

resetRaceToTitle();

const params = new URLSearchParams(window.location.search);
const shot = params.get("shot");
if (shot) {
  game.shotMode = shot;
  applyShotMode(game, shot);
  render();
}
requestAnimationFrame(frame);
