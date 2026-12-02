// Cliffside Grand Prix — scenery: the ground, sea, cliffs, track surface and
// trackside props. Prop spots are hand-picked; the tyre stacks sit on the
// outside of corners, found from the centreline itself so they hug the road.

import { WORLD, TRACK, PALETTE, COVE, SEA } from './config.js';
import { seaCoastX } from './track.js';

// Tyre stacks: { frac } places a stack just outside the road at that lap
// fraction, on the outside of the bend there.
export const TYRE_STACKS = [
  { frac: 0.28, side: 1 },
  { frac: 0.40, side: 1 },
  { frac: 0.56, side: 1 },
  { frac: 0.66, side: 1 },
  { frac: 0.86, side: 1 },
  { frac: 0.14, side: 1 },
];

// Trees planted on the infield, clear of the asphalt.
export const TREES = [
  [1500, 1100], [1900, 800], [2300, 1200], [2600, 1400], [1500, 1700],
  [2000, 1500], [1200, 900], [2700, 900], [1050, 1750], [2900, 1700],
  [1750, 950], [2350, 1750], [1350, 1350], [2150, 1050], [2450, 900],
];

// Grandstands along the main straight, south of the road.
export const STANDS = [
  { x: 750, y: 2290, w: 400, h: 90 },
  { x: 1350, y: 2290, w: 400, h: 90 },
  { x: 1950, y: 2290, w: 400, h: 90 },
];

function pseudoRandom(seed) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function tyreStackPosition(track, frac, side) {
  const i = Math.floor(frac * track.total) % track.total;
  const s = track.samples[i];
  const d = TRACK.halfWidth + 34;
  return { x: s.x + s.nx * d * side, y: s.y + s.ny * d * side };
}

export function drawGround(ctx, view) {
  const { x0, y0, x1, y1 } = view;
  // Grass base with two-tone mowing stripes.
  ctx.fillStyle = PALETTE.grassA;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  ctx.fillStyle = PALETTE.grassB;
  const stripe = 260;
  for (let sx = Math.floor(x0 / stripe) * stripe; sx < x1; sx += stripe * 2) {
    ctx.fillRect(sx, y0, stripe, y1 - y0);
  }
  // Speckled texture so the grass is not a flat wash.
  ctx.fillStyle = 'rgba(0,0,0,0.05)';
  for (let i = 0; i < 260; i++) {
    const px = pseudoRandom(i) * WORLD.width;
    const py = pseudoRandom(i + 500) * WORLD.height;
    if (px < x0 - 20 || px > x1 + 20 || py < y0 - 20 || py > y1 + 20) continue;
    ctx.fillRect(px, py, 26, 14);
  }
  // Sandy run-off patches on the infield.
  ctx.fillStyle = PALETTE.sand;
  for (const [sx, sy, sr] of [[1500, 1300, 150], [2400, 1000, 120], [1100, 1600, 100]]) {
    ctx.beginPath();
    ctx.ellipse(sx, sy, sr, sr * 0.6, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  drawSea(ctx, view);
}

function drawSea(ctx, view) {
  const { x0, y0, x1, y1 } = view;
  // The open sea east of the coastline, with a darker deep band.
  ctx.fillStyle = PALETTE.sea;
  ctx.beginPath();
  ctx.moveTo(x1, y0);
  for (let y = y0; y <= y1; y += 40) ctx.lineTo(seaCoastX(y), y);
  ctx.lineTo(x1, y1);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.seaDeep;
  ctx.beginPath();
  ctx.moveTo(x1, y0);
  for (let y = y0; y <= y1; y += 40) ctx.lineTo(seaCoastX(y) + 130, y);
  ctx.lineTo(x1, y1);
  ctx.closePath();
  ctx.fill();
  // The cove inlet on the west, where the bridge crosses.
  ctx.fillStyle = PALETTE.sea;
  ctx.beginPath();
  ctx.ellipse(COVE.x, COVE.y, COVE.rx, COVE.ry, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.seaDeep;
  ctx.beginPath();
  ctx.ellipse(COVE.x, COVE.y, COVE.rx * 0.55, COVE.ry * 0.55, 0.3, 0, Math.PI * 2);
  ctx.fill();
  // White wave lines along both shores.
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let y = y0; y <= y1; y += 40) {
    const cx = seaCoastX(y) + 8;
    if (y === y0) ctx.moveTo(cx, y);
    else ctx.lineTo(cx, y);
  }
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(COVE.x, COVE.y, COVE.rx + 6, COVE.ry + 6, 0.3, 0, Math.PI * 2);
  ctx.stroke();
  // Rocky cliff band between the grass and the sea.
  ctx.fillStyle = PALETTE.cliff;
  ctx.beginPath();
  ctx.moveTo(x1, y0);
  for (let y = y0; y <= y1; y += 40) ctx.lineTo(seaCoastX(y), y);
  for (let y = y1; y >= y0; y -= 40) ctx.lineTo(seaCoastX(y) - 34, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.cliffDark;
  for (let i = 0; i < 40; i++) {
    const py = pseudoRandom(i + 900) * WORLD.height;
    const px = seaCoastX(py) - 18 - pseudoRandom(i + 300) * 16;
    ctx.fillRect(px, py, 10, 6);
  }
}

export function drawTrack(ctx, track, time) {
  const { samples, total } = track;
  const hw = TRACK.halfWidth;
  // Bridge deck first, under the road, where the track crosses the cove.
  ctx.fillStyle = PALETTE.bridgeWood;
  for (let i = 0; i < total; i++) {
    if (!samples[i].overWater) continue;
    const s = samples[i];
    ctx.fillRect(s.x - hw - 14, s.y - hw - 14, (hw + 14) * 2, (hw + 14) * 2);
  }
  // Asphalt ribbon: build it from the two edge polylines.
  ctx.beginPath();
  for (let i = 0; i <= total; i++) {
    const s = samples[i % total];
    const x = s.x + s.nx * hw;
    const y = s.y + s.ny * hw;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  for (let i = total; i >= 0; i--) {
    const s = samples[i % total];
    ctx.lineTo(s.x - s.nx * hw, s.y - s.ny * hw);
  }
  ctx.closePath();
  ctx.fillStyle = PALETTE.asphalt;
  ctx.fill();
  // White edge lines.
  ctx.strokeStyle = PALETTE.asphaltEdge;
  ctx.lineWidth = 5;
  for (const side of [1, -1]) {
    ctx.beginPath();
    for (let i = 0; i <= total; i++) {
      const s = samples[i % total];
      const x = s.x + s.nx * hw * side * 0.97;
      const y = s.y + s.ny * hw * side * 0.97;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Red/white kerbs on the outside of bends, and the dashed centre line.
  for (let i = 0; i < total; i += TRACK.kerbEvery) {
    const s = samples[i];
    const ahead = samples[(i + 3) % total];
    const bend = Math.abs(Math.atan2(
      ahead.ty * s.tx - ahead.tx * s.ty,
      ahead.tx * s.tx + ahead.ty * s.ty,
    ));
    if (bend < 0.012) continue;
    const side = bend > 0 ? 1 : -1;
    ctx.fillStyle = (Math.floor(i / TRACK.kerbEvery) % 2 === 0) ? PALETTE.kerbRed : PALETTE.kerbWhite;
    const cx = s.x + s.nx * hw * side;
    const cy = s.y + s.ny * hw * side;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.atan2(s.ty, s.tx));
    ctx.fillRect(-14, -9, 28, 18);
    ctx.restore();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 4;
  ctx.setLineDash([34, 40]);
  ctx.beginPath();
  for (let i = 0; i <= total; i++) {
    const s = samples[i % total];
    if (i === 0) ctx.moveTo(s.x, s.y);
    else ctx.lineTo(s.x, s.y);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  // Bridge rails where the road crosses the water.
  ctx.strokeStyle = PALETTE.bridgeRail;
  ctx.lineWidth = 8;
  for (const side of [1, -1]) {
    ctx.beginPath();
    let pen = false;
    for (let i = 0; i <= total; i++) {
      const s = samples[i % total];
      if (!s.overWater) { pen = false; continue; }
      const x = s.x + s.nx * (hw + 8) * side;
      const y = s.y + s.ny * (hw + 8) * side;
      if (!pen) { ctx.moveTo(x, y); pen = true; }
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  drawStartLine(ctx, track);
  drawGantry(ctx, track, time);
}

function drawStartLine(ctx, track) {
  const s = track.samples[0];
  const hw = TRACK.halfWidth;
  const cols = 8;
  const rows = 2;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const across = -hw + (c + 0.5) * (2 * hw / cols);
      const along = (r - 1) * 14;
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#ffffff';
      ctx.save();
      ctx.translate(s.x + s.tx * along + s.nx * across, s.y + s.ty * along + s.ny * across);
      ctx.rotate(Math.atan2(s.ty, s.tx));
      ctx.fillRect(-14, -(hw / cols), 28, (2 * hw / cols));
      ctx.restore();
    }
  }
}

function drawGantry(ctx, track, time) {
  const s = track.samples[0];
  const hw = TRACK.halfWidth;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(Math.atan2(s.ty, s.tx));
  ctx.fillStyle = '#22242c';
  ctx.fillRect(-8, -hw - 26, 16, 26);
  ctx.fillRect(-8, hw, 16, 26);
  ctx.fillStyle = '#ffcf3d';
  ctx.fillRect(-10, -hw - 34, 20, 12);
  ctx.fillStyle = '#11141b';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.save();
  ctx.translate(0, -hw - 28);
  ctx.fillStyle = '#11141b';
  ctx.fillRect(-150, -13, 300, 26);
  ctx.fillStyle = '#ffcf3d';
  ctx.fillText('C L I F F S I D E', 0, 1);
  ctx.restore();
  ctx.restore();
}

export function drawProps(ctx, track) {
  // Tyre stacks: three black rings with a white top.
  for (const stack of TYRE_STACKS) {
    const p = tyreStackPosition(track, stack.frac, stack.side);
    for (let r = 0; r < 3; r++) {
      ctx.fillStyle = r === 2 ? '#2c2c30' : PALETTE.tyre;
      ctx.beginPath();
      ctx.arc(p.x, p.y - r * 7, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#3a3a40';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.fillStyle = '#e8e8e8';
    ctx.beginPath();
    ctx.arc(p.x, p.y - 14, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  // Trees: dark canopy ring with a lighter top and a trunk.
  for (const [tx, ty] of TREES) {
    ctx.fillStyle = '#6b4a26';
    ctx.fillRect(tx - 3, ty + 8, 6, 14);
    ctx.fillStyle = PALETTE.treeDark;
    ctx.beginPath();
    ctx.arc(tx, ty, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.tree;
    ctx.beginPath();
    ctx.arc(tx - 6, ty - 6, 19, 0, Math.PI * 2);
    ctx.fill();
  }
  // Grandstands: striped roof, crowd dots, base wall.
  for (const st of STANDS) {
    ctx.fillStyle = '#3a3f4a';
    ctx.fillRect(st.x, st.y, st.w, st.h);
    ctx.fillStyle = PALETTE.standRoof;
    ctx.beginPath();
    ctx.moveTo(st.x - 10, st.y);
    ctx.lineTo(st.x + st.w + 10, st.y);
    ctx.lineTo(st.x + st.w - 20, st.y - 34);
    ctx.lineTo(st.x + 20, st.y - 34);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 60; i++) {
      const px = st.x + 14 + pseudoRandom(i + st.x) * (st.w - 28);
      const py = st.y + 14 + pseudoRandom(i + st.y) * (st.h - 28);
      ctx.fillStyle = ['#ff5b5b', '#ffd23d', '#4da6ff', '#ffffff', '#7be36b'][i % 5];
      ctx.fillRect(px, py, 7, 7);
    }
    ctx.fillStyle = '#e8e8e8';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GRANDSTAND', st.x + st.w / 2, st.y + st.h + 26);
  }
}
