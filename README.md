# Neon Coast Rush

[![Make.fun bounty](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Rank](https://make.fun/badge/best-racing-game-20261202-2000/Nghyuu/best-racing-game-20261202-2000-entry/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Reward](https://make.fun/badge/best-racing-game-20261202-2000/Nghyuu/best-racing-game-20261202-2000-entry/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

A pseudo-3D sunset coastal racer: drive a neon-pink coupe down a winding
seaside highway at dusk, past palms, lamps and warning signs, with the sea
glittering on your left and a headland on your right. Three laps of a seeded
coastal course against three AI rivals — Mara, Kai and Luna — while slower
traffic dawdles in your way and cyan boost pads refill your boost meter.

## How to play

- **↑ / W** accelerate, **↓ / S** brake, **← → / A D** steer
- **Space** boosts (drains the boost meter; refill it on the cyan pads)
- **Enter** starts the race, **M** mutes the engine hum
- Brake early for the hairpin and the S-curves — the road pushes you wide
- Overtake traffic cleanly: clipping a slow car costs you half your speed
- Finish 3 laps to see your place, race time and top speed

The HUD shows the lap counter, speed in km/h, race position, race time,
boost meter and a progress bar with live rival dots. The start is a
3-2-1-GO countdown with beeps, and the engine hum is a WebAudio synth that
rises with speed.

## How to run

Open `game/index.html` in desktop Chrome — no server, no network, no build
step. Every file the game loads lives under `game/`. Or serve the folder
with any static server, for example:

```sh
cd game && python3 -m http.server 8080
```

then open http://localhost:8080.

## Layout

- `game/index.html` — the page, `game/style.css` — page chrome
- `game/src/config.js` — tuning constants (speeds, colours, rivals)
- `game/src/track.js` — the seeded coastal course (curves, hills, props)
- `game/src/traffic.js` — slow traffic cars and the three AI rivals
- `game/src/input.js` — keyboard input
- `game/src/audio.js` — synthesised engine hum, beeps and thuds (WebAudio)
- `game/src/render.js` — pseudo-3D road projection, cars, HUD, screens
- `game/src/main.js` — game state, the race loop and the rules
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `$MAKEFUN_OUTPUT_DIR` and writes `dossier.json`
- `screenshots/` — real renders of the game running in headless Chrome
