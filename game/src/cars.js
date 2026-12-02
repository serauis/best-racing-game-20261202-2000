// cars.js — the entry list: three selectable player cars that genuinely trade
// top speed, grip and acceleration, and seven named rivals with distinct
// colours and silhouettes. Also builds the mutable racer state for a race.

export const PLAYER_CARS = [
  {
    id: 'komet-gt', name: 'KOMET GT', shape: 'gt',
    tagline: 'Balanced all-rounder',
    color: '#ff7a1a', accent: '#ffd23e', cockpit: '#20242e',
    topSpeed: 232, acceleration: 157, grip: 7.2, steering: 2.0,
    bars: { speed: 0.72, grip: 0.72, accel: 0.72 },
  },
  {
    id: 'bayu-sprint', name: 'BAYU SPRINT', shape: 'wedge',
    tagline: 'Fastest, slides happily',
    color: '#12b5a5', accent: '#e8fffb', cockpit: '#17303a',
    topSpeed: 251, acceleration: 150, grip: 5.4, steering: 2.2,
    bars: { speed: 0.95, grip: 0.45, accel: 0.62 },
  },
  {
    id: 'karang-awd', name: 'KARANG AWD', shape: 'boxy',
    tagline: 'Grips and launches hard',
    color: '#8b5cf6', accent: '#ffb347', cockpit: '#241a3a',
    topSpeed: 219, acceleration: 179, grip: 9.4, steering: 1.9,
    bars: { speed: 0.5, grip: 0.95, accel: 0.92 },
  },
];

export const RIVALS = [
  { name: 'SARI', color: '#e63946', accent: '#ffffff', shape: 'gt', skill: 1.0, lane: -8 },
  { name: 'BIMO', color: '#2f6fed', accent: '#ffd23e', shape: 'wedge', skill: 0.985, lane: 9 },
  { name: 'DEWI', color: '#ffd23e', accent: '#e63946', shape: 'fin', skill: 0.975, lane: -13 },
  { name: 'AGUS', color: '#37b24d', accent: '#eaffea', shape: 'boxy', skill: 0.965, lane: 13 },
  { name: 'RINA', color: '#ff4fa3', accent: '#ffffff', shape: 'wedge', skill: 0.955, lane: -4 },
  { name: 'JOKO', color: '#f2f2f2', accent: '#2f6fed', shape: 'gt', skill: 0.945, lane: 5 },
  { name: 'TITO', color: '#22252d', accent: '#ffb347', shape: 'fin', skill: 0.935, lane: 0 },
];

// One racer: identity (from a definition above) plus live race state that
// physics.js and ai.js mutate each step.
export function createRacer(definition, isPlayer, gridSlot) {
  return {
    name: definition.name,
    color: definition.color,
    accent: definition.accent,
    cockpit: definition.cockpit || '#20242e',
    shape: definition.shape,
    isPlayer,
    gridSlot,
    // Performance. Rivals share the balanced chassis, scaled by skill.
    topSpeed: definition.topSpeed || 229 * (definition.skill || 1),
    acceleration: definition.acceleration || 154 * (definition.skill || 1),
    grip: definition.grip || 7.0,
    steering: definition.steering || 2.0,
    skill: definition.skill || 1,
    lane: definition.lane || 0,
    // Live state.
    x: 0, y: 0, angle: 0, vx: 0, vy: 0,
    trackIndex: -1, trackS: 0, lateral: 0, progress: 0,
    lap: 1, completedLaps: 0, nextCheckpoint: 0,
    lapStartTime: 0, lastLapTime: null, bestLapTime: null,
    finished: false, finishTime: null,
    nitro: isPlayer ? 0.45 : 0.3,
    drifting: false, offTrack: false, scraping: false, boosting: false,
    steerVisual: 0, rubberBand: 1, aiPhase: gridSlot * 1.37,
  };
}

export function speedOf(car) {
  return Math.hypot(car.vx, car.vy);
}

export function forwardSpeedOf(car) {
  return car.vx * Math.cos(car.angle) + car.vy * Math.sin(car.angle);
}
