# SENJA GP — Last Light Grand Prix
[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/serauis/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/serauis/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

A complete top-down browser racing game: three laps around a curling-comet
coastal circuit at sunset, against seven AI rivals. It is the last race
before dark — lap 1 runs in golden hour, the floodlights come on for lap 2,
and the final lap is run at dusk with headlights. You are racing the setting
sun to the podium.

## How to play

Open `game/index.html` in a desktop browser (or run `node serve.ts` and visit
http://localhost:8080). No build step, no network, no libraries — vanilla
JavaScript ES modules and canvas.

1. **Choose your car** (click a card or press 1 · 2 · 3):
   - **KOMET GT** — balanced all-rounder
   - **BAYU SPRINT** — fastest top speed, slides happily
   - **KARANG AWD** — most grip, launches hardest
2. **START RACE**, wait for the three start lights, and go on green.
3. **3 laps, 8 cars.** Brake early for the comet-curl hairpin (watch the
   100 / 50 boards), drift to charge nitro, and finish on the podium.

## Controls

| Keys | Action |
|---|---|
| W A S D / arrow keys | accelerate, steer, brake / reverse |
| SPACE or SHIFT | handbrake — drift (charges nitro) |
| E or F | nitro boost |
| P or Esc | pause |
| R | restart race |
| M | back to menu (from pause / results) |
| N | mute |

Mouse works for the menus: car cards, START RACE, RACE AGAIN, MENU.

## Features

- Whole circuit visible in one frame: kerbs, runoff, chequered START/FINISH
  line with gantry, grandstand, palms, floodlights, sea and sand
- Real driving model: grip vs drift, off-track slowdown, tyre-barrier
  scrapes with sparks, car-to-car contact, ordered checkpoints
- Seven named AI rivals with distinct silhouettes that brake for corners,
  follow a racing line, avoid each other and rubber-band gently
- Drift smoke, persistent skid marks, nitro speed lines, camera shake
- Synthesised WebAudio engine, drift noise, countdown beeps, finish jingle
  (starts after your first click or key press)
- HUD on the screen edges: lap, position, standings tower, lap/best times,
  nitro meter, big km/h readout
- Podium results with full classification and your best lap

## Source layout

One job per file under `game/src/`:

- `config.js` — constants, sunset palette, helpers
- `track.js` — comet-circuit spline geometry, checkpoints, queries
- `cars.js` — player car choices and the rival entry list
- `physics.js` — driving model, barriers, laps
- `ai.js` — rival drivers: racing line, braking, rubber-banding
- `particles.js` — smoke, sparks, skid marks, confetti, speed lines
- `render-world.js` — pre-rendered coastal circuit per light stage
- `render-cars.js` — four car silhouettes, shadows, headlights
- `hud.js` — lap/position/times/standings/nitro/speed, start lights
- `screens.js` — menu, car select, podium results, pause
- `audio.js` — WebAudio synthesis
- `input.js` — keyboard and mouse
- `staging.js` — deterministic screenshot states (`?shot=cover|start|drift|finish`)
- `main.js` — race state machine and simulation loop

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with the vendored make.fun library in `vendor/`.
All names, art and sounds are original. MIT licensed.
