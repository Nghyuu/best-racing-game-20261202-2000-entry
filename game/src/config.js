// Dune Rush Rally — shared tuning and race setup.
// One place for every number the rest of the game agrees on, so a tweak
// here retunes the whole rally without hunting through the other files.

export const CONFIG = {
  // Race shape: three laps of a 1,200 metre dune course.
  trackLength: 1200,
  laps: 3,
  // Deterministic course seed: the same dunes every run, every machine.
  seed: 20261203,

  // Player physics, in metres and seconds.
  gravity: 26,
  engineAccel: 7.5,
  brakeDecel: 13,
  reverseAccel: 5,
  drag: 0.006,
  rollingDrag: 0.35,
  maxSpeed: 38, // ~137 km/h
  maxReverse: 9,
  boostAccel: 9,
  boostTopSpeed: 47, // ~169 km/h
  boostDrain: 34, // meter points per second while boosting
  boostRecharge: 13, // meter points per second while not boosting
  slopePull: 5.2, // how much a hill slows or speeds the car
  launchSpeed: 5.5, // upward ground-speed needed to leave a crest airborne
  airDrag: 0.35, // speed lost per second while flying
  landingLoss: 0.12, // fraction of speed lost on a hard landing

  // Camera and view.
  pixelsPerMetre: 7,
  groundScreenY: 560, // screen y of terrain height 0
  playerScreenX: 330, // where the player car sits on screen
};

export const COLOURS = {
  skyTop: '#7ec8f2',
  skyMid: '#bfe6f7',
  skyLow: '#ffe3a3',
  sun: '#ffd94d',
  mesaFar: '#c98d5f',
  mesaNear: '#a96f45',
  duneFar: '#e0a866',
  duneNear: '#d18f4a',
  sandTop: '#f2c078',
  sandDeep: '#c07f36',
  tyreTrack: '#8a5a28',
  rock: '#7a6a5c',
  cactus: '#3f8f4f',
  cactusDark: '#2f703c',
  flagPole: '#3a3a3a',
  hudPanel: 'rgba(12, 20, 28, 0.72)',
  hudText: '#ffffff',
  hudAccent: '#ffd94d',
  boostFull: '#37d67a',
  boostLow: '#ff5a4d',
};

// The four cars on the grid. The player is always the orange rally car;
// each rival has a distinct colour and a different way of racing.
export const RIVALS = [
  {
    name: 'ZARA',
    colour: '#e23b3b',
    body: '#c22f2f',
    // Fast starter: jumps off the line, fades a little late on.
    baseSpeed: 32.0,
    startBoost: 1.09,
    finishBoost: 0.97,
  },
  {
    name: 'MILO',
    colour: '#2f7fe2',
    body: '#2563b8',
    // Steady: the same pace all race, never rattled.
    baseSpeed: 32.8,
    startBoost: 1.0,
    finishBoost: 1.0,
  },
  {
    name: 'NOVA',
    colour: '#8a4fd0',
    body: '#6f3ab0',
    // Strong finisher: saves it, then hunts everyone down on lap 3.
    baseSpeed: 32.2,
    startBoost: 0.96,
    finishBoost: 1.1,
  },
];

export const PLAYER = {
  name: 'YOU',
  colour: '#ff8c1a',
  body: '#e56f00',
};
