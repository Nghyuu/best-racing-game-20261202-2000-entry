# Dune Rush Rally

[![bounty](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Nghyuu/best-racing-game-20261202-2000-entry/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Nghyuu/best-racing-game-20261202-2000-entry/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

A side-view hill-climb rally racer. Three laps over procedurally generated
dunes against three rival drivers — Zara the fast starter, Milo the steady
metronome, and Nova the strong finisher. Crest a dune too fast and you fly;
land it clean and you keep your speed. Spend your boost on the climbs.

## How to play

Open `game/index.html` in desktop Chrome. No build step, no network, no
libraries — vanilla JavaScript and 2D canvas, with all sound synthesised
in WebAudio.

| Key | Action |
| --- | --- |
| ↑ / → (or W / D) | Throttle |
| ↓ / ← (or S / A) | Brake and reverse |
| Space | Boost (limited meter, recharges when not boosting) |
| P | Pause |
| R | Restart the race |
| Enter | Start / race again |

The title and results screens also have clickable buttons, so the game
plays with the mouse alone.

## The race

- 3 laps of a 1,200 m dune course, seeded so the same hills appear every run.
- The HUD shows the lap, your position (1st–4th), race time, speed in
  km/h, the boost meter, and a progress bar with all four cars.
- Rubber-banding keeps the field close: a rival left behind gets a small
  push, a runaway leader gets a small drag.
- Your best total time is saved on the title screen.

## Files

- `game/index.html` — the page; `game/src/` holds the game split by job:
  `config.js` (tuning), `terrain.js` (dunes and scenery), `car.js`
  (physics), `rivals.js` (AI drivers), `input.js` (keyboard, mouse, URL
  modes), `audio.js` (synth sound), `hud.js` (interface), `render.js`
  (drawing), `main.js` (state machine and frame loop).
- `screenshots/` — four real renders of the game in headless Chrome.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  the output directory and writes `dossier.json`.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

## License

MIT — see `LICENSE`.
