// Cliffside Grand Prix — renderer: camera, cars, skid marks, particles, HUD,
// minimap and the title / countdown / pause / results screens. The HUD lives
// in a top bar, off the road; the world itself is drawn by scenery.js.

import { WORLD, PALETTE, RACE, CAR } from './config.js';
import { drawGround, drawTrack, drawProps } from './scenery.js';

export function makeCamera() {
  return { x: 0, y: 0, scale: 0.9, shake: 0 };
}

// Follow the player smoothly; in overview mode frame the whole circuit.
export function updateCamera(cam, player, mode, vw, vh, dt) {
  if (mode === 'overview') {
    const s = Math.min(vw / WORLD.width, vh / WORLD.height) * 0.96;
    cam.scale += (s - cam.scale) * Math.min(1, dt * 3);
    cam.x += (WORLD.width / 2 - cam.x) * Math.min(1, dt * 3);
    cam.y += (WORLD.height / 2 - cam.y) * Math.min(1, dt * 3);
    return;
  }
  const target = 0.92;
  cam.scale += (target - cam.scale) * Math.min(1, dt * 2);
  cam.x += (player.x - cam.x) * Math.min(1, dt * 5);
  cam.y += (player.y - cam.y) * Math.min(1, dt * 5);
}

export function worldToScreen(cam, vw, vh, x, y) {
  return [
    (x - cam.x) * cam.scale + vw / 2,
    (y - cam.y) * cam.scale + vh / 2,
  ];
}

function applyCamera(ctx, cam, vw, vh) {
  const shx = cam.shake > 0 ? (Math.random() - 0.5) * cam.shake : 0;
  const shy = cam.shake > 0 ? (Math.random() - 0.5) * cam.shake : 0;
  ctx.setTransform(cam.scale, 0, 0, cam.scale, vw / 2 - cam.x * cam.scale + shx, vh / 2 - cam.y * cam.scale + shy);
}

export function drawWorld(ctx, state, vw, vh) {
  const cam = state.camera;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#22406b';
  ctx.fillRect(0, 0, vw, vh);
  // Visible world rect, for culling the ground texture.
  const x0 = cam.x - vw / 2 / cam.scale - 60;
  const y0 = cam.y - vh / 2 / cam.scale - 60;
  const x1 = cam.x + vw / 2 / cam.scale + 60;
  const y1 = cam.y + vh / 2 / cam.scale + 60;
  applyCamera(ctx, cam, vw, vh);
  drawGround(ctx, { x0, y0, x1, y1 });
  drawTrack(ctx, state.track, state.time);
  drawSkids(ctx, state.skids);
  drawProps(ctx, state.track);
  drawParticles(ctx, state.particles);
  const order = [...state.cars].sort((a, b) => a.y - b.y);
  for (const car of order) drawCar(ctx, car);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  drawSpeedLines(ctx, state, vw, vh);
}

function drawSkids(ctx, skids) {
  ctx.lineCap = 'round';
  for (const s of skids) {
    ctx.strokeStyle = `rgba(20,20,24,${0.5 * s.alpha})`;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
  }
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    if (p.kind === 'dust') {
      ctx.fillStyle = `rgba(214, 196, 150, ${0.45 * p.life})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 6 + (1 - p.life) * 14, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = `rgba(255, 210, 60, ${p.life})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.06, p.y - p.vy * 0.06);
      ctx.stroke();
    }
  }
}

// Each driver is told apart by silhouette: sharp, round and wide noses,
// different wings, plus the number roundel on the roof.
function drawCar(ctx, car) {
  const d = car.driver;
  const L = CAR.length;
  const W = CAR.width;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.heading);
  // Soft shadow under the car.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(2, 4, L / 2 + 3, W / 2 + 4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Rear wing.
  ctx.fillStyle = d.dark;
  ctx.fillRect(-L / 2 - 2, -W / 2 - 3, 7, W + 6);
  // Body, shaped by the driver's nose style.
  ctx.fillStyle = d.colour;
  ctx.beginPath();
  if (d.nose === 'sharp') {
    ctx.moveTo(L / 2, 0);
    ctx.lineTo(L / 2 - 12, -W / 2);
    ctx.lineTo(-L / 2 + 4, -W / 2);
    ctx.lineTo(-L / 2 + 4, W / 2);
    ctx.lineTo(L / 2 - 12, W / 2);
  } else if (d.nose === 'round') {
    ctx.moveTo(L / 2 - 6, 0);
    ctx.quadraticCurveTo(L / 2 + 4, -W / 2 - 2, L / 2 - 10, -W / 2);
    ctx.lineTo(-L / 2 + 4, -W / 2);
    ctx.lineTo(-L / 2 + 4, W / 2);
    ctx.lineTo(L / 2 - 10, W / 2);
    ctx.quadraticCurveTo(L / 2 + 4, W / 2 + 2, L / 2 - 6, 0);
  } else {
    ctx.moveTo(L / 2 - 4, -W / 2 + 2);
    ctx.lineTo(L / 2 + 2, -W / 2 + 8);
    ctx.lineTo(L / 2 - 2, 0);
    ctx.lineTo(L / 2 + 2, W / 2 - 8);
    ctx.lineTo(L / 2 - 4, W / 2 - 2);
    ctx.lineTo(-L / 2 + 4, W / 2);
    ctx.lineTo(-L / 2 + 4, -W / 2);
  }
  ctx.closePath();
  ctx.fill();
  // Cockpit and nose stripe.
  ctx.fillStyle = '#14161f';
  ctx.beginPath();
  ctx.ellipse(-2, 0, 10, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = d.dark;
  ctx.fillRect(L / 2 - 16, -3, 12, 6);
  // Number roundel on the roof.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-2, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#11141b';
  ctx.font = 'bold 9px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(d.number), -2, 0.5);
  // Front wheels, turned with the steering.
  ctx.fillStyle = '#141414';
  for (const [wx, wy] of [[L / 2 - 12, -W / 2 - 2], [L / 2 - 12, W / 2 - 4]]) {
    ctx.save();
    ctx.translate(wx, wy);
    ctx.rotate(car.steerVis * 0.4);
    ctx.fillRect(-7, -3, 14, 6);
    ctx.restore();
  }
  // Rear wheels.
  ctx.fillRect(-L / 2 + 2, -W / 2 - 3, 13, 6);
  ctx.fillRect(-L / 2 + 2, W / 2 - 3, 13, 6);
  // Scrape flash: a bright blink after hitting a tyre stack.
  if (car.scrapeFlash > 0) {
    ctx.fillStyle = `rgba(255, 80, 60, ${Math.min(0.6, car.scrapeFlash * 2)})`;
    ctx.beginPath();
    ctx.arc(0, 0, L / 2 + 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSpeedLines(ctx, state, vw, vh) {
  const player = state.cars[0];
  const frac = Math.max(0, Math.min(1, (Math.abs(player.speed) - 460) / 180));
  if (frac <= 0 || state.phase !== 'racing') return;
  ctx.strokeStyle = `rgba(255,255,255,${0.35 * frac})`;
  ctx.lineWidth = 3;
  const dir = Math.atan2(player.vy, player.vx);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const r = Math.min(vw, vh) * (0.42 + (i % 3) * 0.05);
    const cx = vw / 2 + Math.cos(a) * r;
    const cy = vh / 2 + Math.sin(a) * r;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(dir) * 46, cy + Math.sin(dir) * 46);
    ctx.stroke();
  }
}

// ---- HUD ------------------------------------------------------------------

export function formatTime(t) {
  if (!t || !isFinite(t)) return '--:--.-';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

export function positionWord(pos) {
  return ['1st', '2nd', '3rd', '4th'][pos - 1] || `${pos}th`;
}

export function drawHUD(ctx, state, vw) {
  const player = state.cars[0];
  const kmh = Math.round(Math.abs(player.speed) * 0.45);
  ctx.fillStyle = PALETTE.hudBar;
  ctx.fillRect(0, 0, vw, 56);
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.fillRect(0, 56, vw, 3);
  ctx.fillStyle = PALETTE.hudText;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(`LAP ${Math.min(player.lap + 1, RACE.laps)}/${RACE.laps}`, 18, 29);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = '#c8d0e0';
  ctx.fillText(`TIME ${formatTime(state.raceTime)}`, 150, 29);
  ctx.fillText(`BEST ${formatTime(player.bestLap)}`, 300, 29);
  ctx.textAlign = 'center';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillStyle = state.position === 1 ? PALETTE.hudAccent : PALETTE.hudText;
  ctx.fillText(positionWord(state.position), vw / 2, 30);
  ctx.textAlign = 'right';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillStyle = PALETTE.hudText;
  ctx.fillText(`${kmh} km/h`, vw - 190, 29);
  ctx.font = '13px sans-serif';
  ctx.fillStyle = '#c8d0e0';
  ctx.fillText('P pause · M mute', vw - 18, 29);
  drawMinimap(ctx, state, vw);
  if (player.wrongWay) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillStyle = '#ff5040';
    ctx.fillText('⚠ WRONG WAY', vw / 2, 110);
  }
}

function drawMinimap(ctx, state, vw) {
  const w = 168;
  const h = 122;
  const x = vw - w - 14;
  const y = 70;
  ctx.fillStyle = 'rgba(12, 16, 28, 0.82)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  const sx = w / 3600;
  const sy = h / 2600;
  const s = Math.min(sx, sy) * 0.92;
  const ox = x + (w - 3600 * s) / 2;
  const oy = y + (h - 2600 * s) / 2;
  ctx.strokeStyle = '#8a93a8';
  ctx.lineWidth = 5;
  ctx.beginPath();
  state.track.samples.forEach((p, i) => {
    const px = ox + p.x * s;
    const py = oy + p.y * s;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();
  // Start line tick.
  const st = state.track.samples[0];
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(ox + st.x * s - 6, oy + st.y * s);
  ctx.lineTo(ox + st.x * s + 6, oy + st.y * s);
  ctx.stroke();
  for (const car of state.cars) {
    ctx.fillStyle = car.driver.colour;
    ctx.beginPath();
    ctx.arc(ox + car.x * s, oy + car.y * s, car === state.cars[0] ? 5 : 4, 0, Math.PI * 2);
    ctx.fill();
    if (car === state.cars[0]) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}

// ---- screens ---------------------------------------------------------------

function panel(ctx, vw, vh, w, h) {
  const x = (vw - w) / 2;
  const y = (vh - h) / 2;
  ctx.fillStyle = 'rgba(10, 14, 26, 0.88)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudAccent;
  ctx.lineWidth = 3;
  ctx.stroke();
  return { x, y };
}

export function drawTitle(ctx, vw, vh) {
  const { x, y } = panel(ctx, vw, vh, 640, 340);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText('CLIFFSIDE GRAND PRIX', vw / 2, y + 74);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '20px sans-serif';
  ctx.fillText('3 laps around the cliff circuit — sea on one side,', vw / 2, y + 122);
  ctx.fillText('a hairpin, a bridge, and three rivals who never quit.', vw / 2, y + 150);
  ctx.fillStyle = '#c8d0e0';
  ctx.font = '17px sans-serif';
  ctx.fillText('↑ / W accelerate · ↓ / S brake · ← → / A D steer', vw / 2, y + 198);
  ctx.fillText('Brake early for the hairpin — off the road is slow,', vw / 2, y + 226);
  ctx.fillText('the bridge is narrow, and tyre stacks bite.', vw / 2, y + 254);
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Click or press Enter to start', vw / 2, y + 302);
}

export function drawCountdown(ctx, vw, vh, step) {
  // step: 3, 2, 1, 0 (GO)
  const cx = vw / 2;
  const cy = vh / 2 - 60;
  for (let i = 0; i < 3; i++) {
    const lit = step === 0 || i < 3 - step;
    ctx.fillStyle = lit ? '#ff3b30' : '#3a2020';
    if (step === 0) ctx.fillStyle = '#39d353';
    ctx.beginPath();
    ctx.arc(cx - 90 + i * 90, cy, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 84px sans-serif';
  ctx.fillText(step === 0 ? 'GO!' : String(step), cx, cy + 130);
}

export function drawPause(ctx, vw, vh) {
  const { y } = panel(ctx, vw, vh, 420, 170);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 38px sans-serif';
  ctx.fillText('PAUSED', vw / 2, y + 70);
  ctx.font = '18px sans-serif';
  ctx.fillStyle = '#c8d0e0';
  ctx.fillText('Press P or Esc to resume · R to restart', vw / 2, y + 118);
}

export function drawResults(ctx, state, vw, vh) {
  const player = state.cars[0];
  const { x, y } = panel(ctx, vw, vh, 560, 440);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.font = 'bold 40px sans-serif';
  ctx.fillText(state.position === 1 ? 'YOU WIN!' : `YOU FINISHED ${positionWord(state.position)}`, vw / 2, y + 66);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '22px sans-serif';
  ctx.fillText(`Total time  ${formatTime(player.finishTime)}`, vw / 2, y + 122);
  ctx.fillText(`Best lap  ${formatTime(player.bestLap)}`, vw / 2, y + 156);
  ctx.font = '18px sans-serif';
  ctx.fillStyle = '#c8d0e0';
  player.lapTimes.forEach((t, i) => {
    ctx.fillText(`Lap ${i + 1}   ${formatTime(t)}`, vw / 2, y + 196 + i * 28);
  });
  const order = [...state.cars].sort((a, b) => (a.finishTime || 1e9) - (b.finishTime || 1e9));
  ctx.font = 'bold 18px sans-serif';
  ctx.fillStyle = PALETTE.hudText;
  order.forEach((c, i) => {
    ctx.fillText(`${positionWord(i + 1)}  ${c.driver.name}  ${formatTime(c.finishTime)}`, vw / 2, y + 292 + i * 24);
  });
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('Press R or click Restart to race again', vw / 2, y + 412);
  state.restartButton = { x: x + 180, y: y + 392, w: 200, h: 40 };
}
