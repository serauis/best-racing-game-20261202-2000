// staging.js — deterministic screenshot staging (?shot=cover|start|drift|
// finish). Each shot arranges a real race state — car positions on the
// centreline, laps, speeds, skid marks, smoke — and the normal renderer
// draws it. Nothing is composited or edited after the fact.

import { TOTAL_LAPS } from './config.js';
import { placeOnTrack } from './track.js';

function setLapState(car, completedLaps, fraction) {
  car.completedLaps = completedLaps;
  car.lap = Math.min(completedLaps + 1, TOTAL_LAPS);
  car.nextCheckpoint = Math.min(7, Math.floor(fraction / 0.125));
}

function laySkidMarks(race, fromFraction, toFraction, lateral) {
  const L = race.track.totalLength;
  let previous = null;
  for (let f = fromFraction; f <= toFraction; f += 0.004) {
    const car = { x: 0, y: 0, angle: 0, vx: 0, vy: 0 };
    placeOnTrack(car, race.track, f * L, lateral);
    if (previous) {
      race.particles.addSkidMark(previous.x - 6, previous.y, car.x - 6, car.y);
      race.particles.addSkidMark(previous.x + 6, previous.y, car.x + 6, car.y);
    }
    previous = car;
  }
}

function smokeBehind(race, car, amount) {
  for (let i = 0; i < amount; i++) {
    const back = 16 + i * 9;
    race.particles.spawnSmoke(
      car.x - Math.cos(car.angle) * back + (i % 3 - 1) * 5,
      car.y - Math.sin(car.angle) * back + (i % 2) * 6,
      car.vx, car.vy, 2);
  }
}

function placeField(race, placements) {
  placements.forEach((placement, index) => {
    const car = race.cars[index];
    const L = race.track.totalLength;
    placeOnTrack(car, race.track,
      (placement.laps + placement.fraction) * L,
      placement.lateral, placement.speed, placement.angleOffset || 0);
    setLapState(car, placement.laps, placement.fraction);
    if (placement.nitro !== undefined) car.nitro = placement.nitro;
    car.drifting = Boolean(placement.drifting);
    car.boosting = Boolean(placement.boosting);
    car.steerVisual = placement.steer || 0;
  });
}

export function stageShot(name, race) {
  race.particles.clear();
  race.message = null;

  if (name === 'start') {
    // Grid formed up under the gantry, two red lights lit.
    race.state = 'countdown';
    race.countdownTime = 1.55;
    race.time = 0;
    race.stageIndex = 0;
    return;
  }

  if (name === 'drift') {
    // Final lap at dusk: player sliding through the comet-curl hairpin,
    // rivals right behind, smoke and skid marks telling the story.
    race.state = 'race';
    race.time = 31.6;
    race.stageIndex = 2;
    race.message = 'FINAL LAP!';
    placeField(race, [
      { laps: 2, fraction: 0.478, lateral: 4, speed: 157, angleOffset: -0.52, nitro: 0.8, drifting: true, steer: -1 },
      { laps: 2, fraction: 0.497, lateral: -13, speed: 167, steer: -0.7 },
      { laps: 2, fraction: 0.456, lateral: -8, speed: 163, angleOffset: -0.3, drifting: true, steer: -1 },
      { laps: 2, fraction: 0.44, lateral: 12, speed: 154, steer: -0.8 },
      { laps: 2, fraction: 0.422, lateral: -4, speed: 179 },
      { laps: 2, fraction: 0.4, lateral: 6, speed: 199 },
      { laps: 2, fraction: 0.372, lateral: 10, speed: 186 },
      { laps: 2, fraction: 0.332, lateral: -11, speed: 192 },
    ]);
    race.player.bestLapTime = 12.9;
    race.player.lapStartTime = race.time - 6.4;
    laySkidMarks(race, 0.448, 0.477, 7);
    laySkidMarks(race, 0.43, 0.455, -6);
    smokeBehind(race, race.player, 14);
    smokeBehind(race, race.cars[2], 9);
    return;
  }

  if (name === 'finish') {
    race.state = 'finish';
    race.time = 40.6;
    race.stageIndex = 2;
    const finishTimes = [40.6, 39.8, 41.7, 42.9, 44.1, 45.6, 47.4, 49.8];
    placeField(race, race.cars.map((_, index) => ({
      laps: TOTAL_LAPS,
      fraction: 0.012 + index * 0.014,
      lateral: (index % 3 - 1) * 15,
      speed: 112 - index * 7,
      nitro: 0.3,
    })));
    race.cars.forEach((car, index) => {
      car.finished = true;
      car.finishTime = finishTimes[index];
      car.completedLaps = TOTAL_LAPS;
      car.lap = TOTAL_LAPS;
    });
    race.player.bestLapTime = 12.7;
    race.particles.spawnConfetti(640, 330, 110);
    // Spread the frozen confetti through the air for the screenshot.
    race.particles.particles.forEach((particle, index) => {
      particle.y -= (index * 37) % 210;
      particle.x += ((index * 53) % 90) - 45;
      particle.spin = index * 0.7;
    });
    return;
  }

  // cover (default): lap 2 under floodlights, the whole comet circuit in
  // frame, field spread through the tail sweep, player boosting in P3.
  race.state = 'race';
  race.time = 17.9;
  race.stageIndex = 1;
  placeField(race, [
    { laps: 1, fraction: 0.312, lateral: -7, speed: 221, nitro: 0.58, boosting: true },
    { laps: 1, fraction: 0.356, lateral: 9, speed: 215 },
    { laps: 1, fraction: 0.336, lateral: -14, speed: 217 },
    { laps: 1, fraction: 0.29, lateral: 12, speed: 210 },
    { laps: 1, fraction: 0.272, lateral: -9, speed: 208, angleOffset: 0.18, drifting: true, steer: 0.8 },
    { laps: 1, fraction: 0.238, lateral: 5, speed: 205 },
    { laps: 1, fraction: 0.198, lateral: -12, speed: 201 },
    { laps: 1, fraction: 0.152, lateral: 11, speed: 198 },
  ]);
  race.player.bestLapTime = 13.1;
  race.player.lapStartTime = race.time - 4.4;
  laySkidMarks(race, 0.448, 0.5, 6);
  laySkidMarks(race, 0.255, 0.272, -7);
  smokeBehind(race, race.cars[4], 6);
}
