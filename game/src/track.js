// Cliffside Grand Prix — the circuit: spline, edges, checkpoints, water.
// Builds a closed Catmull-Rom loop from TRACK_POINTS and samples it into a
// dense polyline the cars, the AI and the renderer all share.

import { TRACK_POINTS, TRACK, COVE, SEA } from './config.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Sample the closed loop. Returns points plus per-point tangent, normal,
// cumulative distance and a flag for the bridge section (samples over water).
export function buildTrack() {
  const pts = TRACK_POINTS;
  const n = pts.length;
  const samples = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let s = 0; s < TRACK.samplesPerSegment; s++) {
      samples.push(catmullRom(p0, p1, p2, p3, s / TRACK.samplesPerSegment));
    }
  }
  const total = samples.length;
  const out = [];
  let dist = 0;
  for (let i = 0; i < total; i++) {
    const p = samples[i];
    const next = samples[(i + 1) % total];
    const prev = samples[(i - 1 + total) % total];
    let tx = next[0] - prev[0];
    let ty = next[1] - prev[1];
    const len = Math.hypot(tx, ty) || 1;
    tx /= len;
    ty /= len;
    const nx = -ty;
    const ny = tx;
    if (i > 0) dist += Math.hypot(p[0] - samples[i - 1][0], p[1] - samples[i - 1][1]);
    out.push({
      x: p[0], y: p[1],
      tx, ty, nx, ny,
      dist,
      overWater: inWater(p[0], p[1]),
    });
  }
  const length = dist + Math.hypot(samples[0][0] - samples[total - 1][0], samples[0][1] - samples[total - 1][1]);
  return { samples: out, total, length };
}

// True when a world point is in the sea: the cove ellipse, or east of the
// wobbling coastline. The bridge deck sits over the cove, so the road itself
// is dry there — cars only splash when they leave the asphalt.
export function inWater(x, y) {
  const cx = (x - COVE.x) / COVE.rx;
  const cy = (y - COVE.y) / COVE.ry;
  if (cx * cx + cy * cy < 1) return true;
  const coast = SEA.baseX + SEA.wobble * Math.sin(y * SEA.wobbleFreq);
  return x > coast;
}

export function seaCoastX(y) {
  return SEA.baseX + SEA.wobble * Math.sin(y * SEA.wobbleFreq);
}

// Nearest centreline sample to (x, y), searching a window around a hint so
// it stays cheap and never jumps across the loop. Returns { index, dist }.
export function nearestSample(track, x, y, hint) {
  const { samples, total } = track;
  const window = 48;
  let best = hint;
  let bestD = Infinity;
  for (let k = -window; k <= window; k++) {
    const i = (((hint + k) % total) + total) % total;
    const dx = x - samples[i].x;
    const dy = y - samples[i].y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

// Checkpoint fractions of a lap, in order. A lap only counts after the car
// has passed all three, so cutting a corner can never steal a lap.
export const CHECKPOINTS = [0.25, 0.5, 0.75];

export function checkpointIndex(track, fraction) {
  return Math.floor(fraction * track.total);
}

// Signed progress of a car in samples: laps * total + index, used for ranks.
export function raceProgress(car, track) {
  return car.lap * track.total + car.sampleIndex;
}
