// track.js — geometry of the Senja comet circuit: a closed Catmull-Rom spline
// through hand-placed control points, sampled once into centreline points with
// tangent, normal, arc length and curvature. Everything else (physics, AI,
// rendering, checkpoints) queries this module; nothing re-derives the shape.

import { clamp } from './config.js';

// Control points of the curling-comet circuit, clockwise from the start line
// on the bottom straight: a fast tail sweep to the right, a tight curl back
// through the middle (the heavy braking hairpin), then the long top straight
// and the left-hand bowl. The whole shape fits one 1280x720 frame.
const CONTROL_POINTS = [
  [285, 548], [505, 582], [775, 562], [1015, 482], [1138, 362],
  [1002, 298], [862, 342], [758, 222], [558, 142], [342, 152],
  [192, 262], [184, 422],
];

const SAMPLES_PER_SEGMENT = 64;

// Eight ordered checkpoints around the lap; a lap only counts when a car has
// visited them in order, so cutting across the infield gains nothing.
export const CHECKPOINT_FRACTIONS = [0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1.0];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x: 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t +
      (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
      (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    y: 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t +
      (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
      (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  };
}

export function buildTrack() {
  const points = [];
  const n = CONTROL_POINTS.length;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL_POINTS[(i - 1 + n) % n];
    const p1 = CONTROL_POINTS[i];
    const p2 = CONTROL_POINTS[(i + 1) % n];
    const p3 = CONTROL_POINTS[(i + 2) % n];
    for (let j = 0; j < SAMPLES_PER_SEGMENT; j++) {
      points.push(catmullRom(p0, p1, p2, p3, j / SAMPLES_PER_SEGMENT));
    }
  }
  const count = points.length;
  const samples = new Array(count);
  let length = 0;
  for (let i = 0; i < count; i++) {
    const prev = points[(i - 1 + count) % count];
    const here = points[i];
    const next = points[(i + 1) % count];
    if (i > 0) length += Math.hypot(here.x - prev.x, here.y - prev.y);
    let tx = next.x - prev.x;
    let ty = next.y - prev.y;
    const magnitude = Math.hypot(tx, ty) || 1;
    tx /= magnitude;
    ty /= magnitude;
    samples[i] = {
      x: here.x, y: here.y, tx, ty,
      nx: -ty, ny: tx, // left-hand normal of travel
      s: length, kappa: 0,
    };
  }
  const totalLength = length + Math.hypot(
    points[0].x - points[count - 1].x, points[0].y - points[count - 1].y);

  // Signed curvature from heading change, smoothed over neighbours so the AI
  // braking zones and the racing line are stable.
  const rawKappa = new Array(count);
  for (let i = 0; i < count; i++) {
    const a = samples[(i - 4 + count) % count];
    const b = samples[(i + 4) % count];
    let turn = Math.atan2(b.ty, b.tx) - Math.atan2(a.ty, a.tx);
    if (turn > Math.PI) turn -= Math.PI * 2;
    if (turn < -Math.PI) turn += Math.PI * 2;
    rawKappa[i] = turn / Math.max(8 * (totalLength / count), 1);
  }
  for (let i = 0; i < count; i++) {
    let sum = 0;
    for (let k = -6; k <= 6; k++) sum += rawKappa[(i + k + count) % count];
    samples[i].kappa = sum / 13;
  }

  return { samples, totalLength, controlPoints: CONTROL_POINTS };
}

export function wrapDistance(track, s) {
  const L = track.totalLength;
  return ((s % L) + L) % L;
}

// Interpolated centreline frame at arc distance s, offset laterally.
export function pointAt(track, s, lateral = 0) {
  const { samples, totalLength } = track;
  const wrapped = wrapDistance(track, s);
  let lo = 0;
  let hi = samples.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (samples[mid].s <= wrapped) lo = mid; else hi = mid - 1;
  }
  const a = samples[lo];
  const b = samples[(lo + 1) % samples.length];
  const segmentLength = (lo + 1 < samples.length ? b.s : totalLength) - a.s;
  const t = segmentLength > 0 ? clamp((wrapped - a.s) / segmentLength, 0, 1) : 0;
  const x = a.x + (b.x - a.x) * t;
  const y = a.y + (b.y - a.y) * t;
  let tx = a.tx + (b.tx - a.tx) * t;
  let ty = a.ty + (b.ty - a.ty) * t;
  const magnitude = Math.hypot(tx, ty) || 1;
  tx /= magnitude;
  ty /= magnitude;
  const nx = -ty;
  const ny = tx;
  return {
    x: x + nx * lateral, y: y + ny * lateral,
    cx: x, cy: y, tx, ty, nx, ny,
    angle: Math.atan2(ty, tx),
    kappa: a.kappa + (b.kappa - a.kappa) * t,
    index: lo,
  };
}

// Nearest centreline sample to (x, y). With a hint index the search stays in a
// window around the car's last known position, which keeps progress honest
// where the comet curl passes near itself.
export function nearestOnTrack(track, x, y, hintIndex = -1) {
  const { samples } = track;
  const count = samples.length;
  let bestIndex = 0;
  let bestDistanceSq = Infinity;
  const consider = (i) => {
    const sample = samples[i];
    const dx = x - sample.x;
    const dy = y - sample.y;
    const d = dx * dx + dy * dy;
    if (d < bestDistanceSq) {
      bestDistanceSq = d;
      bestIndex = i;
    }
  };
  if (hintIndex >= 0) {
    for (let k = -110; k <= 110; k++) consider((hintIndex + k + count) % count);
  } else {
    for (let i = 0; i < count; i++) consider(i);
  }
  const sample = samples[bestIndex];
  const lateral = (x - sample.x) * sample.nx + (y - sample.y) * sample.ny;
  return {
    index: bestIndex,
    s: sample.s,
    lateral,
    distance: Math.sqrt(bestDistanceSq),
    kappa: sample.kappa,
    angle: Math.atan2(sample.ty, sample.tx),
  };
}

// Strongest curvature between two arc distances ahead — the AI's braking eye.
export function maxCurvatureAhead(track, s, fromAhead, toAhead) {
  let worst = 0;
  for (let d = fromAhead; d <= toAhead; d += 18) {
    const frame = pointAt(track, s + d);
    worst = Math.max(worst, Math.abs(frame.kappa));
  }
  return worst;
}

// Place a racer object exactly on the circuit (grid slots, screenshot staging).
export function placeOnTrack(car, track, s, lateral, speed = 0, angleOffset = 0) {
  const frame = pointAt(track, s, lateral);
  car.x = frame.x;
  car.y = frame.y;
  car.angle = frame.angle + angleOffset;
  car.vx = Math.cos(frame.angle) * speed;
  car.vy = Math.sin(frame.angle) * speed;
  car.trackIndex = frame.index;
  car.trackS = wrapDistance(track, s);
  car.lateral = lateral;
  car.progress = s;
  return car;
}
