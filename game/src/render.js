// Ember Ridge GP — canvas drawing: the ridge, the road, the cars.
// One job: paint one frame of the race from the game state.

import { CAR, VIEW_WIDTH, VIEW_HEIGHT, CAMERA_SCALE, mulberry32 } from "./config.js";
import { track } from "./track.js";

// Deterministic scenery: a seeded scatter of trees and rocks so the
// ridge looks the same every run. Items too close to the road are
// dropped once, at load, so the frame loop never pays for the check.
const scenery = (() => {
  const rand = mulberry32(20261202);
  const trees = [];
  const rocks = [];
  const clearOfRoad = (x, y, margin) => {
    for (let i = 0; i < track.count; i += 4) {
      const p = track.centre[i];
      if (Math.hypot(p[0] - x, p[1] - y) < track.halfWidth + margin) return false;
    }
    return true;
  };
  for (let i = 0; i < 260; i++) {
    const x = rand() * track.worldWidth;
    const y = rand() * track.worldHeight;
    if (clearOfRoad(x, y, 34)) {
      trees.push({ x, y, size: 14 + rand() * 16, shade: rand() });
    }
  }
  for (let i = 0; i < 60; i++) {
    const x = rand() * track.worldWidth;
    const y = rand() * track.worldHeight;
    if (clearOfRoad(x, y, 40)) {
      rocks.push({ x, y, size: 5 + rand() * 9 });
    }
  }
  return { trees, rocks };
})();

// The title camera pulls back to show the whole circuit at once, so
// the track's shape reads from the cover shot.
export const TITLE_CAMERA = { x: 1910, y: 1390, scale: 0.3 };

function drawTree(ctx, tree) {
  const shade = tree.shade;
  ctx.fillStyle = shade > 0.66 ? "#1d5c2a" : shade > 0.33 ? "#256b31" : "#2e7d3a";
  ctx.beginPath();
  ctx.arc(tree.x, tree.y, tree.size, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#1a4d24";
  ctx.beginPath();
  ctx.arc(tree.x - tree.size * 0.25, tree.y - tree.size * 0.25, tree.size * 0.45, 0, Math.PI * 2);
  ctx.fill();
}

function drawTrack(ctx) {
  const c = track.centre;
  const n = track.count;

  // Asphalt ribbon.
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const p = c[i % n];
    if (i === 0) ctx.moveTo(p[0], p[1]);
    else ctx.lineTo(p[0], p[1]);
  }
  ctx.closePath();
  ctx.strokeStyle = "#33363d";
  ctx.lineWidth = track.halfWidth * 2;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.stroke();

  // Red-and-white kerbs on both edges.
  for (const side of [-1, 1]) {
    ctx.beginPath();
    for (let i = 0; i <= n; i += 2) {
      const p = c[i % n];
      const h = track.heading[i % n];
      const x = p[0] + -Math.sin(h) * side * track.halfWidth;
      const y = p[1] + Math.cos(h) * side * track.halfWidth;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.strokeStyle = side < 0 ? "#c23b2e" : "#e8e4da";
    ctx.lineWidth = 7;
    ctx.stroke();
  }

  // Centre dashes.
  ctx.beginPath();
  for (let i = 0; i < n; i += 14) {
    const a = c[i];
    const b = c[(i + 7) % n];
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
  }
  ctx.strokeStyle = "rgba(232, 228, 218, 0.5)";
  ctx.lineWidth = 4;
  ctx.stroke();

  // Checkered start / finish line across the road at sample 0.
  const start = c[0];
  const h = track.heading[0];
  const nx = -Math.sin(h);
  const ny = Math.cos(h);
  const fx = Math.cos(h);
  const fy = Math.sin(h);
  const squares = 8;
  const squareSize = (track.halfWidth * 2) / squares;
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < squares; col++) {
      const light = (row + col) % 2 === 0;
      ctx.fillStyle = light ? "#f2efe6" : "#141414";
      const cx = start[0] + nx * (-track.halfWidth + col * squareSize) + fx * (row * 8 - 8);
      const cy = start[1] + ny * (-track.halfWidth + col * squareSize) + fy * (row * 8 - 8);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(h);
      ctx.fillRect(0, 0, squareSize, 8);
      ctx.restore();
    }
  }
}

function drawCar(ctx, car, color, dark, label) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.heading);

  // Shadow.
  ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
  ctx.beginPath();
  ctx.ellipse(2, 4, CAR.length / 2 + 2, CAR.width / 2 + 2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body: a long-nose silhouette with a cabin hump.
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(-CAR.length / 2, -CAR.width / 2, CAR.length, CAR.width, 6);
  ctx.fill();
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.roundRect(-CAR.length / 2 + 3, -CAR.width / 2, 7, CAR.width, 3);
  ctx.fill();
  // Cabin.
  ctx.fillStyle = "#101418";
  ctx.beginPath();
  ctx.roundRect(-4, -CAR.width / 2 + 3, 13, CAR.width - 6, 4);
  ctx.fill();
  // Nose stripe.
  ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
  ctx.fillRect(CAR.length / 2 - 8, -2, 6, 4);
  // Wheels.
  ctx.fillStyle = "#0c0c0c";
  const wheelW = 9;
  const wheelH = 4;
  for (const wx of [-11, 10]) {
    for (const wy of [-CAR.width / 2 - 1, CAR.width / 2 - 3]) {
      ctx.fillRect(wx, wy, wheelW, wheelH);
    }
  }
  // Number plate on the roof.
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 9px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, 1, 0.5);
  ctx.restore();
}

function drawEffects(ctx, car) {
  for (const d of car.dust) {
    const alpha = (d.life / d.maxLife) * 0.4;
    ctx.fillStyle = `rgba(190, 175, 150, ${alpha})`;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.size * (1.6 - d.life / d.maxLife), 0, Math.PI * 2);
    ctx.fill();
  }
  for (const s of car.sparks) {
    const alpha = s.life / s.maxLife;
    ctx.fillStyle = `rgba(255, 214, 90, ${alpha})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Paint the world: grass, scenery, road, effects, cars. `camera` is
// an optional { x, y, scale }; without one the camera follows the
// player car.
export function drawWorld(ctx, game, camera) {
  const focusX = camera ? camera.x : game.player.x;
  const focusY = camera ? camera.y : game.player.y;
  const scale = camera ? camera.scale : CAMERA_SCALE;
  ctx.save();
  ctx.translate(VIEW_WIDTH / 2, VIEW_HEIGHT / 2);
  ctx.scale(scale, scale);
  ctx.translate(-focusX, -focusY);

  // Grass.
  ctx.fillStyle = "#3f7a37";
  ctx.fillRect(
    focusX - VIEW_WIDTH,
    focusY - VIEW_HEIGHT,
    VIEW_WIDTH * 2,
    VIEW_HEIGHT * 2,
  );
  // Mown stripes across the whole world for texture.
  ctx.fillStyle = "rgba(255, 255, 255, 0.03)";
  for (let y = 0; y < track.worldHeight; y += 160) {
    ctx.fillRect(0, y, track.worldWidth, 80);
  }

  for (const rock of scenery.rocks) {
    ctx.fillStyle = "#8d8d84";
    ctx.beginPath();
    ctx.arc(rock.x, rock.y, rock.size, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const tree of scenery.trees) {
    drawTree(ctx, tree);
  }

  drawTrack(ctx);

  // Effects under the cars, then the cars in race order.
  const allCars = [game.player, ...game.rivals];
  for (const car of allCars) drawEffects(ctx, car);
  for (const car of game.rivals) {
    drawCar(ctx, car, car.color, car.dark, car.name[0]);
  }
  drawCar(ctx, game.player, game.player.color, game.player.dark, "1");

  ctx.restore();
}

// Speed lines at the screen edges when the player is flat out. The
// pattern is seeded from the race clock, never the wall clock, so a
// frozen screenshot scene renders the same lines every time.
export function drawSpeedLines(ctx, speedKmh, seedMs) {
  if (speedKmh < 150) return;
  const strength = Math.min(1, (speedKmh - 150) / 90);
  ctx.save();
  ctx.strokeStyle = `rgba(255, 255, 255, ${0.25 * strength})`;
  ctx.lineWidth = 2;
  const rand = mulberry32(Math.floor(seedMs / 90));
  for (let i = 0; i < 10; i++) {
    const edge = rand();
    const y = rand() * VIEW_HEIGHT;
    const x = rand() * VIEW_WIDTH;
    const len = 30 + rand() * 60;
    ctx.beginPath();
    if (edge < 0.5) {
      ctx.moveTo(x, y);
      ctx.lineTo(x + len, y);
    } else {
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + len);
    }
    ctx.stroke();
  }
  ctx.restore();
}
