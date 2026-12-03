// Dune Rush Rally — the course.
// Rolling dunes built from layered sine waves whose wavelengths all divide
// the track length, so the course joins up perfectly lap after lap.
// A tiny seeded random generator places the scenery, so every run shows
// the same cacti, rocks and bushes in the same spots.

import { CONFIG } from './config.js';

// Mulberry32: a small deterministic random generator.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const L = CONFIG.trackLength;
const TWO_PI = Math.PI * 2;

// Four sine layers; each completes a whole number of waves per lap, which
// keeps height and slope continuous where the lap wraps around.
const LAYERS = [
  { waves: 3, amp: 7.0, phase: 1.7 },
  { waves: 7, amp: 4.4, phase: 0.4 },
  { waves: 13, amp: 2.1, phase: 2.9 },
  { waves: 23, amp: 1.0, phase: 0.2 },
];

// Height of the dune surface, in metres, at distance x along the lap.
export function heightAt(x) {
  const wrapped = ((x % L) + L) % L;
  let h = 0;
  for (const layer of LAYERS) {
    h += layer.amp * Math.sin((TWO_PI * layer.waves * wrapped) / L + layer.phase);
  }
  return h;
}

// Slope of the surface (rise per metre) at distance x.
export function slopeAt(x) {
  const wrapped = ((x % L) + L) % L;
  let s = 0;
  for (const layer of LAYERS) {
    s += layer.amp * (TWO_PI * layer.waves / L) * Math.cos((TWO_PI * layer.waves * wrapped) / L + layer.phase);
  }
  return s;
}

// Find a crest worth jumping: the x in [from, to] where the slope falls
// fastest just after a rise (the lip of a dune).
export function findJumpCrest(from, to) {
  let bestX = from;
  let bestDrop = -Infinity;
  for (let x = from; x <= to; x += 1) {
    const drop = slopeAt(x) - slopeAt(x + 6);
    if (drop > bestDrop && slopeAt(x) > 0.05) {
      bestDrop = drop;
      bestX = x;
    }
  }
  return bestX;
}

// Scenery, placed once from the seed: cacti, rocks and dry bushes sitting
// on the dunes, plus the chequered start/finish gantry at x = 0.
export function buildScenery() {
  const rand = mulberry32(CONFIG.seed);
  const items = [];
  for (let i = 0; i < 46; i++) {
    const x = 40 + rand() * (L - 80);
    const kind = rand();
    const lane = rand() < 0.5 ? -1 : 1; // above or below the racing line
    const off = (26 + rand() * 60) * lane;
    if (kind < 0.42) items.push({ kind: 'cactus', x, off, size: 0.8 + rand() * 0.7 });
    else if (kind < 0.75) items.push({ kind: 'rock', x, off, size: 0.6 + rand() * 0.9 });
    else items.push({ kind: 'bush', x, off, size: 0.7 + rand() * 0.6 });
  }
  items.sort((a, b) => a.x - b.x);
  return items;
}

// The finish gantry: two poles and a chequered banner over the line.
export const GANTRY = { x: 0, height: 11 };
