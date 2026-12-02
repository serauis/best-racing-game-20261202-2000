// ai.js — rival drivers. Each one aims at a point on the racing line ahead,
// brakes for curvature it can see coming (so the hairpin is a real braking
// zone for everyone), avoids the car in front, and rubber-bands gently
// against the player so the field stays close without ever teleporting.

import { clamp, angleDifference } from './config.js';
import { maxCurvatureAhead, pointAt } from './track.js';
import { forwardSpeedOf } from './cars.js';

// Lateral acceleration the chassis can hold; corner speed follows from it.
const LATERAL_GRIP_BUDGET = 238;

export function cornerSpeedFor(curvature, topSpeed) {
  if (curvature < 0.0008) return topSpeed;
  return clamp(Math.sqrt(LATERAL_GRIP_BUDGET / curvature), 78, topSpeed);
}

export function aiControl(car, cars, track, playerProgress, raceTime) {
  const speed = Math.max(forwardSpeedOf(car), 0);

  // Gentle rubber-banding: trailing rivals find a few percent, leaders ease.
  const gapToPlayer = playerProgress - car.progress;
  car.rubberBand = car.finished ? 0.72 : clamp(1 + gapToPlayer * 0.00011, 0.962, 1.055);
  const effectiveTop = car.topSpeed * car.rubberBand;

  // Racing line: lean to the inside of the corner ahead, keep a personal
  // lane bias, and step aside for a slower car directly in front.
  const aheadFrame = pointAt(track, car.trackS + 95);
  let targetLateral = clamp(-aheadFrame.kappa * 1350, -17, 17) + car.lane * 0.45;
  for (const other of cars) {
    if (other === car) continue;
    const progressGap = other.progress - car.progress;
    if (progressGap > 4 && progressGap < 58 && Math.abs(other.lateral - car.lateral) < 17) {
      targetLateral += other.lateral >= car.lateral ? -19 : 19;
    }
  }
  targetLateral = clamp(targetLateral, -24, 24);

  const lookAhead = 42 + speed * 0.52;
  const target = pointAt(track, car.trackS + lookAhead, targetLateral);
  const headingToTarget = Math.atan2(target.y - car.y, target.x - car.x);
  const steer = clamp(angleDifference(headingToTarget, car.angle) * 2.4, -1, 1);

  // Braking eye: the tightest curvature in the next stretch sets the speed.
  const brakingCurvature = maxCurvatureAhead(track, car.trackS, 25, 25 + speed * 0.85);
  const desiredSpeed = cornerSpeedFor(brakingCurvature, effectiveTop) * (0.97 + car.skill * 0.05);

  let throttle = 0.25;
  if (speed < desiredSpeed - 6) throttle = 1;
  else if (speed > desiredSpeed + 14) throttle = -1;
  else if (speed > desiredSpeed + 4) throttle = -0.35;

  // Launch stagger so the grid does not move as one block.
  if (raceTime < 0.1 + (car.gridSlot % 4) * 0.09) throttle = 0;

  const onStraight = brakingCurvature < 0.0022;
  const nitro = onStraight && car.nitro > 0.62 && gapToPlayer > 60 && speed > 138;
  const handbrake = brakingCurvature > 0.011 && speed > desiredSpeed * 1.04;

  return { throttle, steer, handbrake, nitro };
}
