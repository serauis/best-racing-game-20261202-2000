// input.js — keyboard and mouse state for the game. Held keys are polled each
// frame for driving; discrete presses are queued so menus, pause and restart
// never miss a tap between frames. Mouse clicks are mapped into the fixed
// 1280x720 game coordinate space whatever the window size.

import { VIEW_HEIGHT, VIEW_WIDTH, clamp } from './config.js';

const PREVENT_DEFAULT_CODES = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space',
]);

export class Input {
  constructor(canvas, onFirstInteraction) {
    this.canvas = canvas;
    this.held = new Set();
    this.pressedQueue = [];
    this.clickQueue = [];
    this.mouse = { x: 0, y: 0 };
    this.onFirstInteraction = onFirstInteraction;
    this.interacted = false;

    window.addEventListener('keydown', (event) => {
      if (PREVENT_DEFAULT_CODES.has(event.code)) event.preventDefault();
      this.noteInteraction();
      if (!event.repeat) this.pressedQueue.push(event.code);
      this.held.add(event.code);
    });
    window.addEventListener('keyup', (event) => {
      this.held.delete(event.code);
    });
    window.addEventListener('blur', () => this.held.clear());

    canvas.addEventListener('mousemove', (event) => {
      this.mouse = this.toGameCoordinates(event);
    });
    canvas.addEventListener('mousedown', (event) => {
      this.noteInteraction();
      this.clickQueue.push(this.toGameCoordinates(event));
    });
    canvas.addEventListener('touchstart', (event) => {
      this.noteInteraction();
      const touch = event.changedTouches[0];
      this.clickQueue.push(this.toGameCoordinates(touch));
      event.preventDefault();
    }, { passive: false });
  }

  noteInteraction() {
    if (!this.interacted) {
      this.interacted = true;
      if (this.onFirstInteraction) this.onFirstInteraction();
    }
  }

  toGameCoordinates(event) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: clamp(((event.clientX - rect.left) / rect.width) * VIEW_WIDTH, 0, VIEW_WIDTH),
      y: clamp(((event.clientY - rect.top) / rect.height) * VIEW_HEIGHT, 0, VIEW_HEIGHT),
    };
  }

  isHeld(...codes) {
    return codes.some((code) => this.held.has(code));
  }

  // Returns and clears queued discrete presses / clicks for this frame.
  takePresses() {
    const presses = this.pressedQueue;
    this.pressedQueue = [];
    return presses;
  }

  takeClicks() {
    const clicks = this.clickQueue;
    this.clickQueue = [];
    return clicks;
  }

  // The player's driving control for this frame, in physics.js terms.
  drivingControl() {
    const accelerate = this.isHeld('KeyW', 'ArrowUp');
    const brake = this.isHeld('KeyS', 'ArrowDown');
    const left = this.isHeld('KeyA', 'ArrowLeft');
    const right = this.isHeld('KeyD', 'ArrowRight');
    return {
      throttle: accelerate ? 1 : brake ? -1 : 0,
      steer: (right ? 1 : 0) - (left ? 1 : 0),
      handbrake: this.isHeld('Space', 'ShiftLeft', 'ShiftRight'),
      nitro: this.isHeld('KeyE', 'KeyF'),
    };
  }
}
