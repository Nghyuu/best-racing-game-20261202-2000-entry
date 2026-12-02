// Ember Ridge GP — heads-up display, minimap and menus.
// One job: everything drawn in screen space, kept off the road.

import { VIEW_WIDTH, VIEW_HEIGHT, TOTAL_LAPS } from "./config.js";
import { track, raceProgress } from "./track.js";
import { playerSpeedKmh } from "./car.js";

export function formatRaceTime(seconds) {
  if (seconds === null || seconds === undefined || !isFinite(seconds)) return "--:--.---";
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  const whole = Math.floor(rest);
  const millis = Math.floor((rest - whole) * 1000);
  return `${minutes}:${String(whole).padStart(2, "0")}.${String(millis).padStart(3, "0")}`;
}

function ordinal(position) {
  return ["1st", "2nd", "3rd", "4th"][position - 1] || `${position}th`;
}

// Race order right now, by road covered (laps + fraction).
export function raceOrder(game) {
  const cars = [
    { car: game.player, isPlayer: true },
    ...game.rivals.map((car) => ({ car, isPlayer: false })),
  ];
  cars.sort((a, b) => {
    const pa = a.car.finished ? 100 - (a.car.finishTime || 0) : raceProgress(a.car);
    const pb = b.car.finished ? 100 - (b.car.finishTime || 0) : raceProgress(b.car);
    return pb - pa;
  });
  return cars;
}

export function playerPosition(game) {
  const order = raceOrder(game);
  return order.findIndex((entry) => entry.isPlayer) + 1;
}

function drawTopBar(ctx, game) {
  const player = game.player;
  const speed = Math.round(playerSpeedKmh(player));
  const position = playerPosition(game);
  const lapShown = Math.min(player.lap + 1, TOTAL_LAPS);

  ctx.save();
  // Bar.
  ctx.fillStyle = "rgba(12, 16, 12, 0.82)";
  ctx.fillRect(0, 0, VIEW_WIDTH, 64);
  ctx.fillStyle = "#ffcf3d";
  ctx.fillRect(0, 64, VIEW_WIDTH, 3);

  ctx.textBaseline = "middle";
  ctx.textAlign = "left";

  // Lap counter.
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 26px sans-serif";
  ctx.fillText(`LAP ${lapShown}/${TOTAL_LAPS}`, 20, 26);
  ctx.fillStyle = "#9fb3a0";
  ctx.font = "15px sans-serif";
  ctx.fillText("EMBER RIDGE GP", 20, 50);

  // Speed readout.
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 38px sans-serif";
  ctx.fillText(`${speed}`, VIEW_WIDTH / 2 - 30, 32);
  ctx.fillStyle = "#9fb3a0";
  ctx.font = "15px sans-serif";
  ctx.fillText("km/h", VIEW_WIDTH / 2 + 42, 34);

  // Position.
  ctx.textAlign = "right";
  ctx.fillStyle = position === 1 ? "#ffcf3d" : "#ffffff";
  ctx.font = "bold 30px sans-serif";
  ctx.fillText(ordinal(position), VIEW_WIDTH - 230, 26);
  ctx.fillStyle = "#9fb3a0";
  ctx.font = "14px sans-serif";
  ctx.fillText("POSITION", VIEW_WIDTH - 230, 50);

  // Lap times and race clock.
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffffff";
  ctx.font = "15px sans-serif";
  const currentLap = game.raceTime - player.lapStartTime;
  ctx.fillText(`LAP ${formatRaceTime(currentLap)}`, 220, 24);
  ctx.fillStyle = "#9fb3a0";
  ctx.fillText(`BEST ${formatRaceTime(player.bestLapTime)}`, 220, 48);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(`RACE ${formatRaceTime(game.raceTime)}`, 470, 24);
  ctx.fillStyle = player.offTrack ? "#ff8a5c" : "#9fb3a0";
  ctx.fillText(player.offTrack ? "OFF TRACK — SLOW" : player.drifting ? "DRIFT!" : "", 470, 48);

  ctx.restore();
}

function drawMinimap(ctx, game) {
  const boxW = 210;
  const boxH = 120;
  const boxX = VIEW_WIDTH - boxW - 16;
  const boxY = 80;
  const scale = Math.min(boxW / track.worldWidth, boxH / track.worldHeight) * 0.92;
  const offsetX = boxX + (boxW - track.worldWidth * scale) / 2;
  const offsetY = boxY + (boxH - track.worldHeight * scale) / 2;

  ctx.save();
  ctx.fillStyle = "rgba(12, 16, 12, 0.72)";
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, boxH, 8);
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
  ctx.lineWidth = 1;
  ctx.stroke();

  // The loop, shrunk.
  ctx.beginPath();
  for (let i = 0; i <= track.count; i++) {
    const p = track.centre[i % track.count];
    const x = offsetX + p[0] * scale;
    const y = offsetY + p[1] * scale;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.strokeStyle = "#e8e4da";
  ctx.lineWidth = 4;
  ctx.stroke();

  // Start line tick.
  const start = track.centre[0];
  ctx.fillStyle = "#ffcf3d";
  ctx.beginPath();
  ctx.arc(offsetX + start[0] * scale, offsetY + start[1] * scale, 4, 0, Math.PI * 2);
  ctx.fill();

  const dot = (car, color, radius) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(offsetX + car.x * scale, offsetY + car.y * scale, radius, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const rival of game.rivals) dot(rival, rival.color, 3.5);
  dot(game.player, "#ffcf3d", 5);
  ctx.strokeStyle = "#141414";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(offsetX + game.player.x * scale, offsetY + game.player.y * scale, 5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function drawHud(ctx, game) {
  drawTopBar(ctx, game);
  drawMinimap(ctx, game);
}

// Start lights: three red lamps, then green. Returns nothing; the
// race only starts when the lamps say GO.
export function drawStartLights(ctx, step) {
  const lampY = 120;
  const lampR = 26;
  const gap = 74;
  const startX = VIEW_WIDTH / 2 - gap;
  ctx.save();
  ctx.fillStyle = "rgba(12, 16, 12, 0.85)";
  ctx.beginPath();
  ctx.roundRect(VIEW_WIDTH / 2 - 150, lampY - 44, 300, 88, 12);
  ctx.fill();
  for (let i = 0; i < 3; i++) {
    const lit = step === 3 || i < step;
    const green = step === 3;
    ctx.fillStyle = lit
      ? green
        ? "#37d67a"
        : "#ff3b30"
      : "#3a3a3a";
    ctx.beginPath();
    ctx.arc(startX + i * gap, lampY, lampR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 20px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(step === 3 ? "GO!" : "GET READY…", VIEW_WIDTH / 2, lampY + 34);
  ctx.restore();
}

// Title screen over the grid. Returns the START button rectangle.
export function drawTitleScreen(ctx, game) {
  ctx.save();
  ctx.fillStyle = "rgba(8, 12, 8, 0.55)";
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffcf3d";
  ctx.font = "bold 74px sans-serif";
  ctx.fillText("EMBER RIDGE GP", VIEW_WIDTH / 2, 190);
  ctx.fillStyle = "#ffffff";
  ctx.font = "26px sans-serif";
  ctx.fillText("3 laps · 4 cars · one ridge road", VIEW_WIDTH / 2, 238);

  ctx.font = "18px sans-serif";
  ctx.fillStyle = "#d8e2d8";
  ctx.fillText("Arrow keys / WASD to drive · brake early, drift the hairpin", VIEW_WIDTH / 2, 300);
  ctx.fillText("R restart · P pause · M mute", VIEW_WIDTH / 2, 328);

  // One-line field legend, each name in its own colour.
  const legend = [
    ["YOU", "#ffcf3d"],
    ["ASH", "#ff5a4e"],
    ["IVY", "#4ecbff"],
    ["MOSS", "#7ee081"],
  ];
  ctx.font = "bold 18px sans-serif";
  const pieces = legend.map(([name]) => `${name}  `);
  const totalWidth = pieces.reduce((sum, piece) => sum + ctx.measureText(piece).width, 0);
  let cursorX = VIEW_WIDTH / 2 - totalWidth / 2;
  for (let i = 0; i < legend.length; i++) {
    ctx.fillStyle = legend[i][1];
    ctx.textAlign = "left";
    ctx.fillText(pieces[i], cursorX, 372);
    cursorX += ctx.measureText(pieces[i]).width;
  }

  const button = {
    x: VIEW_WIDTH / 2 - 130,
    y: 510,
    width: 260,
    height: 62,
  };
  ctx.fillStyle = "#ffcf3d";
  ctx.beginPath();
  ctx.roundRect(button.x, button.y, button.width, button.height, 10);
  ctx.fill();
  ctx.fillStyle = "#141414";
  ctx.font = "bold 26px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("START RACE", VIEW_WIDTH / 2, button.y + button.height / 2 + 1);
  ctx.restore();
  return button;
}

export function drawPauseScreen(ctx) {
  ctx.save();
  ctx.fillStyle = "rgba(8, 12, 8, 0.6)";
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 54px sans-serif";
  ctx.fillText("PAUSED", VIEW_WIDTH / 2, VIEW_HEIGHT / 2 - 10);
  ctx.font = "20px sans-serif";
  ctx.fillStyle = "#d8e2d8";
  ctx.fillText("Press P to resume · R to restart", VIEW_WIDTH / 2, VIEW_HEIGHT / 2 + 34);
  ctx.restore();
}

// Results table after the flag. Returns the RACE AGAIN button.
export function drawResultsScreen(ctx, game) {
  const order = raceOrder(game);
  ctx.save();
  ctx.fillStyle = "rgba(8, 12, 8, 0.78)";
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const playerEntry = order.find((e) => e.isPlayer);
  const playerPlace = order.indexOf(playerEntry) + 1;
  ctx.fillStyle = playerPlace === 1 ? "#ffcf3d" : "#ffffff";
  ctx.font = "bold 56px sans-serif";
  ctx.fillText(
    playerPlace === 1 ? "YOU WIN THE RIDGE!" : `FINISHED ${ordinal(playerPlace).toUpperCase()}`,
    VIEW_WIDTH / 2,
    130,
  );
  ctx.fillStyle = "#d8e2d8";
  ctx.font = "22px sans-serif";
  ctx.fillText(
    `Total ${formatRaceTime(game.player.finishTime)} · Best lap ${formatRaceTime(game.player.bestLapTime)}`,
    VIEW_WIDTH / 2,
    172,
  );

  // Table.
  const tableX = VIEW_WIDTH / 2 - 330;
  const tableY = 220;
  const rowH = 52;
  ctx.textAlign = "left";
  order.forEach((entry, i) => {
    const y = tableY + i * rowH;
    ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.07)" : "rgba(255,255,255,0.02)";
    ctx.fillRect(tableX, y, 660, rowH - 6);
    ctx.fillStyle = entry.car.color;
    ctx.beginPath();
    ctx.arc(tableX + 30, y + 23, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 22px sans-serif";
    ctx.fillText(`${i + 1}. ${entry.car.name}`, tableX + 54, y + 23);
    ctx.textAlign = "right";
    ctx.font = "20px sans-serif";
    ctx.fillText(
      entry.car.finished ? formatRaceTime(entry.car.finishTime) : "DNF",
      tableX + 640,
      y + 23,
    );
    ctx.textAlign = "left";
  });

  const button = {
    x: VIEW_WIDTH / 2 - 130,
    y: tableY + order.length * rowH + 30,
    width: 260,
    height: 58,
  };
  ctx.fillStyle = "#ffcf3d";
  ctx.beginPath();
  ctx.roundRect(button.x, button.y, button.width, button.height, 10);
  ctx.fill();
  ctx.fillStyle = "#141414";
  ctx.font = "bold 24px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("RACE AGAIN", VIEW_WIDTH / 2, button.y + button.height / 2 + 1);
  ctx.restore();
  return button;
}

// Small toast line near the bottom of the screen.
export function drawToast(ctx, message) {
  if (!message) return;
  ctx.save();
  ctx.font = "bold 22px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const width = ctx.measureText(message).width + 36;
  ctx.fillStyle = "rgba(12, 16, 12, 0.85)";
  ctx.beginPath();
  ctx.roundRect(VIEW_WIDTH / 2 - width / 2, VIEW_HEIGHT - 64, width, 40, 8);
  ctx.fill();
  ctx.fillStyle = "#ffcf3d";
  ctx.fillText(message, VIEW_WIDTH / 2, VIEW_HEIGHT - 43);
  ctx.restore();
}
