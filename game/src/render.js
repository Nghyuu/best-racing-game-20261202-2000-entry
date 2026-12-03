// Dune Rush Rally — everything the eye sees.
// A side view of the desert: gradient sky, sun, far mesas drifting slower
// than the near dunes (parallax), the racing line with tyre tracks, cacti
// and rocks, the chequered start/finish gantry, and four rally cars drawn
// from shapes alone — no images anywhere.

import { CONFIG, COLOURS } from './config.js';
import { heightAt, slopeAt } from './terrain.js';

const W = 1280;
const H = 720;

// World x (metres along the lap) to screen x, given the camera's left edge.
export function worldToScreenX(wx, camLeft) {
  return (wx - camLeft) * CONFIG.pixelsPerMetre;
}

// World height (metres above the zero line) to screen y.
export function worldToScreenY(wy) {
  return CONFIG.groundScreenY - wy * CONFIG.pixelsPerMetre;
}

function drawSky(ctx, camX) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, COLOURS.skyTop);
  g.addColorStop(0.55, COLOURS.skyMid);
  g.addColorStop(1, COLOURS.skyLow);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Sun, fixed in the sky.
  ctx.fillStyle = COLOURS.sun;
  ctx.beginPath();
  ctx.arc(1060, 110, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 217, 77, 0.25)';
  ctx.beginPath();
  ctx.arc(1060, 110, 70, 0, Math.PI * 2);
  ctx.fill();

  // A few slow clouds, drifting slower than the world (parallax).
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  const cloudPeriod = 1100;
  const cloudOff = -((camX * 0.12 % cloudPeriod) + cloudPeriod) % cloudPeriod;
  for (let i = 0; i < 4; i++) {
    const cx = cloudOff + i * cloudPeriod + (i % 2) * 260;
    const cy = 90 + (i * 67) % 130;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 70, 20, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 45, cy + 6, 50, 16, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 45, cy + 6, 48, 15, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Far mesas, drifting slowly with the camera (parallax).
  drawMesas(ctx, camX * 0.25, 640, COLOURS.mesaFar, 0.6);
  drawMesas(ctx, camX * 0.45, 640, COLOURS.mesaNear, 0.85);
}

function drawMesas(ctx, offset, baseY, colour, scale) {
  ctx.fillStyle = colour;
  const period = 900;
  const start = -((offset % period) + period) % period - period;
  for (let x = start; x < W + period; x += period) {
    // Flat-topped mesa: sloped sides, wide top, base buried below the dunes.
    const top = baseY - 330 * scale;
    const w = 420 * scale;
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.lineTo(x + 70 * scale, top);
    ctx.lineTo(x + w - 70 * scale, top);
    ctx.lineTo(x + w, baseY);
    ctx.closePath();
    ctx.fill();
    // A smaller second butte beside it.
    const bx = x + 520 * scale;
    const btop = baseY - 210 * scale;
    ctx.beginPath();
    ctx.moveTo(bx, baseY);
    ctx.lineTo(bx + 50 * scale, btop);
    ctx.lineTo(bx + 220 * scale, btop);
    ctx.lineTo(bx + 270 * scale, baseY);
    ctx.closePath();
    ctx.fill();
  }
}

// The dune surface: a filled band from the terrain line down to the
// bottom of the screen, with a darker far dune behind it for depth.
export function drawDunes(ctx, camLeft) {
  const px = CONFIG.pixelsPerMetre;
  const viewMetres = W / px + 4;

  // Far dune ridge, a few metres higher and shifted, in a muted tone.
  ctx.fillStyle = COLOURS.duneFar;
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let sx = 0; sx <= W; sx += 8) {
    const wx = camLeft + sx / px;
    ctx.lineTo(sx, worldToScreenY(heightAt(wx + 90) * 0.55 + 26));
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();

  // Near dune: the racing surface.
  const g = ctx.createLinearGradient(0, 380, 0, H);
  g.addColorStop(0, COLOURS.sandTop);
  g.addColorStop(1, COLOURS.sandDeep);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let sx = 0; sx <= W; sx += 8) {
    const wx = camLeft + sx / px;
    ctx.lineTo(sx, worldToScreenY(heightAt(wx)));
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();

  // Tyre tracks: two dashed dark lines hugging the surface.
  ctx.strokeStyle = COLOURS.tyreTrack;
  ctx.lineWidth = 5;
  ctx.setLineDash([16, 14]);
  for (const lift of [0.4, -0.9]) {
    ctx.beginPath();
    for (let sx = 0; sx <= W; sx += 8) {
      const wx = camLeft + sx / px;
      const y = worldToScreenY(heightAt(wx)) + lift * px;
      if (sx === 0) ctx.moveTo(sx, y);
      else ctx.lineTo(sx, y);
    }
    ctx.stroke();
  }
  ctx.setLineDash([]);
  void viewMetres;
}

function drawScenery(ctx, camLeft, items) {
  const px = CONFIG.pixelsPerMetre;
  const L = CONFIG.trackLength;
  for (const item of items) {
    // Each item repeats every lap: draw the copies near the camera.
    const k0 = Math.floor((camLeft - item.x) / L);
    for (const k of [k0, k0 + 1]) {
      const wx = item.x + k * L;
      const sx = worldToScreenX(wx, camLeft);
      if (sx < -80 || sx > W + 80) continue;
      const groundY = worldToScreenY(heightAt(wx));
      const sy = groundY + item.off * 0.35;
      const s = item.size;
      if (item.kind === 'cactus') drawCactus(ctx, sx, sy, s);
      else if (item.kind === 'rock') drawRock(ctx, sx, sy, s);
      else drawBush(ctx, sx, sy, s);
    }
  }
}

function drawCactus(ctx, x, y, s) {
  ctx.fillStyle = COLOURS.cactus;
  const w = 10 * s;
  const h = 46 * s;
  ctx.fillRect(x - w / 2, y - h, w, h);
  ctx.fillRect(x - w * 1.5, y - h * 0.62, w * 0.9, h * 0.16);
  ctx.fillRect(x - w * 1.5, y - h * 0.62, w * 0.5, h * 0.34);
  ctx.fillRect(x + w * 0.6, y - h * 0.45, w * 0.9, h * 0.16);
  ctx.fillRect(x + w * 1.1, y - h * 0.45, w * 0.5, h * 0.26);
  ctx.fillStyle = COLOURS.cactusDark;
  ctx.fillRect(x - w / 2, y - h, 2, h);
}

function drawRock(ctx, x, y, s) {
  ctx.fillStyle = COLOURS.rock;
  ctx.beginPath();
  ctx.moveTo(x - 16 * s, y);
  ctx.lineTo(x - 10 * s, y - 14 * s);
  ctx.lineTo(x + 6 * s, y - 17 * s);
  ctx.lineTo(x + 18 * s, y - 6 * s);
  ctx.lineTo(x + 14 * s, y);
  ctx.closePath();
  ctx.fill();
}

function drawBush(ctx, x, y, s) {
  ctx.fillStyle = '#8a7a3a';
  ctx.beginPath();
  ctx.arc(x, y - 6 * s, 12 * s, 0, Math.PI * 2);
  ctx.arc(x + 10 * s, y - 3 * s, 8 * s, 0, Math.PI * 2);
  ctx.arc(x - 10 * s, y - 3 * s, 8 * s, 0, Math.PI * 2);
  ctx.fill();
}

// The start/finish gantry: poles, a chequered banner, and a flag line on
// the sand. Drawn wherever the line falls on screen (it repeats per lap).
function drawGantry(ctx, camLeft) {
  const L = CONFIG.trackLength;
  const k0 = Math.floor(camLeft / L);
  for (const k of [k0, k0 + 1]) {
    const wx = k * L;
    const sx = worldToScreenX(wx, camLeft);
    if (sx < -90 || sx > W + 90) continue;
    const gy = worldToScreenY(heightAt(wx));
    const top = gy - 11 * CONFIG.pixelsPerMetre;
    ctx.strokeStyle = COLOURS.flagPole;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(sx - 34, gy);
    ctx.lineTo(sx - 34, top);
    ctx.moveTo(sx + 34, gy);
    ctx.lineTo(sx + 34, top);
    ctx.stroke();
    // Chequered banner.
    const cell = 8.5;
    for (let i = 0; i < 8; i++) {
      for (let j = 0; j < 2; j++) {
        ctx.fillStyle = (i + j) % 2 === 0 ? '#111111' : '#ffffff';
        ctx.fillRect(sx - 34 + i * cell, top + j * cell, cell, cell);
      }
    }
    // Chequered line painted across the sand.
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#111111' : '#ffffff';
      ctx.fillRect(sx - 3, gy + 2 + i * 4, 6, 4);
    }
    // "FINISH" tag above the banner.
    ctx.fillStyle = '#111111';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FINISH', sx, top - 8);
  }
}

// A side-view rally car: body, cabin, spoiler, and two spinning wheels.
// squash (0..1) compresses the body on landing; tilt follows the slope.
export function drawCar(ctx, sx, groundY, opts) {
  const { colour, body, tilt, squash, wheelSpin, airborne, name } = opts;
  ctx.save();
  ctx.translate(sx, groundY);
  ctx.rotate(tilt);
  const squashPx = squash * 5;
  ctx.translate(0, squashPx);

  // Shadow on the sand (fades and shrinks while airborne).
  ctx.restore();
  ctx.save();
  ctx.fillStyle = airborne ? 'rgba(0,0,0,0.12)' : 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(sx, groundY + 4, airborne ? 34 : 44, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(sx, groundY);
  ctx.rotate(tilt);
  ctx.translate(0, squashPx);

  const lift = airborne ? -6 : 0;
  ctx.translate(0, lift);

  // Body.
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-42, -8);
  ctx.lineTo(-40, -20);
  ctx.lineTo(-18, -24);
  ctx.lineTo(2, -24);
  ctx.lineTo(16, -20);
  ctx.lineTo(38, -14);
  ctx.lineTo(42, -8);
  ctx.closePath();
  ctx.fill();
  // Cabin and window.
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(-16, -24);
  ctx.lineTo(-6, -36);
  ctx.lineTo(14, -36);
  ctx.lineTo(22, -24);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#bfe6f7';
  ctx.fillRect(-4, -33, 14, 8);
  // Spoiler.
  ctx.fillStyle = '#222222';
  ctx.fillRect(-46, -26, 12, 4);
  ctx.fillRect(-44, -26, 3, 10);
  // Number roundel.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-24, -15, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#111111';
  ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(name === 'YOU' ? '1' : name[0], -24, -12);

  // Wheels, spinning with the road.
  drawWheel(ctx, -24, -6, wheelSpin);
  drawWheel(ctx, 24, -6, wheelSpin);
  ctx.restore();

  // Name tag above the car.
  ctx.fillStyle = 'rgba(12, 20, 28, 0.65)';
  const tw = ctx.measureText(name).width + 12;
  ctx.fillRect(sx - tw / 2, groundY - 62 - lift * 0 + (airborne ? -10 : 0), tw, 16);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(name, sx, groundY - 50 + (airborne ? -10 : 0));
}

function drawWheel(ctx, x, y, spin) {
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath();
  ctx.arc(x, y, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d8d8d8';
  ctx.beginPath();
  ctx.arc(x, y, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#888888';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + Math.cos(spin) * 9, y + Math.sin(spin) * 9);
  ctx.lineTo(x - Math.cos(spin) * 9, y - Math.sin(spin) * 9);
  ctx.stroke();
}

// Dust puffs behind a working car.
export function drawDust(ctx, particles) {
  for (const p of particles) {
    ctx.fillStyle = `rgba(214, 178, 120, ${p.life.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(p.sx, p.sy, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Full scene for one frame.
export function drawScene(ctx, camLeft, scenery, cars, particles) {
  drawSky(ctx, camLeft);
  drawDunes(ctx, camLeft);
  drawScenery(ctx, camLeft, scenery);
  drawGantry(ctx, camLeft);
  drawDust(ctx, particles);
  for (const car of cars) {
    const sx = worldToScreenX(car.wx, camLeft);
    if (sx < -100 || sx > W + 100) continue;
    const groundY = worldToScreenY(heightAt(car.wx) + car.yOff);
    drawCar(ctx, sx, groundY, car.opts);
  }
}

export { slopeAt };
