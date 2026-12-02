// Cliffside Grand Prix — cars: arcade physics, the AI drivers, rubber-banding.
// One Car object serves the player and the three rivals; the AI only picks
// the throttle/brake/steer inputs each frame. Velocity is the state; the
// forward component of it is the car's speed, the sideways component is its
// drift, and grip bleeds the sideways part away every frame.

import { CAR, AI, TRACK } from './config.js';
import { nearestSample } from './track.js';

export function makeCar(driver, x, y, heading, sampleIndex) {
  return {
    driver,
    x, y, heading,
    vx: 0, vy: 0,
    speed: 0,           // forward speed along the heading (px/s)
    slip: 0,            // lateral speed: high means the car is drifting
    sampleIndex,
    lap: 0,
    offTrack: false,
    inWaterFor: 0,
    scrapeFlash: 0,     // counts down after a barrier scrape
    finished: false,
    finishTime: 0,
    lapStart: 0,
    lapTimes: [],
    bestLap: 0,
    nextCheckpoint: 0,  // index into CHECKPOINTS the car still has to pass
    wrongWay: false,
    ai: null,           // null for the player; { skill, offset } for rivals
    steerVis: 0,        // smoothed steering for the drawn front wheels
  };
}

export function placeOnGrid(cars, track) {
  // Staggered two-by-two grid just behind the start line.
  const start = track.samples[0];
  const rows = [[-0.5, 0], [0.5, -1], [-0.5, -2], [0.5, -3]];
  cars.forEach((car, i) => {
    const back = rows[i][1] * 70;
    const side = rows[i][0] * 90;
    car.x = start.x + start.tx * back + start.nx * side;
    car.y = start.y + start.ty * back + start.ny * side;
    car.heading = Math.atan2(start.ty, start.tx);
    car.sampleIndex = 0;
    car.vx = 0;
    car.vy = 0;
    car.speed = 0;
  });
}

// ---- player physics -------------------------------------------------------

export function drivePlayer(car, input, dt, onRoad) {
  const maxSpeed = onRoad ? CAR.maxSpeed : CAR.offTrackMax;
  let push = 0;
  if (input.up) push = CAR.accel * (onRoad ? 1 : 0.55);
  if (input.down) push = car.speed > 30 ? -CAR.brake : -CAR.accel * 0.55;
  const steer = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  const speedFactor = Math.min(Math.abs(car.speed) / 260, 1);
  const grip = onRoad ? 1 : 0.45;
  car.heading += steer * CAR.turnRate * speedFactor * grip * dt * Math.sign(car.speed || 1);
  car.steerVis += (steer - car.steerVis) * Math.min(1, dt * 10);
  integrate(car, push, maxSpeed, onRoad, dt);
}

// ---- AI driver ------------------------------------------------------------

export function driveAI(car, track, playerProgress, dt) {
  const ai = car.ai;
  // Two lookaheads: a SHORT one for steering — the road's direction a few
  // car-lengths ahead, so the car follows the bend it is actually in — and a
  // LONG one for braking, so it sees the hairpin coming. A long steering
  // lookahead turns the car for a bend 750 px away and cuts every corner to
  // the inside; a long braking lookahead is exactly what braking wants.
  const steerLook = Math.round(AI.steerLookBase + Math.abs(car.speed) * AI.steerLookSpeed);
  const brakeLook = Math.round(AI.brakeLookBase + Math.abs(car.speed) * AI.brakeLookSpeed);
  const ahead = track.samples[(car.sampleIndex + steerLook) % track.total];
  const brakeAt = track.samples[(car.sampleIndex + brakeLook) % track.total];
  const now = track.samples[car.sampleIndex];
  // Follow the line, not a point: the desired heading is the road's direction
  // at the short lookahead point, bent back toward the centreline in
  // proportion to how far off it the car sits. Each rival tracks its own
  // line, offset sideways from the centreline, so the field fans out.
  const err = (car.x - now.x) * now.nx + (car.y - now.y) * now.ny - ai.offset;
  const want = Math.atan2(ahead.ty, ahead.tx) + Math.atan2(-err, 160);
  let diff = want - car.heading;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 1.6));
  car.steerVis += (steer - car.steerVis) * Math.min(1, dt * 8);

  // Brake early for a bend: how much the road turns between here and the
  // long lookahead point, so the straight stays fast and the hairpin still
  // gets braked for in time.
  const bend = Math.abs(Math.atan2(
    brakeAt.ty * now.tx - brakeAt.tx * now.ty,
    brakeAt.tx * now.tx + brakeAt.ty * now.ty,
  ));
  let target = CAR.maxSpeed * ai.skill;
  if (bend > 0.12) target *= Math.max(0.45, 1 - (bend - 0.12) * 1.1);

  // Rubber-band: rivals behind the player speed up, rivals ahead ease off,
  // so the field stays close for the whole race.
  const myProgress = car.lap * track.total + car.sampleIndex;
  const gap = playerProgress - myProgress;
  const band = Math.max(-1, Math.min(1, gap / AI.rubberBandRange));
  target *= 1 + band * AI.rubberBand;

  let push = 0;
  if (car.speed < target) push = CAR.accel * 0.92;
  else if (car.speed > target + 40) push = -CAR.brake * 0.5;
  car.heading += steer * CAR.turnRate * Math.min(Math.abs(car.speed) / 260, 1) * dt;
  integrate(car, push, CAR.maxSpeed, true, dt);
}

// ---- shared integration ---------------------------------------------------

function integrate(car, push, maxSpeed, onRoad, dt) {
  const fx = Math.cos(car.heading);
  const fy = Math.sin(car.heading);
  let fwd = car.vx * fx + car.vy * fy;
  let latX = car.vx - fwd * fx;
  let latY = car.vy - fwd * fy;
  fwd += push * dt;
  if (!push) fwd -= fwd * 0.35 * dt; // coast
  fwd -= fwd * (onRoad ? 0.1 : 0.5) * dt; // drag, heavier off the road
  if (fwd > maxSpeed) fwd = maxSpeed;
  if (fwd < -CAR.reverseMax) fwd = -CAR.reverseMax;
  // Grip bleeds the sideways velocity away; low grip off-road lets the tail
  // hang out, which is what a drift is.
  const grip = onRoad ? CAR.gripRoad : CAR.gripOff;
  const keep = Math.max(0, 1 - grip * dt);
  car.slip = Math.hypot(latX, latY);
  latX *= keep;
  latY *= keep;
  car.vx = fwd * fx + latX;
  car.vy = fwd * fy + latY;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = fwd;
  if (car.scrapeFlash > 0) car.scrapeFlash -= dt;
}

// After the flag: a finished car keeps cruising the circuit slowly instead
// of freezing on the spot while the rest of the field comes home.
export function cruiseCar(car, track, dt) {
  const look = 16;
  const ahead = track.samples[(car.sampleIndex + look) % track.total];
  const want = Math.atan2(ahead.y - car.y, ahead.x - car.x);
  let diff = want - car.heading;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 2.4));
  car.heading += steer * CAR.turnRate * Math.min(Math.abs(car.speed) / 260, 1) * dt;
  const push = car.speed < 150 ? CAR.accel * 0.5 : 0;
  integrate(car, push, 160, true, dt);
}

// Refresh a car's sample index and off-track flag after it moved.
export function updateTrackState(car, track) {
  const near = nearestSample(track, car.x, car.y, car.sampleIndex);
  car.sampleIndex = near.index;
  car.offTrack = near.dist > TRACK.halfWidth + 6;
  return near.dist;
}
