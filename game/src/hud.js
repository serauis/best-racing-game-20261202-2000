// hud.js — race interface that lives on the screen edges, never over the
// road: lap/position top-left, times top-centre, standings tower top-right,
// nitro bottom-left, big speed readout bottom-right, countdown lights and
// centre messages. Sized to stay readable when a screenshot is shrunk.

import { HUD, TOTAL_LAPS, VIEW_WIDTH, clamp, formatRaceTime } from './config.js';

function panel(ctx, x, y, width, height) {
  ctx.fillStyle = HUD.panel;
  ctx.strokeStyle = HUD.panelEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 12);
  ctx.fill();
  ctx.stroke();
}

export function drawRaceHud(ctx, view) {
  drawLapAndPosition(ctx, view);
  drawTimes(ctx, view);
  drawStandings(ctx, view);
  drawNitro(ctx, view);
  drawSpeed(ctx, view);
  if (view.message) drawCentreMessage(ctx, view.message, view.messageAlpha ?? 1);
}

function drawLapAndPosition(ctx, view) {
  panel(ctx, 14, 14, 212, 86);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = HUD.accent;
  ctx.font = '900 15px system-ui, sans-serif';
  ctx.fillText('LAP', 30, 42);
  ctx.fillStyle = HUD.text;
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.fillText(`${view.lap}/${TOTAL_LAPS}`, 28, 88);
  ctx.fillStyle = HUD.accent;
  ctx.font = '900 15px system-ui, sans-serif';
  ctx.fillText('POS', 138, 42);
  ctx.fillStyle = HUD.text;
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.fillText(`${view.position}`, 136, 88);
  ctx.fillStyle = HUD.dim;
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.fillText(`/${view.fieldSize}`, 168, 88);
}

function drawTimes(ctx, view) {
  panel(ctx, VIEW_WIDTH / 2 - 128, 14, 256, 62);
  ctx.textAlign = 'center';
  ctx.fillStyle = HUD.text;
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText(formatRaceTime(view.raceTime), VIEW_WIDTH / 2, 48);
  ctx.fillStyle = HUD.dim;
  ctx.font = '700 14.5px system-ui, sans-serif';
  const best = view.bestLapTime ? `BEST ${formatRaceTime(view.bestLapTime)}` : 'BEST --:--.-';
  ctx.fillText(`LAP ${formatRaceTime(view.lapTime)}   ${best}`, VIEW_WIDTH / 2, 69);
}

function drawStandings(ctx, view) {
  const x = VIEW_WIDTH - 182;
  panel(ctx, x, 14, 168, 30 + view.standings.length * 21);
  ctx.textAlign = 'left';
  ctx.fillStyle = HUD.accent;
  ctx.font = '900 13px system-ui, sans-serif';
  ctx.fillText('STANDINGS', x + 14, 36);
  view.standings.forEach((entry, index) => {
    const y = 58 + index * 21;
    if (entry.isPlayer) {
      ctx.fillStyle = 'rgba(255,210,62,0.22)';
      ctx.beginPath();
      ctx.roundRect(x + 7, y - 14, 154, 19, 5);
      ctx.fill();
    }
    ctx.fillStyle = entry.colour;
    ctx.beginPath();
    ctx.roundRect(x + 14, y - 11, 15, 11, 3);
    ctx.fill();
    ctx.fillStyle = HUD.text;
    ctx.font = entry.isPlayer ? '900 14.5px system-ui, sans-serif' : '700 14.5px system-ui, sans-serif';
    ctx.fillText(`${index + 1}. ${entry.name}${entry.finished ? '  ✓' : ''}`, x + 37, y);
  });
}

function drawNitro(ctx, view) {
  panel(ctx, 14, 624, 252, 82);
  ctx.textAlign = 'left';
  ctx.fillStyle = HUD.nitro;
  ctx.font = '900 16px system-ui, sans-serif';
  ctx.fillText(view.boosting ? 'NITRO!' : 'NITRO', 30, 652);
  ctx.fillStyle = HUD.dim;
  ctx.font = '700 12.5px system-ui, sans-serif';
  ctx.fillText('drift to charge · hold E', 96, 652);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.roundRect(30, 662, 220, 17, 8);
  ctx.fill();
  const fill = clamp(view.nitro, 0, 1);
  if (fill > 0.01) {
    const gradient = ctx.createLinearGradient(30, 0, 250, 0);
    gradient.addColorStop(0, '#1d7fd6');
    gradient.addColorStop(1, '#6fe3ff');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.roundRect(30, 662, 220 * fill, 17, 8);
    ctx.fill();
  }
  if (view.drifting) {
    ctx.fillStyle = '#ffd23e';
    ctx.font = '900 17px system-ui, sans-serif';
    ctx.fillText('DRIFT +NITRO', 30, 700);
  } else if (view.offTrack) {
    ctx.fillStyle = '#ff9d5c';
    ctx.font = '900 15px system-ui, sans-serif';
    ctx.fillText('OFF TRACK!', 30, 700);
  }
}

function drawSpeed(ctx, view) {
  panel(ctx, VIEW_WIDTH - 252, 612, 238, 94);
  ctx.textAlign = 'right';
  ctx.fillStyle = HUD.text;
  ctx.font = '900 56px system-ui, sans-serif';
  ctx.fillText(`${Math.round(view.speedKmh)}`, VIEW_WIDTH - 92, 672);
  ctx.fillStyle = HUD.accent;
  ctx.font = '900 19px system-ui, sans-serif';
  ctx.fillText('km/h', VIEW_WIDTH - 30, 672);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.roundRect(VIEW_WIDTH - 232, 684, 202, 11, 5);
  ctx.fill();
  const fraction = clamp(view.speedKmh / Math.max(view.topKmh, 1), 0, 1);
  if (fraction > 0.01) {
    ctx.fillStyle = view.boosting ? HUD.nitro : '#ff7a1a';
    ctx.beginPath();
    ctx.roundRect(VIEW_WIDTH - 232, 684, 202 * fraction, 11, 5);
    ctx.fill();
  }
}

export function drawCentreMessage(ctx, message, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.textAlign = 'center';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(16,12,30,0.88)';
  ctx.strokeText(message, VIEW_WIDTH / 2, 196);
  ctx.fillStyle = '#ffd23e';
  ctx.fillText(message, VIEW_WIDTH / 2, 196);
  ctx.restore();
}

// Three start lights over the grid; `lit` is 0..3, `go` turns them green.
export function drawCountdownLights(ctx, lit, go) {
  const width = 252;
  const x = VIEW_WIDTH / 2 - width / 2;
  panel(ctx, x, 96, width, 86);
  for (let i = 0; i < 3; i++) {
    const cx = VIEW_WIDTH / 2 + (i - 1) * 72;
    const cy = 139;
    const on = go || i < lit;
    ctx.fillStyle = on ? (go ? '#37e08b' : '#ff3b30') : 'rgba(255,255,255,0.14)';
    if (on) {
      ctx.shadowColor = go ? '#37e08b' : '#ff3b30';
      ctx.shadowBlur = 24;
    }
    ctx.beginPath();
    ctx.arc(cx, cy, 27, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,246,232,0.8)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = HUD.text;
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.fillText(go ? 'GO!' : 'GET READY…', VIEW_WIDTH / 2, 176);
}
