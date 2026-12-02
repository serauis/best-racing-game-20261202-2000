// screens.js — full-screen states drawn over the circuit: the title and
// car-select menu, the finish podium with full results, and the pause card.
// Button rectangles are exported so main.js can hit-test mouse clicks.

import { HUD, VIEW_HEIGHT, VIEW_WIDTH, formatRaceTime } from './config.js';
import { PLAYER_CARS } from './cars.js';
import { drawCarPreview } from './render-cars.js';

export const MENU_LAYOUT = {
  cards: PLAYER_CARS.map((_, i) => ({ x: 196 + i * 308, y: 318, width: 284, height: 218 })),
  startButton: { x: VIEW_WIDTH / 2 - 170, y: 566, width: 340, height: 62 },
};

export const RESULTS_LAYOUT = {
  againButton: { x: VIEW_WIDTH / 2 - 262, y: 596, width: 248, height: 54 },
  menuButton: { x: VIEW_WIDTH / 2 + 14, y: 596, width: 248, height: 54 },
};

export function pointInRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height;
}

function dimBackground(ctx, alpha) {
  const gradient = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
  gradient.addColorStop(0, `rgba(24,14,44,${alpha})`);
  gradient.addColorStop(1, `rgba(58,22,40,${alpha})`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
}

function drawButton(ctx, rect, label, primary) {
  ctx.fillStyle = primary ? '#ff7a1a' : 'rgba(16,12,30,0.82)';
  ctx.strokeStyle = primary ? '#ffd23e' : HUD.panelEdge;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.width, rect.height, 14);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fff6e8';
  ctx.font = '900 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, rect.x + rect.width / 2, rect.y + rect.height / 2 + 1);
  ctx.textBaseline = 'alphabetic';
}

function drawStatBar(ctx, x, y, label, fraction, colour) {
  ctx.textAlign = 'left';
  ctx.fillStyle = HUD.dim;
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.fillText(label, x, y + 4);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.roundRect(x + 52, y - 6, 168, 11, 5);
  ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.roundRect(x + 52, y - 6, 168 * fraction, 11, 5);
  ctx.fill();
}

export function drawMenu(ctx, selectedIndex) {
  dimBackground(ctx, 0.58);
  ctx.textAlign = 'center';

  ctx.font = '900 92px system-ui, sans-serif';
  ctx.lineWidth = 14;
  ctx.strokeStyle = 'rgba(16,12,30,0.9)';
  ctx.strokeText('SENJA GP', VIEW_WIDTH / 2, 128);
  const titleGradient = ctx.createLinearGradient(0, 50, 0, 135);
  titleGradient.addColorStop(0, '#ffd23e');
  titleGradient.addColorStop(1, '#ff6a1a');
  ctx.fillStyle = titleGradient;
  ctx.fillText('SENJA GP', VIEW_WIDTH / 2, 128);

  ctx.fillStyle = HUD.text;
  ctx.font = '800 27px system-ui, sans-serif';
  ctx.fillText('LAST LIGHT GRAND PRIX', VIEW_WIDTH / 2, 172);
  ctx.fillStyle = HUD.dim;
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillText('3 laps · 8 cars · the last race before the sun sets — floodlights on lap 2, headlights on lap 3',
    VIEW_WIDTH / 2, 206);
  ctx.fillStyle = HUD.accent;
  ctx.font = '900 19px system-ui, sans-serif';
  ctx.fillText('CHOOSE YOUR CAR  (click or 1 · 2 · 3)', VIEW_WIDTH / 2, 292);

  PLAYER_CARS.forEach((car, index) => {
    const rect = MENU_LAYOUT.cards[index];
    const selected = index === selectedIndex;
    ctx.fillStyle = selected ? 'rgba(255,150,50,0.24)' : 'rgba(16,12,30,0.78)';
    ctx.strokeStyle = selected ? '#ffd23e' : 'rgba(255,190,110,0.45)';
    ctx.lineWidth = selected ? 4 : 2;
    ctx.beginPath();
    ctx.roundRect(rect.x, rect.y, rect.width, rect.height, 16);
    ctx.fill();
    ctx.stroke();
    drawCarPreview(ctx, car, rect.x + rect.width / 2, rect.y + 58, 2.05);
    ctx.textAlign = 'center';
    ctx.fillStyle = HUD.text;
    ctx.font = '900 25px system-ui, sans-serif';
    ctx.fillText(car.name, rect.x + rect.width / 2, rect.y + 122);
    ctx.fillStyle = HUD.dim;
    ctx.font = '600 15.5px system-ui, sans-serif';
    ctx.fillText(car.tagline, rect.x + rect.width / 2, rect.y + 146);
    drawStatBar(ctx, rect.x + 26, rect.y + 166, 'SPEED', car.bars.speed, '#ff7a1a');
    drawStatBar(ctx, rect.x + 26, rect.y + 186, 'GRIP', car.bars.grip, '#37c8ff');
    drawStatBar(ctx, rect.x + 26, rect.y + 206, 'ACCEL', car.bars.accel, '#ffd23e');
  });

  drawButton(ctx, MENU_LAYOUT.startButton, 'START RACE', true);
  ctx.textAlign = 'center';
  ctx.fillStyle = HUD.text;
  ctx.font = '700 17.5px system-ui, sans-serif';
  ctx.fillText('W A S D / arrows drive · SPACE handbrake drift · E nitro · P pause · R restart · N mute',
    VIEW_WIDTH / 2, 668);
  ctx.fillStyle = HUD.dim;
  ctx.font = '600 15.5px system-ui, sans-serif';
  ctx.fillText('Brake early for the comet-curl hairpin — drifting charges your nitro.',
    VIEW_WIDTH / 2, 694);
}

// results: ordered [{ name, colour, accent, shape, cockpit, isPlayer, timeText }]
export function drawResults(ctx, results, playerPosition, bestLapTime) {
  dimBackground(ctx, 0.52);
  const panelX = VIEW_WIDTH / 2 - 360;
  ctx.fillStyle = 'rgba(16,12,30,0.88)';
  ctx.strokeStyle = HUD.panelEdge;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(panelX, 58, 720, 612, 20);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = '900 52px system-ui, sans-serif';
  const headline = playerPosition === 1 ? 'YOU WIN AT SUNSET!' :
    playerPosition <= 3 ? `PODIUM — P${playerPosition}!` : `FINISHED P${playerPosition}`;
  ctx.fillText(headline, VIEW_WIDTH / 2, 122);
  ctx.fillStyle = HUD.dim;
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillText(bestLapTime ? `Your best lap ${formatRaceTime(bestLapTime)}` : 'The sun has set on Senja Circuit',
    VIEW_WIDTH / 2, 152);

  drawPodium(ctx, results.slice(0, 3));

  results.forEach((entry, index) => {
    const y = 404 + index * 24.5;
    if (entry.isPlayer) {
      ctx.fillStyle = 'rgba(255,210,62,0.2)';
      ctx.beginPath();
      ctx.roundRect(panelX + 42, y - 17, 636, 23, 6);
      ctx.fill();
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = entry.colour;
    ctx.beginPath();
    ctx.roundRect(panelX + 58, y - 13, 20, 14, 3);
    ctx.fill();
    ctx.fillStyle = HUD.text;
    ctx.font = entry.isPlayer ? '900 17px system-ui, sans-serif' : '700 17px system-ui, sans-serif';
    ctx.fillText(`${index + 1}.  ${entry.name}${entry.isPlayer ? '  (YOU)' : ''}`, panelX + 92, y);
    ctx.textAlign = 'right';
    ctx.fillText(entry.timeText, panelX + 678, y);
  });

  drawButton(ctx, RESULTS_LAYOUT.againButton, 'RACE AGAIN (R)', true);
  drawButton(ctx, RESULTS_LAYOUT.menuButton, 'MENU (M)', false);
}

function drawPodium(ctx, topThree) {
  const steps = [
    { entry: topThree[1], x: VIEW_WIDTH / 2 - 196, top: 258, height: 84, label: '2' },
    { entry: topThree[0], x: VIEW_WIDTH / 2 - 66, top: 226, height: 116, label: '1' },
    { entry: topThree[2], x: VIEW_WIDTH / 2 + 64, top: 280, height: 62, label: '3' },
  ];
  for (const step of steps) {
    if (!step.entry) continue;
    drawCarPreview(ctx, step.entry, step.x + 66, step.top - 30, 1.55);
    ctx.fillStyle = step.label === '1' ? '#ffb347' : 'rgba(255,246,232,0.82)';
    ctx.beginPath();
    ctx.roundRect(step.x, step.top, 132, step.height, 8);
    ctx.fill();
    ctx.fillStyle = '#241a10';
    ctx.font = '900 36px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(step.label, step.x + 66, step.top + 40);
    ctx.font = '900 16px system-ui, sans-serif';
    ctx.fillText(step.entry.name, step.x + 66, step.top + step.height - 10);
  }
}

export function drawPaused(ctx) {
  dimBackground(ctx, 0.55);
  ctx.textAlign = 'center';
  ctx.fillStyle = HUD.text;
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW_WIDTH / 2, 330);
  ctx.fillStyle = HUD.dim;
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText('P / Esc resume · R restart · M menu', VIEW_WIDTH / 2, 376);
}
