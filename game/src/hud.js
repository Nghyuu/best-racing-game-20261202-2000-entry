// Dune Rush Rally — the interface.
// Big, high-contrast panels that stay off the road: lap and position top
// left, race time top centre, speed bottom right, boost beside it, and a
// progress bar along the bottom showing all four cars. Title, countdown,
// pause and results are overlays on the same scene.

import { CONFIG, COLOURS } from './config.js';

const W = 1280;
const H = 720;

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLOURS.hudPanel;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
}

function label(ctx, text, x, y, size, colour, align = 'left') {
  ctx.fillStyle = colour || COLOURS.hudText;
  ctx.font = `bold ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '--:--.--';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

const POSITION_WORDS = { 1: '1st', 2: '2nd', 3: '3rd', 4: '4th' };
const POSITION_COLOURS = { 1: '#ffd94d', 2: '#dfe6ea', 3: '#e09a5a', 4: '#ffffff' };

// The racing HUD: lap, position, time, speed, boost, progress bar.
export function drawHud(ctx, state) {
  const { lap, position, raceTime, speedKmh, boost, order, raceDistance } = state;

  // Top left: LAP and POSITION.
  panel(ctx, 16, 14, 300, 92);
  label(ctx, `LAP ${lap}/${CONFIG.laps}`, 32, 52, 34);
  label(ctx, POSITION_WORDS[position] || `${position}th`, 32, 92, 30, POSITION_COLOURS[position] || '#ffffff');
  label(ctx, 'POSITION', 190, 92, 15, '#b8c4cc');

  // Top centre: race time.
  panel(ctx, W / 2 - 130, 14, 260, 56);
  label(ctx, formatTime(raceTime), W / 2, 54, 32, COLOURS.hudText, 'center');

  // Bottom right: speed, big enough to read at a glance.
  panel(ctx, W - 250, H - 108, 234, 92);
  label(ctx, `${speedKmh}`, W - 132, H - 42, 54, COLOURS.hudAccent, 'center');
  label(ctx, 'km/h', W - 44, H - 42, 18, '#b8c4cc', 'center');

  // Boost meter: label on its own row, fill bar beneath it.
  panel(ctx, W - 250, H - 158, 234, 42);
  label(ctx, 'BOOST  [SPACE]', W - 238, H - 138, 12, '#b8c4cc');
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(W - 238, H - 132, 210, 10);
  ctx.fillStyle = boost > 25 ? COLOURS.boostFull : COLOURS.boostLow;
  ctx.beginPath();
  ctx.roundRect(W - 238, H - 132, 210 * (boost / 100), 10, 5);
  ctx.fill();

  // Progress bar along the bottom: the whole race, all four cars.
  const barX = 16;
  const barW = W - 282;
  const barY = H - 34;
  panel(ctx, barX - 6, barY - 8, barW + 12, 30);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(barX, barY, barW, 6);
  // Finish flag at the end of the bar.
  label(ctx, '🏁', barX + barW + 2, barY + 8, 14, '#ffffff');
  let lastLabelX = -100;
  for (const entry of order) {
    const frac = Math.min(1, entry.distance / raceDistance);
    const x = barX + frac * barW;
    ctx.fillStyle = entry.colour;
    ctx.beginPath();
    ctx.arc(x, barY + 3, entry.name === 'YOU' ? 8 : 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Name labels, skipped when they would collide with the last one.
    if (x - lastLabelX >= 36) {
      label(ctx, entry.name, x, barY - 14, 11, '#ffffff', 'center');
      lastLabelX = x;
    }
  }
}

// Countdown digits over the scene.
export function drawCountdown(ctx, text, sub) {
  ctx.fillStyle = 'rgba(12, 20, 28, 0.45)';
  ctx.fillRect(0, 0, W, H);
  label(ctx, text, W / 2, H / 2 + 40, 150, text === 'GO!' ? COLOURS.boostFull : COLOURS.hudAccent, 'center');
  if (sub) label(ctx, sub, W / 2, H / 2 + 100, 26, '#ffffff', 'center');
}

// Title screen: name, what to do, controls, best time, start button.
export function drawTitle(ctx, bestTime) {
  ctx.fillStyle = 'rgba(12, 20, 28, 0.45)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 380, 84, 760, 480);
  label(ctx, 'DUNE RUSH RALLY', W / 2, 168, 58, COLOURS.hudAccent, 'center');
  label(ctx, 'A 3-lap hill-climb rally across the dunes. Beat Zara, Milo and Nova', W / 2, 212, 20, '#ffffff', 'center');
  label(ctx, 'to the finish flag — jumps included, landings not guaranteed.', W / 2, 240, 20, '#ffffff', 'center');
  label(ctx, 'DRIVE', W / 2 - 300, 300, 18, COLOURS.hudAccent);
  label(ctx, '↑ / →  throttle      ↓ / ←  brake & reverse      SPACE  boost', W / 2 - 300, 330, 19);
  label(ctx, 'PAUSE', W / 2 - 300, 372, 18, COLOURS.hudAccent);
  label(ctx, 'P  pause      R  restart      ENTER  start', W / 2 - 300, 402, 19);
  label(ctx, 'WIN', W / 2 - 300, 444, 18, COLOURS.hudAccent);
  label(ctx, 'Finish 3 laps first. Boost recharges — spend it on the climbs.', W / 2 - 300, 474, 19);
  if (bestTime) label(ctx, `Best time: ${formatTime(bestTime)}`, W / 2, 512, 20, COLOURS.boostFull, 'center');
  // Start button.
  ctx.fillStyle = COLOURS.boostFull;
  ctx.beginPath();
  ctx.roundRect(W / 2 - 110, 520, 220, 52, 12);
  ctx.fill();
  label(ctx, 'START RACE', W / 2, 556, 24, '#0c141c', 'center');
  return { x: W / 2 - 110, y: 520, w: 220, h: 52 };
}

// Pause overlay.
export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(12, 20, 28, 0.55)';
  ctx.fillRect(0, 0, W, H);
  label(ctx, 'PAUSED', W / 2, H / 2, 64, COLOURS.hudAccent, 'center');
  label(ctx, 'P to resume  •  R to restart', W / 2, H / 2 + 48, 22, '#ffffff', 'center');
}

// Results: finishing place, total time, best lap, restart button.
export function drawResults(ctx, result) {
  ctx.fillStyle = 'rgba(12, 20, 28, 0.55)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 360, 130, 720, 420);
  const placeText = result.position === 1 ? 'YOU WIN THE RALLY!' : `YOU FINISHED ${POSITION_WORDS[result.position] || result.position + 'th'}`;
  label(ctx, placeText, W / 2, 212, 44, result.position === 1 ? COLOURS.hudAccent : '#ffffff', 'center');
  label(ctx, `Total time   ${formatTime(result.totalTime)}`, W / 2, 292, 28, '#ffffff', 'center');
  label(ctx, `Best lap   ${formatTime(result.bestLap)}`, W / 2, 336, 28, '#ffffff', 'center');
  label(ctx, `Top speed   ${result.topSpeed} km/h`, W / 2, 380, 28, '#ffffff', 'center');
  if (result.position === 1) {
    label(ctx, 'New best time!', W / 2, 424, 22, COLOURS.boostFull, 'center');
  } else {
    label(ctx, 'Nova is already celebrating. Run it back.', W / 2, 424, 22, '#b8c4cc', 'center');
  }
  ctx.fillStyle = COLOURS.boostFull;
  ctx.beginPath();
  ctx.roundRect(W / 2 - 110, 470, 220, 52, 12);
  ctx.fill();
  label(ctx, 'RACE AGAIN', W / 2, 506, 24, '#0c141c', 'center');
  return { x: W / 2 - 110, y: 470, w: 220, h: 52 };
}
