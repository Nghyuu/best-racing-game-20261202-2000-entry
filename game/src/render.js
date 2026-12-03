// Neon Coast Rush — everything drawn: sky, sea, the projected road, props,
// traffic, rivals, the player's car and the HUD.

import {
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  SEGMENT_LENGTH,
  ROAD_HALF_WIDTH,
  DRAW_DISTANCE,
  CAMERA_HEIGHT,
  CAMERA_DEPTH,
  TOP_SPEED,
  COLORS,
  PLAYER_COLOR,
} from './config.js';
import { rumbleBand, segmentFog } from './track.js';

function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

/** Mixes a colour toward the haze colour as fog grows. */
function fogColor(hex, fog) {
  if (fog <= 0) return hex;
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const mix = (c) => Math.round(lerp(c, 216, fog * 0.75));
  return `rgb(${mix(r)},${mix(g)},${mix(b)})`;
}

/**
 * Projects one world point into screen space, in place.
 * Returns false when the point is behind the camera.
 */
function projectPoint(p, cameraX, cameraY, cameraZ, width, height) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = (p.world.y || 0) - cameraY;
  p.camera.z = (p.world.z || 0) - cameraZ;
  p.screen.scale = CAMERA_DEPTH / Math.max(1, p.camera.z);
  p.screen.x = Math.round(width / 2 + p.screen.scale * p.camera.x * (width / 2));
  p.screen.y = Math.round(height / 2 - p.screen.scale * p.camera.y * (height / 2));
  p.screen.w = Math.round(p.screen.scale * ROAD_HALF_WIDTH * (width / 2));
  return p.camera.z > 0;
}

/** Draws one road slice as a trapezoid between its near and far edges. */
function drawSegment(ctx, x1, y1, w1, x2, y2, w2, fog, band, isPad) {
  const grass = band ? COLORS.lightSand : COLORS.darkSand;
  const rumble = band ? COLORS.lightRumble : COLORS.darkRumble;
  const road = band ? COLORS.lightRoad : COLORS.darkRoad;

  // Sand on both sides of the asphalt.
  ctx.fillStyle = fogColor(grass, fog);
  ctx.fillRect(0, y2, CANVAS_WIDTH, y1 - y2);

  // The asphalt itself, with a glowing centre line and rumble strips.
  ctx.fillStyle = fogColor(rumble, fog);
  polygon(ctx, x1 - w1 * 1.14, y1, x1 + w1 * 1.14, y1, x2 + w2 * 1.14, y2, x2 - w2 * 1.14, y2);
  ctx.fillStyle = fogColor(road, fog);
  polygon(ctx, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2);

  // Boost pads glow cyan across the whole lane.
  if (isPad) {
    ctx.fillStyle = fog < 0.6 ? 'rgba(0,229,255,0.85)' : fogColor('#00e5ff', fog);
    polygon(ctx, x1 - w1 * 0.9, y1, x1 + w1 * 0.9, y1, x2 + w2 * 0.9, y2, x2 - w2 * 0.9, y2);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    polygon(ctx, x1 - w1 * 0.25, y1, x1 + w1 * 0.25, y1, x2 + w2 * 0.25, y2, x2 - w2 * 0.25, y2);
  }

  // Centre dashes on the light band only.
  if (band) {
    const laneW = w1 * 0.02;
    ctx.fillStyle = fogColor('#f2f2f2', fog);
    polygon(ctx, x1 - laneW, y1, x1 + laneW, y1, x2 + laneW * 0.5, y2, x2 - laneW * 0.5, y2);
  }
}

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

/** A palm tree: curved trunk, five fronds, a coconut or two. */
function drawPalm(ctx, x, y, scale) {
  const h = 90 * scale;
  const w = 60 * scale;
  ctx.strokeStyle = '#7a5230';
  ctx.lineWidth = Math.max(1, 7 * scale);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + w * 0.25, y - h * 0.6, x + w * 0.1, y - h);
  ctx.stroke();
  ctx.strokeStyle = '#2fae5f';
  ctx.lineWidth = Math.max(1, 4 * scale);
  const topX = x + w * 0.1;
  const topY = y - h;
  for (let i = 0; i < 5; i++) {
    const angle = Math.PI * (0.15 + i * 0.18);
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.quadraticCurveTo(
      topX + Math.cos(angle) * w * 0.7,
      topY - Math.sin(angle) * h * 0.35,
      topX + Math.cos(angle) * w,
      topY + h * 0.12,
    );
    ctx.stroke();
  }
  ctx.fillStyle = '#8a5a2b';
  ctx.beginPath();
  ctx.arc(topX - 3 * scale, topY + 2 * scale, 3 * scale, 0, Math.PI * 2);
  ctx.arc(topX + 3 * scale, topY + 3 * scale, 3 * scale, 0, Math.PI * 2);
  ctx.fill();
}

/** A street lamp with a warm glowing head. */
function drawLamp(ctx, x, y, scale) {
  const h = 110 * scale;
  ctx.strokeStyle = '#3a3f4a';
  ctx.lineWidth = Math.max(1, 5 * scale);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - h);
  ctx.lineTo(x + 18 * scale, y - h);
  ctx.stroke();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(x + 20 * scale, y - h + 2 * scale, 6 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,215,106,0.25)';
  ctx.beginPath();
  ctx.arc(x + 20 * scale, y - h + 2 * scale, 16 * scale, 0, Math.PI * 2);
  ctx.fill();
}

/** A warning sign on a post: hairpin or S-curves. */
function drawSign(ctx, x, y, scale, kind) {
  const h = 70 * scale;
  ctx.strokeStyle = '#5a5a5a';
  ctx.lineWidth = Math.max(1, 4 * scale);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - h);
  ctx.stroke();
  ctx.fillStyle = '#ffd23d';
  ctx.strokeStyle = '#222';
  ctx.lineWidth = Math.max(1, 3 * scale);
  ctx.beginPath();
  ctx.moveTo(x, y - h - 26 * scale);
  ctx.lineTo(x + 26 * scale, y - h);
  ctx.lineTo(x, y - h + 26 * scale);
  ctx.lineTo(x - 26 * scale, y - h);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#222';
  ctx.font = `bold ${Math.max(8, 22 * scale)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(kind === 'signHairpin' ? '↩' : '～', x, y - h);
}

/** A checkered gantry across the road: the start/finish line. */
function drawGantry(ctx, x, y, width, scale) {
  const h = 60 * scale;
  ctx.fillStyle = '#22242e';
  ctx.fillRect(x - width, y - h, 6 * scale, h);
  ctx.fillRect(x + width - 6 * scale, y - h, 6 * scale, h);
  const cols = 14;
  const cell = (width * 2) / cols;
  for (let i = 0; i < cols; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#111' : '#fff';
    ctx.fillRect(x - width + i * cell, y - h, cell, 14 * scale);
    ctx.fillStyle = i % 2 === 0 ? '#fff' : '#111';
    ctx.fillRect(x - width + i * cell, y - h + 14 * scale, cell, 14 * scale);
  }
  ctx.fillStyle = '#ff2e63';
  ctx.font = `bold ${Math.max(10, 20 * scale)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('NEON COAST', x, y - h - 10 * scale);
}

/** Draws one roadside prop at its projected position. */
function drawSprite(ctx, sprite, segment) {
  const scale = segment.p1.screen.scale;
  const destX = segment.p1.screen.x + scale * sprite.offset * ROAD_HALF_WIDTH * (CANVAS_WIDTH / 2);
  const destY = segment.p1.screen.y;
  if (sprite.kind === 'palm') drawPalm(ctx, destX, destY, scale * 1.4);
  else if (sprite.kind === 'lamp') drawLamp(ctx, destX, destY, scale * 1.4);
  else drawSign(ctx, destX, destY, scale * 1.4, sprite.kind);
}

/**
 * A rear-view car: body, cabin, spoiler, wheels, tail lights and a number plate.
 * `scale` is the perspective scale; `w` is the car's width in screen pixels.
 */
function drawCarShape(ctx, x, y, w, color, plate) {
  const h = w * 0.62;
  const bodyTop = y - h;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(x, y + 2, w * 0.55, h * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wheels.
  ctx.fillStyle = '#111';
  ctx.fillRect(x - w * 0.52, y - h * 0.28, w * 0.14, h * 0.3);
  ctx.fillRect(x + w * 0.38, y - h * 0.28, w * 0.14, h * 0.3);
  // Body.
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.5, y);
  ctx.lineTo(x - w * 0.46, y - h * 0.55);
  ctx.lineTo(x - w * 0.34, y - h * 0.72);
  ctx.lineTo(x + w * 0.34, y - h * 0.72);
  ctx.lineTo(x + w * 0.46, y - h * 0.55);
  ctx.lineTo(x + w * 0.5, y);
  ctx.closePath();
  ctx.fill();
  // Cabin glass.
  ctx.fillStyle = '#182338';
  ctx.beginPath();
  ctx.moveTo(x - w * 0.3, y - h * 0.68);
  ctx.lineTo(x - w * 0.24, y - h * 0.95);
  ctx.lineTo(x + w * 0.24, y - h * 0.95);
  ctx.lineTo(x + w * 0.3, y - h * 0.68);
  ctx.closePath();
  ctx.fill();
  // Spoiler.
  ctx.fillStyle = '#1c1c22';
  ctx.fillRect(x - w * 0.48, y - h * 0.98, w * 0.96, h * 0.07);
  // Tail lights.
  ctx.fillStyle = '#ff2222';
  ctx.fillRect(x - w * 0.44, y - h * 0.42, w * 0.2, h * 0.08);
  ctx.fillRect(x + w * 0.24, y - h * 0.42, w * 0.2, h * 0.08);
  // Plate.
  if (plate) {
    ctx.fillStyle = '#f2f2f2';
    ctx.fillRect(x - w * 0.16, y - h * 0.2, w * 0.32, h * 0.14);
    ctx.fillStyle = '#222';
    ctx.font = `bold ${Math.max(6, h * 0.11)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(plate, x, y - h * 0.13);
  }
}

/** The sunset sky, the sun, the sea band and the distant headland. */
function drawBackdrop(ctx, skyOffset, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT * 0.55);
  sky.addColorStop(0, COLORS.skyTop);
  sky.addColorStop(0.55, COLORS.skyMid);
  sky.addColorStop(1, COLORS.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT * 0.55);

  // Low sun with a slow pulse.
  const sunX = CANVAS_WIDTH * 0.72 - skyOffset * 40;
  const sunY = CANVAS_HEIGHT * 0.32;
  const pulse = 1 + Math.sin(time * 1.2) * 0.03;
  ctx.fillStyle = 'rgba(255,214,120,0.25)';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 70 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd678';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 42 * pulse, 0, Math.PI * 2);
  ctx.fill();

  // The sea: a shimmering band on the left of the horizon.
  ctx.fillStyle = COLORS.sea;
  ctx.fillRect(0, CANVAS_HEIGHT * 0.42, CANVAS_WIDTH, CANVAS_HEIGHT * 0.13);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  for (let i = 0; i < 5; i++) {
    const waveY = CANVAS_HEIGHT * (0.44 + i * 0.02);
    const waveX = ((time * 30 + i * 170) % (CANVAS_WIDTH + 200)) - 100;
    ctx.fillRect(waveX, waveY, 90, 2);
  }
  // Distant headland on the right.
  ctx.fillStyle = '#3d2b52';
  ctx.beginPath();
  ctx.moveTo(CANVAS_WIDTH * 0.78, CANVAS_HEIGHT * 0.55);
  ctx.lineTo(CANVAS_WIDTH * 0.92, CANVAS_HEIGHT * 0.38);
  ctx.lineTo(CANVAS_WIDTH, CANVAS_HEIGHT * 0.42);
  ctx.lineTo(CANVAS_WIDTH, CANVAS_HEIGHT * 0.55);
  ctx.closePath();
  ctx.fill();
}

/**
 * Draws the whole world from the camera: road slices far to near, then the
 * cars on them, then the player's car and speed lines.
 */
export function drawWorld(ctx, state, track) {
  const { player, traffic, rivals, time } = state;
  const baseSegment = track.segments[Math.floor(player.z / SEGMENT_LENGTH) % track.segments.length];
  const basePercent = (player.z % SEGMENT_LENGTH) / SEGMENT_LENGTH;
  const playerSegment = track.segments[Math.floor(player.z / SEGMENT_LENGTH) % track.segments.length];
  const playerX = player.x * ROAD_HALF_WIDTH;
  const playerY = CAMERA_HEIGHT + playerSegment.p1.world.y;

  drawBackdrop(ctx, playerX * 0.00002, time);

  let maxY = CANVAS_HEIGHT;
  let x = 0;
  let dx = -(baseSegment.curve * basePercent);

  const visible = [];
  for (let n = 0; n < DRAW_DISTANCE; n++) {
    const seg = track.segments[(baseSegment.index + n) % track.segments.length];
    const looped = seg.index < baseSegment.index;
    seg.looped = looped;
    seg.clip = maxY;
    seg.fog = segmentFog(n, DRAW_DISTANCE);

    projectPoint(seg.p1, playerX - x, playerY, player.z - (looped ? track.trackLength : 0), CANVAS_WIDTH, CANVAS_HEIGHT);
    projectPoint(seg.p2, playerX - x - dx, playerY, player.z - (looped ? track.trackLength : 0), CANVAS_WIDTH, CANVAS_HEIGHT);

    x += dx;
    dx += seg.curve;

    if (seg.p1.camera.z <= CAMERA_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) continue;
    visible.push(seg);
    maxY = seg.p2.screen.y;
  }

  // Far to near so nearer slices paint over farther ones.
  for (let n = visible.length - 1; n >= 0; n--) {
    const seg = visible[n];
    drawSegment(
      ctx,
      seg.p1.screen.x, seg.p1.screen.y, seg.p1.screen.w,
      seg.p2.screen.x, seg.p2.screen.y, seg.p2.screen.w,
      seg.fog, rumbleBand(seg.index), seg.pad,
    );
    // The start/finish gantry stands on slice 0 of every lap.
    if (seg.index === 0) {
      drawGantry(ctx, seg.p1.screen.x, seg.p1.screen.y, seg.p1.screen.w, seg.p1.screen.scale);
    }
  }

  // Cars and props, far to near, clipped by the hills in front of them.
  const drawables = [];
  for (let n = 0; n < visible.length; n++) {
    const seg = visible[n];
    for (const sprite of seg.sprites) drawables.push({ kind: 'sprite', sprite, seg });
  }
  for (const car of traffic) {
    const seg = track.segments[Math.floor(car.z / SEGMENT_LENGTH) % track.segments.length];
    if (visible.includes(seg)) drawables.push({ kind: 'traffic', car, seg });
  }
  for (const rival of rivals) {
    const seg = track.segments[Math.floor(rival.z / SEGMENT_LENGTH) % track.segments.length];
    if (visible.includes(seg)) drawables.push({ kind: 'rival', rival, seg });
  }
  // Nearest first for paint order: sort by wrapped distance from the player,
  // farthest first so nearer cars and props paint over farther ones.
  const total = track.segments.length;
  const distanceOf = (seg) => (seg.index - baseSegment.index + total) % total;
  drawables.sort((a, b) => distanceOf(b.seg) - distanceOf(a.seg));
  for (const item of drawables) {
    const seg = item.seg;
    if (seg.p1.screen.y > seg.clip) continue;
    if (item.kind === 'sprite') {
      drawSprite(ctx, item.sprite, seg);
    } else {
      const car = item.kind === 'traffic' ? item.car : item.rival;
      const scale = seg.p1.screen.scale;
      const carX = seg.p1.screen.x + scale * car.offset * ROAD_HALF_WIDTH * (CANVAS_WIDTH / 2);
      const carW = scale * 1500 * (CANVAS_WIDTH / 2) * 0.62;
      const plate = item.kind === 'rival' ? car.name : null;
      drawCarShape(ctx, carX, seg.p1.screen.y, Math.max(4, carW), car.color, plate);
    }
  }

  // The player's car, bouncing gently with speed, leaning into steering.
  const steerLean = state.steer * 14;
  const bounce = Math.sin(time * 30) * clamp(player.speed / TOP_SPEED, 0, 1) * 1.5;
  const carW = 230;
  const carX = CANVAS_WIDTH / 2 + steerLean;
  const carY = CANVAS_HEIGHT - 18 + bounce;
  drawCarShape(ctx, carX, carY, carW, PLAYER_COLOR, 'NEON');
  // Boost flames.
  if (state.boosting) {
    ctx.fillStyle = '#00e5ff';
    ctx.beginPath();
    ctx.moveTo(carX - 40, carY - 8);
    ctx.lineTo(carX - 52, carY + 22 + Math.random() * 14);
    ctx.lineTo(carX - 28, carY + 4);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(carX + 40, carY - 8);
    ctx.lineTo(carX + 52, carY + 22 + Math.random() * 14);
    ctx.lineTo(carX + 28, carY + 4);
    ctx.closePath();
    ctx.fill();
  }

  // Speed lines at high speed and while boosting.
  const speedFraction = player.speed / TOP_SPEED;
  if (speedFraction > 0.72 || state.boosting) {
    const count = state.boosting ? 14 : 7;
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const sx = CANVAS_WIDTH / 2 + side * (180 + ((i * 97) % 320));
      const sy = 40 + ((i * 131 + time * 900) % 420);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + side * 26, sy + 44);
      ctx.stroke();
    }
  }
}

/** Formats a race time as M:SS.mmm. */
export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

/** Draws the HUD: lap, speed, position, time, boost meter and progress bar. */
export function drawHud(ctx, state) {
  const { player, lap, position, raceTime, boost } = state;
  const kmh = Math.round((player.speed / TOP_SPEED) * 320);

  ctx.textBaseline = 'alphabetic';
  // Top-left: lap and position.
  ctx.fillStyle = 'rgba(10,12,28,0.72)';
  roundRect(ctx, 12, 12, 210, 86, 10);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`LAP ${Math.min(lap, 3)}/3`, 26, 44);
  ctx.fillStyle = '#ffd23d';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(`${position} PLACE`, 26, 76);

  // Top-right: speed and time.
  ctx.fillStyle = 'rgba(10,12,28,0.72)';
  roundRect(ctx, CANVAS_WIDTH - 222, 12, 210, 86, 10);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${kmh}`, CANVAS_WIDTH - 90, 48);
  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = '#9fb4c7';
  ctx.fillText('km/h', CANVAS_WIDTH - 30, 48);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(formatTime(raceTime), CANVAS_WIDTH - 26, 78);

  // Bottom-left: boost meter.
  ctx.fillStyle = 'rgba(10,12,28,0.72)';
  roundRect(ctx, 12, CANVAS_HEIGHT - 52, 220, 40, 10);
  ctx.fill();
  ctx.fillStyle = '#00e5ff';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('BOOST', 24, CANVAS_HEIGHT - 27);
  ctx.fillStyle = '#22242e';
  roundRect(ctx, 84, CANVAS_HEIGHT - 40, 132, 16, 6);
  ctx.fill();
  ctx.fillStyle = boost > 0.25 ? '#00e5ff' : '#ff5e7a';
  if (boost > 0) {
    roundRect(ctx, 84, CANVAS_HEIGHT - 40, 132 * clamp(boost, 0, 1), 16, 6);
    ctx.fill();
  }
  if (state.boosting) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('BOOST!', 232, CANVAS_HEIGHT - 27);
  }

  // Bottom-centre: race progress bar with lap ticks.
  const barW = 340;
  const barX = (CANVAS_WIDTH - barW) / 2;
  const barY = CANVAS_HEIGHT - 30;
  ctx.fillStyle = 'rgba(10,12,28,0.72)';
  roundRect(ctx, barX - 8, barY - 8, barW + 16, 22, 8);
  ctx.fill();
  ctx.fillStyle = '#22242e';
  ctx.fillRect(barX, barY, barW, 6);
  const progress = clamp(((lap - 1) * state.trackLength + player.z) / (3 * state.trackLength), 0, 1);
  ctx.fillStyle = '#ff2e63';
  ctx.fillRect(barX, barY, barW * progress, 6);
  ctx.fillStyle = '#fff';
  for (let i = 1; i < 3; i++) {
    ctx.fillRect(barX + (barW * i) / 3 - 1, barY - 2, 2, 10);
  }
  // Rival dots on the progress bar.
  for (const rival of state.rivals) {
    const rp = clamp(rival.totalProgress / (3 * state.trackLength), 0, 1);
    ctx.fillStyle = rival.color;
    ctx.beginPath();
    ctx.arc(barX + barW * rp, barY + 3, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(barX + barW * progress, barY + 3, 6, 0, Math.PI * 2);
  ctx.fill();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** The title screen: game name, how to play, and the start prompt. */
export function drawTitle(ctx, best) {
  ctx.fillStyle = 'rgba(8,10,26,0.55)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff2e63';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('NEON COAST', CANVAS_WIDTH / 2, 150);
  ctx.fillStyle = '#00e5ff';
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText('RUSH', CANVAS_WIDTH / 2, 205);
  ctx.fillStyle = '#fff';
  ctx.font = '20px sans-serif';
  ctx.fillText('3 laps down the sunset coast — outrun Mara, Kai and Luna,', CANVAS_WIDTH / 2, 265);
  ctx.fillText('dodge the slow traffic and ride the cyan boost pads.', CANVAS_WIDTH / 2, 292);
  ctx.fillStyle = '#ffd23d';
  ctx.font = 'bold 19px sans-serif';
  ctx.fillText('↑ accelerate    ↓ brake    ← → steer    SPACE boost', CANVAS_WIDTH / 2, 340);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 24px sans-serif';
  const blink = Math.sin(Date.now() / 300) > 0 ? 1 : 0.35;
  ctx.globalAlpha = blink;
  ctx.fillText('Press ENTER to race', CANVAS_WIDTH / 2, 400);
  ctx.globalAlpha = 1;
  if (best) {
    ctx.fillStyle = '#9fb4c7';
    ctx.font = '17px sans-serif';
    ctx.fillText(`Best finish: ${best}`, CANVAS_WIDTH / 2, 440);
  }
}

/** The big countdown number, or GO. */
export function drawCountdown(ctx, label) {
  ctx.textAlign = 'center';
  ctx.fillStyle = label === 'GO!' ? '#00e5ff' : '#ffd23d';
  ctx.font = 'bold 110px sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 18;
  ctx.fillText(label, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 20);
  ctx.shadowBlur = 0;
}

/** The finish screen: final position, time and the restart prompt. */
export function drawFinish(ctx, state) {
  ctx.fillStyle = 'rgba(8,10,26,0.68)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#00e5ff';
  ctx.font = 'bold 56px sans-serif';
  ctx.fillText('FINISH!', CANVAS_WIDTH / 2, 160);
  ctx.fillStyle = '#ffd23d';
  ctx.font = 'bold 40px sans-serif';
  ctx.fillText(`${state.position} PLACE`, CANVAS_WIDTH / 2, 225);
  ctx.fillStyle = '#fff';
  ctx.font = '24px sans-serif';
  ctx.fillText(`Race time  ${formatTime(state.raceTime)}`, CANVAS_WIDTH / 2, 285);
  ctx.fillText(`Top speed  ${Math.round(state.topSpeedKmh)} km/h`, CANVAS_WIDTH / 2, 320);
  ctx.font = '19px sans-serif';
  ctx.fillStyle = '#9fb4c7';
  const lines = state.rivals
    .map((r) => `${r.name} — ${r.finished && r.finishTime !== null ? formatTime(r.finishTime) : 'still racing'}`)
    .join('    ');
  ctx.fillText(lines, CANVAS_WIDTH / 2, 365);
  const blink = Math.sin(Date.now() / 300) > 0 ? 1 : 0.35;
  ctx.globalAlpha = blink;
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Press ENTER to race again', CANVAS_WIDTH / 2, 425);
  ctx.globalAlpha = 1;
}
