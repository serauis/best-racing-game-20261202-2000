// main.js — SENJA GP race direction: the state machine (menu, countdown,
// race, pause, finish), the fixed-step simulation loop wiring input, AI and
// physics together, lap/light-stage announcements, standings, rendering
// order and the deterministic screenshot mode.

import {
  KMH_PER_PX_SECOND, TOTAL_LAPS, VIEW_HEIGHT, VIEW_WIDTH, clamp, formatRaceTime,
} from './config.js';
import { buildTrack, placeOnTrack } from './track.js';
import { PLAYER_CARS, RIVALS, createRacer, speedOf } from './cars.js';
import { resolveCarCollisions, stepRacer } from './physics.js';
import { aiControl } from './ai.js';
import { ParticleSystem, drawNitroSpeedLines } from './particles.js';
import { prerenderWorld } from './render-world.js';
import { drawCar } from './render-cars.js';
import { drawCountdownLights, drawRaceHud } from './hud.js';
import { MENU_LAYOUT, RESULTS_LAYOUT, drawMenu, drawPaused, drawResults, pointInRect } from './screens.js';
import { GameAudio } from './audio.js';
import { Input } from './input.js';
import { stageShot } from './staging.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const track = buildTrack();
const audio = new GameAudio();
const input = new Input(canvas, () => audio.ensureStarted());

const worldByStage = [null, null, null];
function worldCanvas(stageIndex) {
  if (!worldByStage[stageIndex]) worldByStage[stageIndex] = prerenderWorld(track, stageIndex);
  return worldByStage[stageIndex];
}

let selectedCarIndex = 0;
let race = buildRace(selectedCarIndex);
race.state = 'menu';

// Screenshot staging: ?shot=cover|start|drift|finish freezes a real race
// state for the camera; normal play never takes this path.
const shotName = new URLSearchParams(window.location.search).get('shot');
if (shotName) {
  stageShot(shotName, race);
  if (race.state === 'finish') race.results = buildResults();
}

function buildRace(carIndex) {
  const player = createRacer(PLAYER_CARS[carIndex], true, 3);
  const rivals = RIVALS.map((definition, index) =>
    createRacer(definition, false, index < 3 ? index : index + 1));
  const cars = [player, ...rivals];
  for (const car of cars) {
    const row = Math.floor(car.gridSlot / 2);
    const column = car.gridSlot % 2;
    placeOnTrack(car, track, -40 - row * 54, column === 0 ? -16 : 16);
    car.braking = false;
  }
  return {
    state: 'countdown',
    cars,
    player,
    track,
    particles: new ParticleSystem(),
    time: 0,
    countdownTime: 0,
    countdownBeeps: 0,
    message: null,
    messageTime: 0,
    stageIndex: 0,
    shake: 0,
    results: null,
    stateBeforePause: 'race',
  };
}

function startCountdown() {
  race = buildRace(selectedCarIndex);
  race.state = 'countdown';
  audio.ensureStarted();
}

function goToMenu() {
  race = buildRace(selectedCarIndex);
  race.state = 'menu';
  audio.silenceEngine();
}

function announce(message, seconds = 2.2) {
  race.message = message;
  race.messageTime = seconds;
}

function standings() {
  return [...race.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    if (b.progress !== a.progress) return b.progress - a.progress;
    return a.gridSlot - b.gridSlot;
  });
}

function playerPosition() {
  return standings().indexOf(race.player) + 1;
}

function buildResults() {
  const ordered = standings();
  const winnerTime = ordered[0].finishTime ?? race.time;
  return ordered.map((car) => {
    let timeText;
    if (car.finishTime !== null && car.finishTime !== undefined) {
      timeText = car === ordered[0]
        ? formatRaceTime(car.finishTime)
        : `+${(car.finishTime - winnerTime).toFixed(1)}s`;
    } else {
      const metresBehind = Math.max(0, ordered[0].progress - car.progress);
      timeText = `+${(metresBehind / 185).toFixed(1)}s`;
    }
    return {
      name: car.name, colour: car.color, color: car.color, accent: car.accent,
      shape: car.shape, cockpit: car.cockpit, isPlayer: car.isPlayer, timeText,
    };
  });
}

function finishRace() {
  race.state = 'finish';
  race.results = buildResults();
  race.particles.spawnConfetti(640, 280, 120);
  audio.finishJingle();
  audio.silenceEngine();
}

function onRaceEvent(type, car) {
  if (type === 'scrape') {
    race.particles.spawnSparks(car.x, car.y, car.angle, car.isPlayer ? 10 : 6);
    if (car.isPlayer) {
      race.shake = Math.max(race.shake, 5);
      audio.scrape();
    }
  } else if (type === 'bump') {
    if (car.isPlayer) race.shake = Math.max(race.shake, 3.5);
  } else if (type === 'lap' && car.isPlayer) {
    if (car.completedLaps === 1) {
      race.stageIndex = 1;
      announce('LAP 2 — FLOODLIGHTS ON');
      audio.lapChime(false);
    } else if (car.completedLaps === TOTAL_LAPS - 1) {
      race.stageIndex = 2;
      announce('FINAL LAP — HEADLIGHTS ON');
      audio.lapChime(true);
    }
  } else if (type === 'finish') {
    car.finished = true;
    car.finishTime = race.time;
    if (car.isPlayer) finishRace();
  }
}

function spawnDrivingEffects(car, dt) {
  const rearX = car.x - Math.cos(car.angle) * 15;
  const rearY = car.y - Math.sin(car.angle) * 15;
  if (car.drifting) {
    race.particles.spawnSmoke(rearX, rearY, car.vx, car.vy, 2);
    if (car.lastSkidX !== undefined) {
      const sideX = -Math.sin(car.angle) * 7;
      const sideY = Math.cos(car.angle) * 7;
      race.particles.addSkidMark(
        car.lastSkidX - sideX, car.lastSkidY - sideY, rearX - sideX, rearY - sideY);
      race.particles.addSkidMark(
        car.lastSkidX + sideX, car.lastSkidY + sideY, rearX + sideX, rearY + sideY);
    }
    car.lastSkidX = rearX;
    car.lastSkidY = rearY;
  } else {
    car.lastSkidX = undefined;
    car.lastSkidY = undefined;
  }
  if (car.offTrack && speedOf(car) > 70) {
    race.particles.spawnSandSpray(rearX, rearY, car.vx, car.vy);
  }
  if (car.boosting) {
    race.particles.spawnNitroFlame(rearX, rearY, car.angle);
    if (car.isPlayer) race.shake = Math.max(race.shake, 1.1);
  }
  void dt;
}

function updateRace(dt) {
  race.time += dt;
  const playerControl = input.drivingControl();
  const subSteps = 2;
  const stepDt = dt / subSteps;
  for (let step = 0; step < subSteps; step++) {
    for (const car of race.cars) {
      const control = car.isPlayer
        ? playerControl
        : aiControl(car, race.cars, track, race.player.progress, race.time);
      car.braking = control.throttle < 0 && speedOf(car) > 40;
      stepRacer(car, control, stepDt, track, race.time, onRaceEvent);
      if (race.state !== 'race') return; // player finished mid-step
    }
    resolveCarCollisions(race.cars, onRaceEvent);
  }
  for (const car of race.cars) spawnDrivingEffects(car, dt);
  race.particles.update(dt);
  audio.updateEngine(
    clamp(speedOf(race.player) / 278, 0, 1),
    playerControl.throttle > 0, race.player.drifting, race.player.boosting);
}

function updateCountdown(dt) {
  race.countdownTime += dt;
  const lit = clamp(Math.floor(race.countdownTime / 0.75), 0, 3);
  if (lit > race.countdownBeeps) {
    race.countdownBeeps = lit;
    audio.beep(false);
  }
  const control = input.drivingControl();
  audio.updateEngine(control.throttle > 0 ? 0.34 : 0.08, control.throttle > 0, false, false);
  if (race.countdownTime >= 2.9) {
    race.state = 'race';
    race.time = 0;
    for (const car of race.cars) car.lapStartTime = 0;
    announce('GO!', 0.95);
    audio.beep(true);
  }
}

function handlePressesAndClicks() {
  const presses = input.takePresses();
  const clicks = input.takeClicks();

  for (const code of presses) {
    if (code === 'KeyN') audio.toggleMute();
    if (race.state === 'menu') {
      if (code === 'Digit1' || code === 'Digit2' || code === 'Digit3') {
        selectedCarIndex = Number(code.slice(-1)) - 1;
        race = buildRace(selectedCarIndex);
        race.state = 'menu';
      } else if (code === 'ArrowLeft' || code === 'ArrowRight') {
        selectedCarIndex = (selectedCarIndex + (code === 'ArrowRight' ? 1 : 2)) % 3;
        race = buildRace(selectedCarIndex);
        race.state = 'menu';
      } else if (code === 'Enter' || code === 'Space') {
        startCountdown();
      }
    } else if (race.state === 'race' || race.state === 'countdown') {
      if (code === 'KeyP' || code === 'Escape') {
        race.stateBeforePause = race.state;
        race.state = 'paused';
        audio.silenceEngine();
      } else if (code === 'KeyR') {
        startCountdown();
      }
    } else if (race.state === 'paused') {
      if (code === 'KeyP' || code === 'Escape') race.state = race.stateBeforePause;
      else if (code === 'KeyR') startCountdown();
      else if (code === 'KeyM') goToMenu();
    } else if (race.state === 'finish') {
      if (code === 'KeyR' || code === 'Enter') startCountdown();
      else if (code === 'KeyM' || code === 'Escape') goToMenu();
    }
  }

  for (const click of clicks) {
    if (race.state === 'menu') {
      const cardIndex = MENU_LAYOUT.cards.findIndex((rect) => pointInRect(click.x, click.y, rect));
      if (cardIndex >= 0 && cardIndex !== selectedCarIndex) {
        selectedCarIndex = cardIndex;
        race = buildRace(selectedCarIndex);
        race.state = 'menu';
      } else if (pointInRect(click.x, click.y, MENU_LAYOUT.startButton)) {
        startCountdown();
      }
    } else if (race.state === 'finish') {
      if (pointInRect(click.x, click.y, RESULTS_LAYOUT.againButton)) startCountdown();
      else if (pointInRect(click.x, click.y, RESULTS_LAYOUT.menuButton)) goToMenu();
    }
  }
}

function update(dt) {
  handlePressesAndClicks();
  if (race.messageTime > 0) {
    race.messageTime -= dt;
    if (race.messageTime <= 0 && race.state === 'race') race.message = null;
  }
  race.shake = Math.max(0, race.shake - dt * 16);
  if (race.state === 'countdown') updateCountdown(dt);
  else if (race.state === 'race') updateRace(dt);
  else if (race.state === 'finish') race.particles.update(dt);
}

function hudView() {
  const ordered = standings();
  return {
    lap: race.player.lap,
    position: ordered.indexOf(race.player) + 1,
    fieldSize: race.cars.length,
    raceTime: race.time,
    lapTime: Math.max(0, race.time - race.player.lapStartTime),
    bestLapTime: race.player.bestLapTime,
    speedKmh: speedOf(race.player) * KMH_PER_PX_SECOND,
    topKmh: (race.player.topSpeed + 54) * KMH_PER_PX_SECOND,
    nitro: race.player.nitro,
    drifting: race.player.drifting,
    boosting: race.player.boosting,
    offTrack: race.player.offTrack,
    standings: ordered.map((car) => ({
      name: car.isPlayer ? 'YOU' : car.name,
      colour: car.color,
      isPlayer: car.isPlayer,
      finished: car.finished,
    })),
    message: race.state === 'race' ? race.message : null,
    messageAlpha: shotName ? 1 : clamp(race.messageTime / 0.45, 0, 1),
  };
}

function render() {
  ctx.save();
  if (race.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * race.shake, (Math.random() - 0.5) * race.shake);
  }
  ctx.drawImage(worldCanvas(race.stageIndex), 0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  race.particles.drawSkidMarks(ctx);
  if (race.state !== 'finish') race.particles.draw(ctx);
  const drawOrder = [...race.cars].sort((a, b) => Number(a.isPlayer) - Number(b.isPlayer));
  for (const car of drawOrder) drawCar(ctx, car, race.stageIndex, car.braking);
  if (race.player.boosting && race.state === 'race') {
    drawNitroSpeedLines(ctx, race.player, race.time);
  }
  ctx.restore();

  if (race.state === 'menu') {
    drawMenu(ctx, selectedCarIndex);
  } else if (race.state === 'countdown') {
    drawRaceHud(ctx, hudView());
    const lit = clamp(Math.floor(race.countdownTime / 0.75), 0, 3);
    drawCountdownLights(ctx, lit, false);
  } else if (race.state === 'race') {
    drawRaceHud(ctx, hudView());
  } else if (race.state === 'paused') {
    drawRaceHud(ctx, hudView());
    drawPaused(ctx);
  } else if (race.state === 'finish') {
    drawResults(ctx, race.results || buildResults(), playerPosition(), race.player.bestLapTime);
    race.particles.draw(ctx); // confetti falls over the podium panel
  }
}

let lastTimestamp = performance.now();
function frame(timestamp) {
  const dt = clamp((timestamp - lastTimestamp) / 1000, 0, 0.033);
  lastTimestamp = timestamp;
  if (!shotName) update(dt);
  render();
  if (shotName) window.__shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Small read-only hook for automated play-testing and debugging.
window.SENJA_GP = {
  snapshot() {
    return {
      state: race.state,
      time: race.time,
      lap: race.player.lap,
      completedLaps: race.player.completedLaps,
      position: playerPosition(),
      speedKmh: Math.round(speedOf(race.player) * KMH_PER_PX_SECOND),
      progress: Math.round(race.player.progress),
      trackLength: Math.round(track.totalLength),
      stageIndex: race.stageIndex,
      cars: race.cars.map((car) => ({
        name: car.name, progress: Math.round(car.progress),
        lap: car.lap, finished: car.finished,
      })),
    };
  },
  startRace() { startCountdown(); },
  selectCar(index) {
    selectedCarIndex = clamp(index, 0, PLAYER_CARS.length - 1);
    race = buildRace(selectedCarIndex);
    race.state = 'menu';
  },
};
window.__gameReady = true;
