// particles.js — the visible speed: drift smoke, scrape sparks, nitro streaks,
// sand spray off-track and finish confetti, plus persistent skid marks that
// stay on the asphalt for the rest of the race.

import { seededRandom } from './config.js';

export class ParticleSystem {
  constructor() {
    this.particles = [];
    this.skidMarks = [];
    this.random = seededRandom(20261202);
  }

  clear() {
    this.particles.length = 0;
    this.skidMarks.length = 0;
  }

  spawnSmoke(x, y, vx, vy, amount = 2) {
    for (let i = 0; i < amount; i++) {
      this.particles.push({
        kind: 'smoke', x: x + (this.random() - 0.5) * 8, y: y + (this.random() - 0.5) * 8,
        vx: vx * 0.25 + (this.random() - 0.5) * 26,
        vy: vy * 0.25 + (this.random() - 0.5) * 26,
        life: 0, maxLife: 0.65 + this.random() * 0.5,
        size: 5 + this.random() * 6,
      });
    }
  }

  spawnSparks(x, y, angle, amount = 7) {
    for (let i = 0; i < amount; i++) {
      const direction = angle + Math.PI + (this.random() - 0.5) * 1.5;
      const speed = 90 + this.random() * 190;
      this.particles.push({
        kind: 'spark', x, y,
        vx: Math.cos(direction) * speed, vy: Math.sin(direction) * speed,
        life: 0, maxLife: 0.28 + this.random() * 0.3, size: 2,
      });
    }
  }

  spawnSandSpray(x, y, vx, vy) {
    this.particles.push({
      kind: 'sand', x, y,
      vx: -vx * 0.35 + (this.random() - 0.5) * 40,
      vy: -vy * 0.35 + (this.random() - 0.5) * 40,
      life: 0, maxLife: 0.45, size: 3 + this.random() * 3,
    });
  }

  spawnNitroFlame(x, y, angle) {
    this.particles.push({
      kind: 'flame', x, y,
      vx: -Math.cos(angle) * 190 + (this.random() - 0.5) * 30,
      vy: -Math.sin(angle) * 190 + (this.random() - 0.5) * 30,
      life: 0, maxLife: 0.22, size: 6 + this.random() * 5,
    });
  }

  spawnConfetti(x, y, amount = 90) {
    const colours = ['#ffb347', '#ff4fa3', '#37c8ff', '#ffd23e', '#7CFC9a', '#ffffff'];
    for (let i = 0; i < amount; i++) {
      this.particles.push({
        kind: 'confetti', x: x + (this.random() - 0.5) * 260, y: y - 40,
        vx: (this.random() - 0.5) * 120, vy: 30 + this.random() * 90,
        life: 0, maxLife: 1.6 + this.random() * 1.2,
        size: 4 + this.random() * 4,
        colour: colours[i % colours.length],
        spin: this.random() * Math.PI * 2,
      });
    }
  }

  addSkidMark(x1, y1, x2, y2) {
    this.skidMarks.push({ x1, y1, x2, y2 });
    if (this.skidMarks.length > 2600) this.skidMarks.splice(0, 200);
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'smoke') {
        p.size += 17 * dt;
        p.vx *= Math.exp(-1.6 * dt);
        p.vy *= Math.exp(-1.6 * dt);
      }
      if (p.kind === 'confetti') p.spin += dt * 7;
    }
  }

  drawSkidMarks(ctx) {
    ctx.strokeStyle = 'rgba(12,12,16,0.5)';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (const mark of this.skidMarks) {
      ctx.moveTo(mark.x1, mark.y1);
      ctx.lineTo(mark.x2, mark.y2);
    }
    ctx.stroke();
  }

  draw(ctx) {
    for (const p of this.particles) {
      const fade = 1 - p.life / p.maxLife;
      if (p.kind === 'smoke') {
        ctx.fillStyle = `rgba(238,235,230,${0.46 * fade})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'spark') {
        ctx.strokeStyle = `rgba(255,${170 + Math.floor(70 * fade)},60,${fade})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035);
        ctx.stroke();
      } else if (p.kind === 'sand') {
        ctx.fillStyle = `rgba(216,183,124,${0.7 * fade})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'flame') {
        ctx.fillStyle = `rgba(80,200,255,${0.75 * fade})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * fade + 1.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'confetti') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.spin);
        ctx.fillStyle = p.colour;
        ctx.globalAlpha = Math.min(1, fade * 1.6);
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
        ctx.globalAlpha = 1;
      }
    }
  }
}

// Speed lines radiating past the player while nitro burns — speed you can see
// in a single screenshot.
export function drawNitroSpeedLines(ctx, car, time) {
  ctx.save();
  ctx.strokeStyle = 'rgba(160,225,255,0.55)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  const random = seededRandom(Math.floor(time * 24) + 7);
  for (let i = 0; i < 14; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const lateral = side * (30 + random() * 55);
    const behind = -10 - random() * 95;
    const length = 34 + random() * 46;
    const cos = Math.cos(car.angle);
    const sin = Math.sin(car.angle);
    const x = car.x + cos * behind - sin * lateral;
    const y = car.y + sin * behind + cos * lateral;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - cos * length, y - sin * length);
    ctx.stroke();
  }
  ctx.restore();
}
