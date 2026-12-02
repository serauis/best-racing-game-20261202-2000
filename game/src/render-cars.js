// render-cars.js — top-down car drawing with four distinct silhouettes
// (gt, wedge, boxy, fin), long sunset shadows, headlights at dusk, brake
// glow, the player's marker and rival name tags.

function bodyPath(ctx, shape) {
  ctx.beginPath();
  if (shape === 'wedge') {
    // Long pointed nose, wide rear haunches.
    ctx.moveTo(21, 0);
    ctx.quadraticCurveTo(14, -8, 2, -9.5);
    ctx.lineTo(-13, -11);
    ctx.quadraticCurveTo(-19, -11, -19, -6);
    ctx.lineTo(-19, 6);
    ctx.quadraticCurveTo(-19, 11, -13, 11);
    ctx.lineTo(2, 9.5);
    ctx.quadraticCurveTo(14, 8, 21, 0);
  } else if (shape === 'boxy') {
    // Upright rally hatch: square corners, short overhangs.
    ctx.roundRect(-18, -11, 37, 22, 5);
  } else if (shape === 'fin') {
    // Teardrop with a centre fin running to the tail.
    ctx.moveTo(20, 0);
    ctx.quadraticCurveTo(12, -10, -4, -10.5);
    ctx.quadraticCurveTo(-18, -10, -18, -4);
    ctx.lineTo(-18, 4);
    ctx.quadraticCurveTo(-18, 10, -4, 10.5);
    ctx.quadraticCurveTo(12, 10, 20, 0);
  } else {
    // gt: classic rounded grand tourer.
    ctx.moveTo(20, 0);
    ctx.quadraticCurveTo(18, -9, 6, -10.5);
    ctx.lineTo(-12, -10.5);
    ctx.quadraticCurveTo(-19, -10, -19, -4);
    ctx.lineTo(-19, 4);
    ctx.quadraticCurveTo(-19, 10, -12, 10.5);
    ctx.lineTo(6, 10.5);
    ctx.quadraticCurveTo(18, 9, 20, 0);
  }
  ctx.closePath();
}

function drawWheels(ctx, car) {
  ctx.fillStyle = '#14151a';
  const steerAngle = car.steerVisual * 0.42;
  const wheels = [
    { x: 12, y: -11, front: true }, { x: 12, y: 11, front: true },
    { x: -12, y: -11, front: false }, { x: -12, y: 11, front: false },
  ];
  for (const wheel of wheels) {
    ctx.save();
    ctx.translate(wheel.x, wheel.y);
    if (wheel.front) ctx.rotate(steerAngle);
    ctx.beginPath();
    ctx.roundRect(-5, -3, 10, 6, 2.4);
    ctx.fill();
    ctx.fillStyle = '#3c414d';
    ctx.beginPath();
    ctx.arc(0, 0, 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#14151a';
    ctx.restore();
  }
}

export function drawCar(ctx, car, stageIndex, braking) {
  ctx.save();
  ctx.translate(car.x, car.y);

  // Headlight cones once the light dies (final lap).
  if (stageIndex >= 2) {
    ctx.save();
    ctx.rotate(car.angle);
    const cone = ctx.createRadialGradient(18, 0, 4, 18, 0, 92);
    cone.addColorStop(0, 'rgba(255,240,190,0.34)');
    cone.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(16, -7);
    ctx.lineTo(104, -30);
    ctx.lineTo(104, 30);
    ctx.lineTo(16, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Long sunset shadow, thrown east of the car.
  ctx.save();
  ctx.translate(9, 6);
  ctx.rotate(car.angle);
  ctx.fillStyle = 'rgba(18,14,28,0.38)';
  bodyPath(ctx, car.shape);
  ctx.fill();
  ctx.restore();

  ctx.rotate(car.angle);
  drawWheels(ctx, car);

  // Body with a darker lower edge for depth.
  bodyPath(ctx, car.shape);
  ctx.fillStyle = car.color;
  ctx.fill();
  ctx.lineWidth = car.isPlayer ? 2.6 : 1.6;
  ctx.strokeStyle = car.isPlayer ? '#ffffff' : 'rgba(10,10,16,0.65)';
  ctx.stroke();

  // Racing stripe and nose accent.
  ctx.save();
  bodyPath(ctx, car.shape);
  ctx.clip();
  ctx.fillStyle = car.accent;
  ctx.fillRect(-20, -3.2, 42, 6.4);
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  ctx.fillRect(-20, -11, 42, 5);
  ctx.restore();

  // Cockpit glass.
  ctx.fillStyle = car.cockpit;
  ctx.beginPath();
  if (car.shape === 'boxy') ctx.roundRect(-9, -8, 17, 16, 4);
  else ctx.ellipse(-1, 0, 9.5, 7.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(170,220,255,0.55)';
  ctx.beginPath();
  ctx.ellipse(2.5, -2.4, 4.6, 2.6, -0.3, 0, Math.PI * 2);
  ctx.fill();

  // Rear wing (fin cars get a centre fin instead).
  ctx.fillStyle = car.accent;
  if (car.shape === 'fin') {
    ctx.beginPath();
    ctx.moveTo(-4, 0);
    ctx.lineTo(-19, -1.8);
    ctx.lineTo(-19, 1.8);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillRect(-20.5, -12.5, 4.6, 25);
    ctx.fillStyle = 'rgba(10,10,16,0.5)';
    ctx.fillRect(-17.5, -8, 3, 3);
    ctx.fillRect(-17.5, 5, 3, 3);
  }

  // Headlights and brake glow.
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(18.4, -6.4, 2.3, 0, Math.PI * 2);
  ctx.arc(18.4, 6.4, 2.3, 0, Math.PI * 2);
  ctx.fill();
  if (braking) {
    ctx.fillStyle = 'rgba(255,45,45,0.95)';
    ctx.shadowColor = '#ff2d2d';
    ctx.shadowBlur = 9;
    ctx.fillRect(-20.6, -8.6, 2.6, 4.6);
    ctx.fillRect(-20.6, 4, 2.6, 4.6);
    ctx.shadowBlur = 0;
  }
  ctx.restore();

  if (car.isPlayer) drawPlayerMarker(ctx, car);
  else drawNameTag(ctx, car);
}

function drawPlayerMarker(ctx, car) {
  // Bouncing chevron so the player is unmissable in any screenshot.
  const bob = Math.sin(performance.now() / 190) * 2.4;
  ctx.save();
  ctx.translate(car.x, car.y - 30 + bob);
  ctx.fillStyle = '#ffd23e';
  ctx.strokeStyle = 'rgba(16,12,30,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 9);
  ctx.lineTo(-9, -5);
  ctx.lineTo(0, -1);
  ctx.lineTo(9, -5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawNameTag(ctx, car) {
  ctx.save();
  ctx.font = '800 10.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 3.4;
  ctx.strokeStyle = 'rgba(16,12,30,0.78)';
  ctx.strokeText(car.name, car.x, car.y - 19);
  ctx.fillStyle = '#fff6e8';
  ctx.fillText(car.name, car.x, car.y - 19);
  ctx.restore();
}

// A parked showroom version of a car definition, for the menu cards.
export function drawCarPreview(ctx, definition, x, y, scale, angle = -0.32) {
  const preview = {
    ...definition, x, y, angle, isPlayer: false, steerVisual: 0, name: '',
  };
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.translate(-x, -y);
  drawCar(ctx, preview, 0, false);
  ctx.restore();
}
