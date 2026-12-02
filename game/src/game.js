// Cliffside Grand Prix — game: states, input, race rules, collisions, the
// loop. Phases: title -> countdown -> racing -> finished, with pause on top.
// URL ?shot=cover|race|finish|start stages a scene for screenshots.

import { DRIVERS, RACE, CAR, TRACK, AI } from './config.js';
import { buildTrack, CHECKPOINTS, checkpointIndex, inWater, raceProgress } from './track.js';
import { makeCar, placeOnGrid, drivePlayer, driveAI, cruiseCar, updateTrackState } from './car.js';
import { makeAudio, ensureAudio, updateAudio, playCountdownBeep, playClick, playScrape, playFanfare } from './audio.js';
import { makeCamera, updateCamera, drawWorld, drawHUD, drawTitle, drawCountdown, drawPause, drawResults, positionWord } from './render.js';
import { TYRE_STACKS, tyreStackPosition } from './scenery.js';

export function makeState(canvas) {
  const track = buildTrack();
  const cars = DRIVERS.map((d, i) => {
    const car = makeCar(d, 0, 0, 0, 0);
    if (i > 0) car.ai = { skill: AI.skill[i - 1], offset: [-46, 0, 46][i - 1] };
    return car;
  });
  placeOnGrid(cars, track);
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  const state = {
    canvas, ctx: canvas.getContext('2d'),
    track, cars,
    phase: 'title', // title | countdown | racing | finished
    paused: false,
    camera: makeCamera(),
    cameraMode: 'overview',
    input: { up: false, down: false, left: false, right: false },
    audio: makeAudio(),
    time: 0,
    raceTime: 0,
    countdown: 0,
    countdownStep: 3,
    position: 4,
    skids: [],
    particles: [],
    stacks: TYRE_STACKS.map((s) => tyreStackPosition(track, s.frac, s.side)),
    lastLapMark: 0,
    restartButton: null,
    shot,
    staged: false, // a ?shot= scene is a frozen moment: no physics, just the render
    shakeT: 0,
  };
  state.camera.x = cars[0].x;
  state.camera.y = cars[0].y;
  if (shot) stageShot(state, shot);
  return state;
}

// Stage a scene for a screenshot: real game state, just placed mid-moment.
function stageShot(state, shot) {
  const track = state.track;
  if (shot === 'start') {
    state.cameraMode = 'overview';
    return;
  }
  if (shot === 'cover') {
    // Spread the field along the lap, mid-race, on an overview of the track.
    // The player sits 2nd, chasing the leader down the top straight.
    state.phase = 'racing';
    state.staged = true;
    state.raceTime = 74.6;
    state.cameraMode = 'overview';
    const fracs = [0.54, 0.62, 0.33, 0.12];
    const speeds = [560, 580, 520, 500];
    state.cars.forEach((car, i) => {
      const idx = Math.floor(track.total * fracs[i]) % track.total;
      const s = track.samples[idx];
      car.sampleIndex = idx;
      car.lap = 1;
      car.x = s.x + s.nx * [-40, 30, -10, 50][i];
      car.y = s.y + s.ny * [-40, 30, -10, 50][i];
      car.heading = Math.atan2(s.ty, s.tx);
      car.speed = speeds[i];
      car.vx = Math.cos(car.heading) * car.speed;
      car.vy = Math.sin(car.heading) * car.speed;
      car.lapStart = 0;
    });
    seedSkids(state);
    state.position = 2;
    return;
  }
  if (shot === 'race') {
    // Lap 2, chasing the leader through the sweeper, at speed.
    state.phase = 'racing';
    state.staged = true;
    state.raceTime = 96.2;
    state.cameraMode = 'follow';
    const fracs = [0.30, 0.315, 0.29, 0.28];
    const speeds = [560, 580, 540, 520];
    state.cars.forEach((car, i) => {
      const idx = Math.floor(track.total * fracs[i]) % track.total;
      const s = track.samples[idx];
      car.sampleIndex = idx;
      car.lap = 1;
      car.x = s.x + s.nx * [-30, 40, 0, -50][i];
      car.y = s.y + s.ny * [-30, 40, 0, -50][i];
      car.heading = Math.atan2(s.ty, s.tx);
      car.speed = speeds[i];
      car.vx = Math.cos(car.heading) * car.speed;
      car.vy = Math.sin(car.heading) * car.speed;
    });
    seedSkids(state);
    state.position = 2;
    return;
  }
  if (shot === 'finish') {
    state.phase = 'finished';
    state.staged = true;
    state.cameraMode = 'overview';
    state.raceTime = 120.3;
    const player = state.cars[0];
    player.lapTimes = [41.8, 39.6, 38.9];
    player.bestLap = 38.9;
    player.finishTime = 120.3;
    player.lap = 3;
    state.cars.forEach((car, i) => {
      car.finishTime = [120.3, 121.7, 124.2, 127.9][i];
      const idx = Math.floor(track.total * (0.02 + i * 0.015)) % track.total;
      const s = track.samples[idx];
      car.sampleIndex = idx;
      car.x = s.x + s.nx * [-30, 30, -50, 10][i];
      car.y = s.y + s.ny * [-30, 30, -50, 10][i];
      car.heading = Math.atan2(s.ty, s.tx);
      car.speed = 0;
      car.vx = 0;
      car.vy = 0;
    });
    state.position = 1;
  }
}

// A few drift arcs baked into a staged scene so it reads as mid-race.
function seedSkids(state) {
  const track = state.track;
  for (let k = 0; k < 3; k++) {
    const base = Math.floor(track.total * (0.55 + k * 0.03));
    let px = 0;
    let py = 0;
    for (let i = 0; i < 14; i++) {
      const s = track.samples[(base + i) % track.total];
      const x = s.x + s.nx * (TRACK.halfWidth - 30);
      const y = s.y + s.ny * (TRACK.halfWidth - 30);
      if (i > 0) state.skids.push({ x1: px, y1: py, x2: x, y2: y, alpha: 0.8 });
      px = x;
      py = y;
    }
  }
}

export function startCountdown(state) {
  state.phase = 'countdown';
  state.cameraMode = 'follow';
  state.countdown = 0;
  state.countdownStep = 3;
  state.raceTime = 0;
  state.position = 4;
  for (const car of state.cars) {
    car.lap = 0;
    car.lapTimes = [];
    car.bestLap = 0;
    car.finished = false;
    car.finishTime = 0;
    car.nextCheckpoint = 0;
    car.lapStart = 0;
  }
  placeOnGrid(state.cars, state.track);
  state.skids = [];
  state.particles = [];
  playCountdownBeep(state.audio, false);
}

function restartRace(state) {
  startCountdown(state);
}

function updateCountdown(state, dt) {
  state.countdown += dt;
  const step = 3 - Math.floor(state.countdown / 1);
  if (step !== state.countdownStep && step >= 0) {
    state.countdownStep = step;
    playCountdownBeep(state.audio, step === 0);
  }
  if (state.countdown >= 3) {
    state.phase = 'racing';
    state.countdownStep = 0;
    for (const car of state.cars) car.lapStart = state.raceTime;
  }
}

function updateRace(state, dt) {
  const player = state.cars[0];
  state.raceTime += dt;
  const playerProgress = raceProgress(player, state.track);

  for (const car of state.cars) {
    if (car.finished) {
      cruiseCar(car, state.track, dt);
      updateTrackState(car, state.track);
      continue;
    }
    if (car.ai) driveAI(car, state.track, playerProgress, dt);
    else drivePlayer(car, state.input, dt, !car.offTrack);
    const dist = updateTrackState(car, state.track);
    checkLap(state, car);
    checkWater(state, car, dt);
    checkStacks(state, car);
    if (car.offTrack && Math.abs(car.speed) > 120) spawnDust(state, car);
    if (Math.abs(car.slip) > CAR.driftSlip && Math.abs(car.speed) > 200) addSkid(state, car);
    car.wrongWay = false;
  }

  // Wrong way: the player's nose points against the track's direction.
  const s = state.track.samples[player.sampleIndex];
  const dot = Math.cos(player.heading) * s.tx + Math.sin(player.heading) * s.ty;
  player.wrongWay = dot < -0.3 && Math.abs(player.speed) > 80 && !player.finished;

  // Position from total progress.
  const order = [...state.cars].sort((a, b) => raceProgress(b, state.track) - raceProgress(a, state.track));
  state.position = order.indexOf(player) + 1;

  // Fade old skid marks, age particles.
  for (const s of state.skids) s.alpha -= dt * 0.03;
  state.skids = state.skids.filter((s) => s.alpha > 0.05);
  if (state.skids.length > 900) state.skids.splice(0, state.skids.length - 900);
  for (const p of state.particles) {
    p.life -= dt * 1.6;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);

  if (player.finished && state.cars.every((c) => c.finished)) {
    state.phase = 'finished';
    playFanfare(state.audio);
  }
  updateAudio(state.audio, player.speed, player.slip, dt, true);
}

function checkLap(state, car) {
  const total = state.track.total;
  const cp = CHECKPOINTS[car.nextCheckpoint];
  const prev = car._prevIndex ?? car.sampleIndex;
  const wrapped = prev > total * 0.9 && car.sampleIndex < total * 0.1;
  if (wrapped) {
    // Crossed the start line: a lap only counts after all checkpoints.
    if (car.nextCheckpoint === CHECKPOINTS.length) {
      const lapTime = state.raceTime - car.lapStart;
      car.lapTimes.push(lapTime);
      if (!car.bestLap || lapTime < car.bestLap) car.bestLap = lapTime;
      car.lap++;
      car.lapStart = state.raceTime;
      car.nextCheckpoint = 0;
      if (car.lap >= RACE.laps) {
        car.finished = true;
        car.finishTime = state.raceTime;
      }
    }
  } else if (cp !== undefined) {
    const target = checkpointIndex(state.track, cp);
    if (prev < target && car.sampleIndex >= target) car.nextCheckpoint++;
  }
  car._prevIndex = car.sampleIndex;
}

function checkWater(state, car, dt) {
  if (car.offTrack && inWater(car.x, car.y)) {
    car.inWaterFor += dt;
    car.speed *= Math.max(0, 1 - dt * 2);
    if (car.inWaterFor > 0.9) {
      // Fish it out: back on the centreline, facing the right way.
      const s = state.track.samples[car.sampleIndex];
      car.x = s.x;
      car.y = s.y;
      car.heading = Math.atan2(s.ty, s.tx);
      car.vx = 0;
      car.vy = 0;
      car.speed = 0;
      car.inWaterFor = 0;
    }
  } else {
    car.inWaterFor = 0;
  }
}

function checkStacks(state, car) {
  for (const st of state.stacks) {
    const dx = car.x - st.x;
    const dy = car.y - st.y;
    const d = Math.hypot(dx, dy);
    if (d < 34) {
      // Shove the car fully out of the stack and kill the velocity pushing
      // into it, so a car can never wedge itself against the tyres.
      const nx = dx / (d || 1);
      const ny = dy / (d || 1);
      car.x = st.x + nx * 36;
      car.y = st.y + ny * 36;
      const into = car.vx * nx + car.vy * ny;
      if (into < 0) {
        car.vx -= nx * into;
        car.vy -= ny * into;
      }
      car.vx *= 0.6;
      car.vy *= 0.6;
      car.speed *= 0.6;
      if (car.scrapeFlash <= 0) {
        car.scrapeFlash = 0.5;
        state.camera.shake = 14;
        playScrape(state.audio);
        for (let i = 0; i < 10; i++) {
          state.particles.push({
            kind: 'spark',
            x: car.x, y: car.y,
            vx: (Math.random() - 0.5) * 500,
            vy: (Math.random() - 0.5) * 500,
            life: 0.5,
          });
        }
      }
      break;
    }
  }
}

function spawnDust(state, car) {
  if (state.particles.length > 160) return;
  const bx = car.x - Math.cos(car.heading) * 20;
  const by = car.y - Math.sin(car.heading) * 20;
  state.particles.push({
    kind: 'dust',
    x: bx + (Math.random() - 0.5) * 20,
    y: by + (Math.random() - 0.5) * 20,
    vx: (Math.random() - 0.5) * 60,
    vy: (Math.random() - 0.5) * 60,
    life: 0.8,
  });
}

function addSkid(state, car) {
  const back = 18;
  const side = 10;
  const hx = Math.cos(car.heading);
  const hy = Math.sin(car.heading);
  const nx = -hy;
  const ny = hx;
  for (const s of [1, -1]) {
    const x = car.x - hx * back + nx * side * s;
    const y = car.y - hy * back + ny * side * s;
    const prev = car._skidPrev?.[s];
    if (prev) state.skids.push({ x1: prev[0], y1: prev[1], x2: x, y2: y, alpha: 1 });
    if (!car._skidPrev) car._skidPrev = {};
    car._skidPrev[s] = [x, y];
  }
}

// ---- input ----------------------------------------------------------------

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};

export function bindInput(state) {
  const canvas = state.canvas;
  const resize = () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  };
  resize();
  window.addEventListener('resize', resize);

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    ensureAudio(state.audio);
    const dir = KEYMAP[e.code];
    if (dir) state.input[dir] = true;
    if (e.code === 'Enter') {
      if (state.phase === 'title') { playClick(state.audio); startCountdown(state); }
      else if (state.phase === 'finished') restartRace(state);
    }
    if (e.code === 'KeyR' && (state.phase === 'racing' || state.phase === 'finished' || state.phase === 'countdown')) {
      restartRace(state);
    }
    if (e.code === 'KeyP' || e.code === 'Escape') {
      if (state.phase === 'racing') state.paused = !state.paused;
    }
    if (e.code === 'KeyM') state.audio.muted = !state.audio.muted;
  });
  window.addEventListener('keyup', (e) => {
    const dir = KEYMAP[e.code];
    if (dir) state.input[dir] = false;
  });
  canvas.addEventListener('mousedown', (e) => {
    ensureAudio(state.audio);
    if (state.phase === 'title') { playClick(state.audio); startCountdown(state); return; }
    if (state.phase === 'finished' && state.restartButton) {
      const r = canvas.getBoundingClientRect();
      const mx = e.clientX - r.left;
      const my = e.clientY - r.top;
      const b = state.restartButton;
      if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) restartRace(state);
    }
  });
}

// ---- main loop --------------------------------------------------------------

export function frame(state, dt) {
  state.time += dt;
  if (state.camera.shake > 0) state.camera.shake = Math.max(0, state.camera.shake - dt * 40);
  if (!state.staged) {
    if (state.phase === 'countdown' && !state.paused) updateCountdown(state, dt);
    if (state.phase === 'racing' && !state.paused) updateRace(state, dt);
  }
  if (state.phase === 'finished') updateAudio(state.audio, 0, 0, dt, false);
  const vw = state.canvas.width;
  const vh = state.canvas.height;
  updateCamera(state.camera, state.cars[0], state.cameraMode, vw, vh, dt);
  drawWorld(state.ctx, state, vw, vh);
  drawHUD(state.ctx, state, vw);
  if (state.phase === 'title') drawTitle(state.ctx, vw, vh);
  if (state.phase === 'countdown') drawCountdown(state.ctx, vw, vh, state.countdownStep);
  if (state.paused && state.phase === 'racing') drawPause(state.ctx, vw, vh);
  if (state.phase === 'finished') drawResults(state.ctx, state, vw, vh);
}

export function runGame(state) {
  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    frame(state, dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
