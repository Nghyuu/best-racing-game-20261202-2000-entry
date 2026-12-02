# Ember Ridge GP

[![Ember Ridge GP](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Rank](https://make.fun/badge/best-racing-game-20261202-2000/Nghyuu/best-racing-game-20261202-2000-entry/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Reward](https://make.fun/badge/best-racing-game-20261202-2000/Nghyuu/best-racing-game-20261202-2000-entry/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

A top-down 2D circuit racer, built for the make.fun "Make the best racing game" bounty. Pure vanilla JavaScript and Canvas 2D — no assets, no libraries, no network. Open `game/index.html` in a desktop browser and drive.

## The race

You are the yellow car on the grid at Ember Ridge: a closed-loop asphalt circuit with a long start straight, a tight hairpin at the east end, an S-curve through the north, and a fast top sweep back home. Three laps against three rivals — Ash (red), Ivy (blue) and Moss (green) — each with their own top speed and nerve, so the field stays close for the whole race.

## How to play

- **Arrow keys / WASD** — accelerate, brake / reverse, steer
- **R** — restart the race
- **P** — pause
- **M** — mute
- **Mouse** — click START RACE on the title screen, RACE AGAIN on the results screen

Brake early for the hairpin, carry speed through the S-curves, and drift the fast corners — hard steering at speed breaks the rear loose and throws dust, but it costs pace. Run wide onto the grass and the car bogs down; kiss the wall and you lose speed in a shower of sparks.

## What is on screen

- **LAP 1/3** counter, **speed in km/h**, and **race position** (1st–4th) in the top bar, kept off the road
- Current lap time, best lap, and race timer
- A **minimap** of the whole circuit with a dot for every car
- A **checkered finish line** on the track: cross it after lap 3 and the race ends with a results table (final position, total time, best lap)
- A **3-2-1-GO start-light gantry** — the race only starts when the lights go green
- Engine hum, skid noise and countdown beeps, all synthesised in code with WebAudio (nothing to download, and the game plays fine with sound off)

## Screenshots

Deterministic scenes, rendered from the game's own code in a headless browser:

- `?shot=start` — title screen, cars on the grid
- `?shot=play` — mid-race through the S-curves, HUD visible
- `?shot=overtake` — door to door on the long straight
- `?shot=end` — results screen after a finished race

## Structure

| File | Job |
| --- | --- |
| `game/index.html` | Page shell and canvas |
| `game/src/main.js` | Game loop and state machine (title, countdown, racing, paused, results) |
| `game/src/config.js` | Tuning constants and shared helpers |
| `game/src/track.js` | Circuit geometry, checkpoints, lap logic |
| `game/src/car.js` | Player physics: acceleration, drift, wall scrapes |
| `game/src/rivals.js` | AI drivers: racing line, corner braking, rubber-banding |
| `game/src/render.js` | Canvas drawing: ridge, road, cars, sparks and dust |
| `game/src/input.js` | Keyboard and mouse |
| `game/src/audio.js` | WebAudio synth: engine, skid, beeps |
| `game/src/hud.js` | HUD, minimap, start lights, menus, results |
| `game/src/shots.js` | Deterministic screenshot modes |
| `main.ts` | Hands the game in: copies `game/` and `screenshots/` to the output dir and writes `dossier.json` |
| `vendor/makefun-game.ts` | The kit's dossier library, unchanged |

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` beside itself into `$MAKEFUN_OUTPUT_DIR` and writes `/output/dossier.json` with `buildDossier` from `vendor/makefun-game.ts`.
