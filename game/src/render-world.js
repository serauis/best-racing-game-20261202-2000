// render-world.js — the static sunset coast, pre-rendered once per light
// stage (golden hour, floodlights, dusk): sea and sand, grass, the comet
// circuit with kerbs and runoff, chequered start line and gantry, grandstand,
// palms, floodlights, billboards and tyre stacks. Cars and HUD draw over it.

import {
  BARRIER_DISTANCE, LIGHT_STAGES, TRACK_HALF_WIDTH,
  VIEW_HEIGHT, VIEW_WIDTH, seededRandom,
} from './config.js';
import { nearestOnTrack, pointAt } from './track.js';

function traceCentreline(ctx, track, lateralOffset = 0) {
  const { samples } = track;
  ctx.beginPath();
  for (let i = 0; i <= samples.length; i++) {
    const sample = samples[i % samples.length];
    const x = sample.x + sample.nx * lateralOffset;
    const y = sample.y + sample.ny * lateralOffset;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function strokeBand(ctx, track, width, colour) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  traceCentreline(ctx, track);
  ctx.stroke();
}

function drawGround(ctx, stage, random) {
  const gradient = ctx.createLinearGradient(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  gradient.addColorStop(0, stage.grass);
  gradient.addColorStop(1, stage.grassDark);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  // Mown stripes.
  ctx.save();
  ctx.globalAlpha = 0.07;
  ctx.fillStyle = '#ffffff';
  for (let x = -VIEW_HEIGHT; x < VIEW_WIDTH; x += 92) {
    ctx.beginPath();
    ctx.moveTo(x, VIEW_HEIGHT);
    ctx.lineTo(x + 46, VIEW_HEIGHT);
    ctx.lineTo(x + 46 + VIEW_HEIGHT * 0.35, 0);
    ctx.lineTo(x + VIEW_HEIGHT * 0.35, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // The sea along the south and east edges, with a sand beach.
  ctx.fillStyle = stage.sand;
  ctx.beginPath();
  ctx.moveTo(0, 692);
  ctx.quadraticCurveTo(420, 664, 820, 684);
  ctx.quadraticCurveTo(1120, 698, 1218, 640);
  ctx.quadraticCurveTo(1262, 520, 1280, 430);
  ctx.lineTo(1280, 720);
  ctx.lineTo(0, 720);
  ctx.closePath();
  ctx.fill();
  const seaGradient = ctx.createLinearGradient(0, 620, 1280, 720);
  seaGradient.addColorStop(0, stage.seaLight);
  seaGradient.addColorStop(1, stage.sea);
  ctx.fillStyle = seaGradient;
  ctx.beginPath();
  ctx.moveTo(0, 706);
  ctx.quadraticCurveTo(460, 680, 860, 700);
  ctx.quadraticCurveTo(1140, 712, 1236, 652);
  ctx.quadraticCurveTo(1272, 540, 1280, 452);
  ctx.lineTo(1280, 720);
  ctx.lineTo(0, 720);
  ctx.closePath();
  ctx.fill();
  // Foam flecks on the water.
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 46; i++) {
    const x = random() * VIEW_WIDTH;
    const y = 688 + random() * 28;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 14 + random() * 22, y);
    ctx.stroke();
  }

  // Infield pond with a tiny island.
  ctx.fillStyle = stage.sea;
  ctx.beginPath();
  ctx.ellipse(548, 356, 118, 62, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = stage.seaLight;
  ctx.beginPath();
  ctx.ellipse(528, 342, 84, 40, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = stage.sand;
  ctx.beginPath();
  ctx.ellipse(566, 362, 34, 17, -0.25, 0, Math.PI * 2);
  ctx.fill();
}

function drawCircuit(ctx, track, stage, random) {
  // Runoff apron, kerbs, asphalt.
  strokeBand(ctx, track, BARRIER_DISTANCE * 2, '#cbb27f');
  strokeBand(ctx, track, (TRACK_HALF_WIDTH + 8) * 2, '#f4f1ea');
  ctx.save();
  ctx.setLineDash([27, 27]);
  strokeBand(ctx, track, (TRACK_HALF_WIDTH + 8) * 2, '#d63a2f');
  ctx.restore();
  strokeBand(ctx, track, TRACK_HALF_WIDTH * 2, stage.asphalt);

  // Asphalt speckle and patched seams.
  for (let i = 0; i < 900; i++) {
    const frame = pointAt(track, random() * track.totalLength,
      (random() - 0.5) * TRACK_HALF_WIDTH * 1.8);
    ctx.fillStyle = random() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.14)';
    ctx.fillRect(frame.x, frame.y, 2.4, 2.4);
  }

  // Edge lines and centre dashes.
  for (const side of [-1, 1]) {
    ctx.strokeStyle = 'rgba(255,246,232,0.85)';
    ctx.lineWidth = 2.6;
    traceCentreline(ctx, track, side * (TRACK_HALF_WIDTH - 2.5));
    ctx.stroke();
  }
  ctx.save();
  ctx.setLineDash([17, 23]);
  ctx.strokeStyle = 'rgba(255,246,232,0.42)';
  ctx.lineWidth = 3;
  traceCentreline(ctx, track);
  ctx.stroke();
  ctx.restore();

  // Painted direction chevrons.
  ctx.fillStyle = 'rgba(255,210,62,0.75)';
  for (const fraction of [0.09, 0.31, 0.55, 0.72, 0.9]) {
    const frame = pointAt(track, fraction * track.totalLength);
    ctx.save();
    ctx.translate(frame.x, frame.y);
    ctx.rotate(frame.angle);
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.lineTo(-8, -13);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-8, 13);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  drawStartLine(ctx, track);
  drawBrakingBoards(ctx, track);
}

function drawStartLine(ctx, track) {
  const frame = pointAt(track, 0);
  ctx.save();
  ctx.translate(frame.x, frame.y);
  ctx.rotate(frame.angle);
  // Chequered band across the full asphalt width.
  const rows = 2;
  const cols = 8;
  const cellAlong = 9;
  const cellAcross = (TRACK_HALF_WIDTH * 2) / cols;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#f8f8f8' : '#15161c';
      ctx.fillRect(-cellAlong + r * cellAlong, -TRACK_HALF_WIDTH + c * cellAcross,
        cellAlong, cellAcross);
    }
  }
  ctx.restore();

  // Gantry posts and banner just past the line, so the chequers stay visible.
  const gantry = pointAt(track, 38);
  ctx.save();
  ctx.translate(gantry.x, gantry.y);
  ctx.rotate(gantry.angle);
  ctx.fillStyle = '#232733';
  ctx.fillRect(-4, -BARRIER_DISTANCE - 14, 8, 16);
  ctx.fillRect(-4, BARRIER_DISTANCE - 2, 8, 16);
  ctx.fillStyle = '#ff7a1a';
  ctx.fillRect(-7, -BARRIER_DISTANCE - 4, 14, BARRIER_DISTANCE * 2 + 8);
  ctx.fillStyle = '#fff6e8';
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.save();
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('SENJA GP', 0, 0);
  ctx.restore();
  ctx.restore();

  // Label beside the line so the finish reads at thumbnail size.
  ctx.save();
  ctx.font = '900 21px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(16,12,30,0.85)';
  const labelX = frame.x + 86;
  const labelY = frame.y + BARRIER_DISTANCE + 24;
  ctx.strokeText('START / FINISH', labelX, labelY);
  ctx.fillStyle = '#ffd23e';
  ctx.fillText('START / FINISH', labelX, labelY);
  ctx.restore();
}

function drawBrakingBoards(ctx, track) {
  // Distance boards before the comet-curl hairpin: brake early, gain time.
  const boards = [
    { fraction: 0.345, text: '100' },
    { fraction: 0.385, text: '50' },
  ];
  for (const board of boards) {
    const frame = pointAt(track, board.fraction * track.totalLength, -(BARRIER_DISTANCE + 17));
    ctx.save();
    ctx.translate(frame.x, frame.y);
    ctx.fillStyle = '#232733';
    ctx.fillRect(-2, 6, 4, 12);
    ctx.fillStyle = '#fff6e8';
    ctx.strokeStyle = '#d63a2f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-21, -15, 42, 26, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#15161c';
    ctx.font = '900 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(board.text, 0, -1);
    ctx.restore();
  }
}

function drawScenery(ctx, track, stage, stageIndex, random) {
  // Grandstand inside the bottom straight, crowd included.
  ctx.save();
  ctx.translate(452, 468);
  ctx.rotate(0.03);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(-104, -24, 216, 62);
  for (let tier = 0; tier < 4; tier++) {
    ctx.fillStyle = ['#8a4b2a', '#a05a33', '#b56a3d', '#c97a47'][tier];
    ctx.fillRect(-108, -30 + tier * 15, 216, 15);
  }
  const crowdColours = ['#ffd23e', '#ff4fa3', '#37c8ff', '#ffffff', '#ff7a1a', '#7CFC9a'];
  for (let i = 0; i < 260; i++) {
    ctx.fillStyle = crowdColours[Math.floor(random() * crowdColours.length)];
    ctx.beginPath();
    ctx.arc(-102 + random() * 204, -26 + random() * 52, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#d63a2f';
  ctx.fillRect(-114, -42, 228, 11);
  ctx.fillStyle = '#fff6e8';
  ctx.font = '900 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SENJA GRANDSTAND', 0, -33);
  ctx.restore();

  // Billboards in the infield.
  const billboards = [
    { x: 742, y: 438, angle: -0.18, text: 'LAST LIGHT GP', colour: '#ff7a1a' },
    { x: 330, y: 300, angle: 0.32, text: 'RACE THE SUNSET', colour: '#12b5a5' },
  ];
  for (const board of billboards) {
    ctx.save();
    ctx.translate(board.x, board.y);
    ctx.rotate(board.angle);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(-72, -14, 150, 40);
    ctx.fillStyle = board.colour;
    ctx.beginPath();
    ctx.roundRect(-76, -20, 152, 40, 6);
    ctx.fill();
    ctx.fillStyle = '#fff6e8';
    ctx.font = '900 19px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(board.text, 0, 1);
    ctx.restore();
  }

  // Palms and round trees wherever they clear the barrier, with long
  // sunset shadows thrown to the east.
  let placed = 0;
  let attempts = 0;
  while (placed < 64 && attempts < 700) {
    attempts += 1;
    const x = 24 + random() * (VIEW_WIDTH - 48);
    const y = 24 + random() * (VIEW_HEIGHT - 70);
    if (nearestOnTrack(track, x, y).distance < BARRIER_DISTANCE + 26) continue;
    if (Math.hypot(x - 548, y - 356) < 128) continue;
    if (Math.abs(x - 452) < 128 && Math.abs(y - 468) < 52) continue;
    if (Math.hypot(x - 330, y - 300) < 96) continue;
    if (Math.hypot(x - 742, y - 438) < 96) continue;
    const palm = random() > 0.45;
    ctx.fillStyle = 'rgba(20,30,20,0.28)';
    ctx.beginPath();
    ctx.ellipse(x + 17, y + 7, palm ? 20 : 16, 7, 0.3, 0, Math.PI * 2);
    ctx.fill();
    if (palm) {
      ctx.strokeStyle = '#2e7d46';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      for (let frond = 0; frond < 7; frond++) {
        const angle = (frond / 7) * Math.PI * 2 + random() * 0.4;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(
          x + Math.cos(angle) * 13, y + Math.sin(angle) * 13 - 3,
          x + Math.cos(angle) * 21, y + Math.sin(angle) * 21 + 4);
        ctx.stroke();
      }
      ctx.fillStyle = '#6b4a2a';
      ctx.beginPath();
      ctx.arc(x, y, 3.4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#27633c';
      ctx.beginPath();
      ctx.arc(x, y, 14 + random() * 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#35854f';
      ctx.beginPath();
      ctx.arc(x - 4, y - 4, 10 + random() * 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#43a35f';
      ctx.beginPath();
      ctx.arc(x - 7, y - 8, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    placed += 1;
  }

  // Tyre stacks guarding the outside of the curl hairpin and the tail tip.
  for (const fraction of [0.44, 0.465, 0.49, 0.515, 0.335]) {
    for (let stack = 0; stack < 3; stack++) {
      const frame = pointAt(track, (fraction + stack * 0.006) * track.totalLength,
        BARRIER_DISTANCE + 9);
      ctx.fillStyle = stack % 2 === 0 ? '#1d1f26' : '#e8e4da';
      ctx.beginPath();
      ctx.arc(frame.x, frame.y, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3a3f4a';
      ctx.beginPath();
      ctx.arc(frame.x, frame.y, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawFloodlights(ctx, track, stageIndex);
}

function drawFloodlights(ctx, track, stageIndex) {
  const fractions = [0.04, 0.22, 0.4, 0.58, 0.76, 0.93];
  for (const fraction of fractions) {
    const side = fraction % 0.36 < 0.18 ? 1 : -1;
    const frame = pointAt(track, fraction * track.totalLength,
      side * (BARRIER_DISTANCE + 22));
    if (stageIndex >= 1) {
      const glow = ctx.createRadialGradient(frame.x, frame.y, 4, frame.x, frame.y, 118);
      glow.addColorStop(0, `rgba(255,236,180,${stageIndex === 2 ? 0.34 : 0.22})`);
      glow.addColorStop(1, 'rgba(255,236,180,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(frame.x, frame.y, 118, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#232733';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(frame.x, frame.y + 13);
    ctx.lineTo(frame.x, frame.y - 9);
    ctx.stroke();
    ctx.fillStyle = stageIndex >= 1 ? '#ffe9a8' : '#9aa3b2';
    for (let lamp = -1; lamp <= 1; lamp++) {
      ctx.beginPath();
      ctx.arc(frame.x + lamp * 8, frame.y - 13, 4.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function prerenderWorld(track, stageIndex) {
  const stage = LIGHT_STAGES[stageIndex];
  const canvas = document.createElement('canvas');
  canvas.width = VIEW_WIDTH;
  canvas.height = VIEW_HEIGHT;
  const ctx = canvas.getContext('2d');
  const random = seededRandom(987654 + stageIndex * 131);
  drawGround(ctx, stage, random);
  drawCircuit(ctx, track, stage, random);
  drawScenery(ctx, track, stage, stageIndex, random);

  // Low sun glow in the north-east and the stage's colour wash.
  const sun = ctx.createRadialGradient(1210, 46, 8, 1210, 46, 330);
  sun.addColorStop(0, 'rgba(255,190,90,0.55)');
  sun.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.fillStyle = stage.overlay;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  return canvas;
}
