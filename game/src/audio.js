// Cliffside Grand Prix — sound: everything synthesised with WebAudio.
// No audio files: an engine hum that follows the player's speed, tyre noise
// while drifting, countdown beeps and a finish fanfare.

import { AUDIO } from './config.js';

export function makeAudio() {
  return {
    ctx: null,
    engineOsc: null,
    engineOsc2: null,
    engineGain: null,
    skidGain: null,
    musicTimer: 0,
    musicStep: 0,
    muted: false,
  };
}

// Browsers only let audio start after a gesture; call from a key/click.
export function ensureAudio(audio) {
  if (audio.ctx) {
    if (audio.ctx.state === 'suspended') audio.ctx.resume();
    return;
  }
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  let ctx;
  try {
    ctx = new Ctx();
  } catch {
    return;
  }
  audio.ctx = ctx;

  // Engine: a sawtooth plus a sub-octave square, both through one gain.
  const gain = ctx.createGain();
  gain.gain.value = 0;
  gain.connect(ctx.destination);
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.value = AUDIO.engineBaseHz;
  const osc2 = ctx.createOscillator();
  osc2.type = 'square';
  osc2.frequency.value = AUDIO.engineBaseHz / 2;
  const g2 = ctx.createGain();
  g2.gain.value = 0.4;
  osc.connect(gain);
  osc2.connect(g2);
  g2.connect(gain);
  osc.start();
  osc2.start();
  audio.engineOsc = osc;
  audio.engineOsc2 = osc2;
  audio.engineGain = gain;

  // Skid: looped white noise through a band-pass, silent until drifting.
  const len = ctx.sampleRate;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = buf;
  noise.loop = true;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 900;
  bp.Q.value = 0.8;
  const skidGain = ctx.createGain();
  skidGain.gain.value = 0;
  noise.connect(bp);
  bp.connect(skidGain);
  skidGain.connect(ctx.destination);
  noise.start();
  audio.skidGain = skidGain;
}

function beep(audio, freq, dur, when = 0, vol = 0.22) {
  if (!audio.ctx || audio.muted) return;
  const ctx = audio.ctx;
  const t = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.value = freq;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(g);
  g.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

export function playCountdownBeep(audio, go) {
  beep(audio, go ? 880 : 440, go ? 0.5 : 0.18);
}

export function playClick(audio) {
  beep(audio, 660, 0.08, 0, 0.12);
}

export function playScrape(audio) {
  if (!audio.ctx || audio.muted) return;
  const ctx = audio.ctx;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(180, t);
  osc.frequency.exponentialRampToValueAtTime(60, t + 0.18);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.25, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
  osc.connect(g);
  g.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.25);
}

export function playFanfare(audio) {
  if (!audio.ctx || audio.muted) return;
  [523, 659, 784, 1047].forEach((f, i) => beep(audio, f, 0.35, i * 0.14, 0.25));
}

// Called every frame while racing: engine pitch follows speed, skid noise
// follows the drift, and a quiet bass line walks under the race.
export function updateAudio(audio, speed, slip, dt, racing) {
  if (!audio.ctx || audio.muted) return;
  const frac = Math.max(0, Math.min(1, Math.abs(speed) / 640));
  const hz = AUDIO.engineBaseHz + frac * (AUDIO.engineTopHz - AUDIO.engineBaseHz);
  audio.engineOsc.frequency.setTargetAtTime(hz, audio.ctx.currentTime, 0.05);
  audio.engineOsc2.frequency.setTargetAtTime(hz / 2, audio.ctx.currentTime, 0.05);
  audio.engineGain.gain.setTargetAtTime(racing ? 0.05 + frac * 0.05 : 0, audio.ctx.currentTime, 0.1);
  const skid = Math.max(0, Math.min(1, (Math.abs(slip) - 130) / 200));
  audio.skidGain.gain.setTargetAtTime(racing ? skid * 0.12 : 0, audio.ctx.currentTime, 0.05);

  audio.musicTimer -= dt;
  if (racing && audio.musicTimer <= 0) {
    audio.musicTimer = 0.42;
    const note = AUDIO.musicNotes[audio.musicStep % AUDIO.musicNotes.length];
    audio.musicStep++;
    const ctx = audio.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = note / 2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.05, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.45);
  }
}
