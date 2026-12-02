// config.js — every shared constant for SENJA GP in one place: canvas size,
// race format, track dimensions and the sunset palette.

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;

export const TOTAL_LAPS = 3;
export const RIVAL_COUNT = 7;

// The circuit is drawn whole, top-down, inside one frame. TRACK_HALF_WIDTH is
// the asphalt half-width in pixels; RUNOFF_WIDTH is the painted apron beyond
// the kerbs before the tyre barrier stops a car.
export const TRACK_HALF_WIDTH = 35;
export const RUNOFF_WIDTH = 27;
export const BARRIER_DISTANCE = TRACK_HALF_WIDTH + RUNOFF_WIDTH;

// Display speed: physics works in px/s, the HUD shows km/h.
export const KMH_PER_PX_SECOND = 0.8;

// Sunset palette, three light stages (one per lap): golden hour, floodlights
// on, then dusk with headlights. The race is against the setting sun.
export const LIGHT_STAGES = [
  { name: 'golden hour', grass: '#3e7d4e', grassDark: '#356b42', sand: '#e8c98f',
    sea: '#2e7fa8', seaLight: '#57b6d9', asphalt: '#3a3f4a', overlay: 'rgba(255,150,60,0.10)' },
  { name: 'floodlights on', grass: '#2f6b43', grassDark: '#285a38', sand: '#d9b57e',
    sea: '#256d94', seaLight: '#439ec4', asphalt: '#343945', overlay: 'rgba(255,110,70,0.14)' },
  { name: 'dusk', grass: '#23523a', grassDark: '#1c4430', sand: '#c4a26e',
    sea: '#1b587e', seaLight: '#3383ab', asphalt: '#2c313d', overlay: 'rgba(70,50,140,0.20)' },
];

export const HUD = {
  panel: 'rgba(16,12,30,0.72)',
  panelEdge: 'rgba(255,190,110,0.85)',
  text: '#fff6e8',
  dim: '#d8c9ae',
  accent: '#ffb347',
  nitro: '#37c8ff',
};

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Shortest signed difference between two angles, in (-PI, PI].
export function angleDifference(a, b) {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// Deterministic pseudo-random generator so scenery and staging are stable
// between runs (mulberry32).
export function seededRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function formatRaceTime(seconds) {
  if (!Number.isFinite(seconds)) return '--:--.-';
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  const whole = Math.floor(rest);
  const tenth = Math.floor((rest - whole) * 10 + 0.001);
  return `${minutes}:${String(whole).padStart(2, '0')}.${tenth}`;
}
