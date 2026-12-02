// physics.js — arcade car physics shared by the player and every rival:
// velocity decomposed into forward/lateral parts, grip that kills sideways
// slide (handbrake loosens it into a drift), off-track slowdown, tyre-barrier
// scrapes, ordered checkpoints and lap timing. No rendering, no input here.

import { BARRIER_DISTANCE, TOTAL_LAPS, TRACK_HALF_WIDTH, clamp } from './config.js';
import { CHECKPOINT_FRACTIONS, nearestOnTrack, pointAt } from './track.js';
import { forwardSpeedOf, speedOf } from './cars.js';

const REVERSE_TOP_SPEED = 58;
const OFF_TRACK_TOP_SPEED = 108;

// control: { throttle: -1..1, steer: -1..1, handbrake, nitro }
// onEvent(type, car) reports 'scrape', 'lap' and 'finish' to the race layer.
export function stepRacer(car, control, dt, track, raceTime, onEvent) {
  const forwardX = Math.cos(car.angle);
  const forwardY = Math.sin(car.angle);
  let forwardSpeed = car.vx * forwardX + car.vy * forwardY;
  let lateralSpeed = -car.vx * forwardY + car.vy * forwardX;

  car.offTrack = Math.abs(car.lateral) > TRACK_HALF_WIDTH;
  car.boosting = Boolean(control.nitro) && car.nitro > 0.01 && forwardSpeed > 30;
  const topSpeed = (car.offTrack ? OFF_TRACK_TOP_SPEED : car.topSpeed * car.rubberBand) +
    (car.boosting ? 54 : 0);

  // Engine, brake and reverse.
  if (control.throttle > 0) {
    const headroom = clamp(1 - forwardSpeed / topSpeed, 0, 1);
    forwardSpeed += car.acceleration * control.throttle * (0.25 + 0.75 * headroom) * dt;
  } else if (control.throttle < 0) {
    if (forwardSpeed > 10) {
      forwardSpeed += 262 * control.throttle * dt; // braking
    } else {
      forwardSpeed = Math.max(forwardSpeed + 118 * control.throttle * dt, -REVERSE_TOP_SPEED);
    }
  }
  if (car.boosting) {
    forwardSpeed += 188 * dt;
    car.nitro = Math.max(0, car.nitro - 0.42 * dt);
  }
  if (control.handbrake && forwardSpeed > 0) forwardSpeed -= 42 * dt;

  // Drag and the heavy slowdown for grass and sand.
  const drag = car.offTrack ? 0.85 : 0.1;
  forwardSpeed *= Math.exp(-drag * dt);
  if (forwardSpeed > topSpeed) forwardSpeed = Math.max(topSpeed, forwardSpeed - 170 * dt);

  // Steering bites with speed; the handbrake sharpens rotation into a drift.
  const steerAuthority = clamp(forwardSpeed / 72, -1, 1);
  car.angle += control.steer * car.steering * steerAuthority *
    (control.handbrake ? 1.4 : 1) * dt;
  car.steerVisual = control.steer;

  // Grip: sideways velocity bleeds away fast on asphalt, slowly in a drift.
  const gripRate = control.handbrake ? 1.5 : car.offTrack ? 3.2 : car.grip;
  lateralSpeed *= Math.exp(-gripRate * dt);

  const newForwardX = Math.cos(car.angle);
  const newForwardY = Math.sin(car.angle);
  car.vx = newForwardX * forwardSpeed - newForwardY * lateralSpeed;
  car.vy = newForwardY * forwardSpeed + newForwardX * lateralSpeed;
  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // Drift state feeds smoke, skid marks and the nitro bonus.
  car.drifting = Math.abs(lateralSpeed) > 34 && speedOf(car) > 92 && !car.offTrack;
  if (car.drifting) car.nitro = Math.min(1, car.nitro + 0.2 * dt);

  updateTrackPosition(car, track, dt, raceTime, onEvent);
}

function updateTrackPosition(car, track, dt, raceTime, onEvent) {
  const previousS = car.trackS;
  const nearest = nearestOnTrack(track, car.x, car.y, car.trackIndex);
  car.trackIndex = nearest.index;
  car.trackS = nearest.s;
  car.lateral = nearest.lateral;
  car.scraping = false;

  // Tyre barrier at the edge of the runoff: push back, kill outward motion,
  // scrub speed and report the scrape for sparks and sound.
  if (Math.abs(nearest.lateral) > BARRIER_DISTANCE) {
    const side = Math.sign(nearest.lateral);
    const frame = pointAt(track, nearest.s, side * BARRIER_DISTANCE);
    car.x = frame.x;
    car.y = frame.y;
    const outward = car.vx * frame.nx * side + car.vy * frame.ny * side;
    if (outward > 0) {
      car.vx -= frame.nx * side * outward;
      car.vy -= frame.ny * side * outward;
    }
    if (speedOf(car) > 62) {
      car.scraping = true;
      onEvent('scrape', car);
    }
    car.vx *= 0.84;
    car.vy *= 0.84;
    car.lateral = side * BARRIER_DISTANCE;
  }

  // Race progress from centreline movement. The per-step clamp means a jump
  // across the infield cannot teleport progress forward.
  let delta = nearest.s - previousS;
  const L = track.totalLength;
  if (delta > L / 2) delta -= L;
  if (delta < -L / 2) delta += L;
  const maxDelta = speedOf(car) * dt + 5;
  car.progress += clamp(delta, -maxDelta, maxDelta);

  // Ordered checkpoints; crossing the last one completes the lap.
  let guard = 0;
  while (guard++ < 4) {
    const fraction = CHECKPOINT_FRACTIONS[car.nextCheckpoint];
    const threshold = (car.completedLaps + fraction) * L;
    if (car.progress < threshold) break;
    car.nextCheckpoint += 1;
    if (car.nextCheckpoint >= CHECKPOINT_FRACTIONS.length) {
      car.nextCheckpoint = 0;
      car.completedLaps += 1;
      car.lap = Math.min(car.completedLaps + 1, TOTAL_LAPS);
      const lapTime = raceTime - car.lapStartTime;
      if (car.completedLaps >= 1 && lapTime > 5) {
        car.lastLapTime = lapTime;
        if (car.bestLapTime === null || lapTime < car.bestLapTime) car.bestLapTime = lapTime;
      }
      car.lapStartTime = raceTime;
      onEvent(car.completedLaps >= TOTAL_LAPS ? 'finish' : 'lap', car);
    }
  }
}

// Gentle car-to-car contact: separate overlapping cars and damp the closing
// speed so a nudge costs momentum but never launches anyone.
export function resolveCarCollisions(cars, onEvent) {
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const distance = Math.hypot(dx, dy);
      const minDistance = 31;
      if (distance === 0 || distance >= minDistance) continue;
      const push = (minDistance - distance) / 2;
      const ux = dx / distance;
      const uy = dy / distance;
      a.x -= ux * push;
      a.y -= uy * push;
      b.x += ux * push;
      b.y += uy * push;
      const closing = (a.vx - b.vx) * ux + (a.vy - b.vy) * uy;
      if (closing > 0) {
        const impulse = closing * 0.42;
        a.vx -= ux * impulse;
        a.vy -= uy * impulse;
        b.vx += ux * impulse;
        b.vy += uy * impulse;
        if (closing > 42) onEvent('bump', a);
      }
    }
  }
}

export { forwardSpeedOf, speedOf };
