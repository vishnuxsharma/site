// An original, mellow late-night loop for the turntable, synthesised live with Web Audio:
// soft electric-piano chords, a round bass, brushed hats and vinyl crackle. Plus tiny UI blips.

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let playing = false;
let timer: number | null = null;
let nextTime = 0;
let step = 0;
let crackle: AudioBufferSourceNode | null = null;

const BPM = 74;
const STEP = 60 / BPM / 2; // eighth notes

// Dmaj7 – Bm9 – Gmaj7 – A6sus  (MIDI numbers)
const CHORDS = [
  [50, 57, 61, 64, 66],
  [47, 54, 57, 61, 62],
  [43, 54, 59, 62, 66],
  [45, 52, 57, 62, 64],
];
const BASS = [38, 35, 31, 33];

const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || (window as any).webkitAudioContext;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.0001;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 2200;
  master.connect(lp).connect(ctx.destination);
  return ctx;
}

function keys(t: number, notes: number[], dur: number) {
  const a = ctx!;
  notes.forEach((n, i) => {
    const o = a.createOscillator();
    const o2 = a.createOscillator();
    const g = a.createGain();
    o.type = 'sine';
    o2.type = 'triangle';
    o.frequency.value = hz(n + 12);
    o2.frequency.value = hz(n + 12) * 1.003;
    const st = t + i * 0.012; // slight strum
    g.gain.setValueAtTime(0, st);
    g.gain.linearRampToValueAtTime(0.05, st + 0.02);
    g.gain.exponentialRampToValueAtTime(0.018, st + 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, st + dur);
    o.connect(g); o2.connect(g); g.connect(master!);
    o.start(st); o2.start(st);
    o.stop(st + dur + 0.05); o2.stop(st + dur + 0.05);
  });
}

function bass(t: number, n: number, dur: number) {
  const a = ctx!;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = 'sine';
  o.frequency.value = hz(n);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.22, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master!);
  o.start(t); o.stop(t + dur + 0.05);
}

function noiseBuf(len: number) {
  const a = ctx!;
  const b = a.createBuffer(1, a.sampleRate * len, a.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}

function hat(t: number, v: number) {
  const a = ctx!;
  const s = a.createBufferSource();
  s.buffer = noiseBuf(0.08);
  const f = a.createBiquadFilter();
  f.type = 'highpass'; f.frequency.value = 7000;
  const g = a.createGain();
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
  s.connect(f).connect(g).connect(master!);
  s.start(t);
}

function kick(t: number) {
  const a = ctx!;
  const o = a.createOscillator();
  const g = a.createGain();
  o.frequency.setValueAtTime(110, t);
  o.frequency.exponentialRampToValueAtTime(40, t + 0.18);
  g.gain.setValueAtTime(0.35, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
  o.connect(g).connect(master!);
  o.start(t); o.stop(t + 0.3);
}

function startCrackle() {
  const a = ctx!;
  const b = a.createBuffer(1, a.sampleRate * 2, a.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() < 0.0009 ? (Math.random() * 2 - 1) * 0.6 : (Math.random() * 2 - 1) * 0.004;
  crackle = a.createBufferSource();
  crackle.buffer = b;
  crackle.loop = true;
  const g = a.createGain();
  g.gain.value = 0.5;
  crackle.connect(g).connect(master!);
  crackle.start();
}

function schedule() {
  const a = ctx!;
  while (nextTime < a.currentTime + 0.25) {
    const bar = Math.floor(step / 8) % CHORDS.length;
    const s = step % 8;
    if (s === 0) { keys(nextTime, CHORDS[bar], STEP * 7); bass(nextTime, BASS[bar], STEP * 3); }
    if (s === 3) keys(nextTime, CHORDS[bar].slice(2), STEP * 3);
    if (s === 5) bass(nextTime, BASS[bar] + 7, STEP * 2);
    if (s === 0 || s === 5) kick(nextTime);
    hat(nextTime + (s % 2 ? STEP * 0.12 : 0), s % 2 ? 0.025 : 0.04); // lazy swing
    nextTime += STEP;
    step++;
  }
}

export function isPlaying() { return playing; }

export function play() {
  const a = ensure();
  a.resume();
  if (playing) return;
  playing = true;
  nextTime = a.currentTime + 0.1;
  step = 0;
  master!.gain.cancelScheduledValues(a.currentTime);
  master!.gain.setValueAtTime(0.0001, a.currentTime);
  master!.gain.exponentialRampToValueAtTime(0.7, a.currentTime + 1.2);
  startCrackle();
  timer = window.setInterval(schedule, 60);
  schedule();
}

export function stop() {
  if (!ctx || !playing) return;
  playing = false;
  master!.gain.cancelScheduledValues(ctx.currentTime);
  master!.gain.setValueAtTime(master!.gain.value, ctx.currentTime);
  master!.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6);
  if (timer) clearInterval(timer);
  timer = null;
  const c = crackle;
  setTimeout(() => c?.stop(), 700);
}

export function toggle() { playing ? stop() : play(); return playing; }

/** Short UI blip (respects the sound setting via the caller). */
export function blip(freq = 660, dur = 0.07) {
  const a = ensure();
  a.resume();
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = 'square';
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.03, a.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur);
  o.connect(g).connect(a.destination);
  o.start(); o.stop(a.currentTime + dur + 0.02);
}

/** A soft purr: low noise amplitude-modulated at ~24 Hz. */
export function purr(dur = 1.4) {
  const a = ensure();
  a.resume();
  const n = a.createBufferSource();
  const b = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) {
    const t = i / a.sampleRate;
    d[i] = (Math.random() * 2 - 1) * (0.5 + 0.5 * Math.sin(2 * Math.PI * 24 * t)) * Math.min(1, t * 6, (dur - t) * 4);
  }
  n.buffer = b;
  const f = a.createBiquadFilter();
  f.type = 'lowpass'; f.frequency.value = 220;
  const g = a.createGain();
  g.gain.value = 0.5;
  n.connect(f).connect(g).connect(a.destination);
  n.start();
}

/** A short, polite meow. */
export function meow() {
  const a = ensure();
  a.resume();
  const o = a.createOscillator();
  const f = a.createBiquadFilter();
  const g = a.createGain();
  const t = a.currentTime;
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(520, t);
  o.frequency.linearRampToValueAtTime(820, t + 0.12);
  o.frequency.exponentialRampToValueAtTime(430, t + 0.45);
  f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 3;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.08, t + 0.05);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
  o.connect(f).connect(g).connect(a.destination);
  o.start(t); o.stop(t + 0.55);
}

/** A short, friendly double bark. */
export function woof() {
  const a = ensure();
  a.resume();
  [0, 0.2].forEach((d, i) => {
    const t = a.currentTime + d;
    const o = a.createOscillator();
    const f = a.createBiquadFilter();
    const g = a.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(i ? 300 : 340, t);
    o.frequency.exponentialRampToValueAtTime(150, t + 0.14);
    f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 2;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.12, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o.connect(f).connect(g).connect(a.destination);
    o.start(t); o.stop(t + 0.2);
  });
}

/** Happy panting: short breathy noise bursts. */
export function pant(dur = 1.4) {
  const a = ensure();
  a.resume();
  const n = Math.floor(dur / 0.22);
  for (let i = 0; i < n; i++) {
    const t = a.currentTime + 0.3 + i * 0.22;
    const src = a.createBufferSource();
    const b = a.createBuffer(1, Math.floor(a.sampleRate * 0.12), a.sampleRate);
    const d = b.getChannelData(0);
    for (let j = 0; j < d.length; j++) d[j] = (Math.random() * 2 - 1) * Math.sin((Math.PI * j) / d.length);
    src.buffer = b;
    const f = a.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = i % 2 ? 1400 : 1100; f.Q.value = 0.8;
    const g = a.createGain();
    g.gain.value = 0.05;
    src.connect(f).connect(g).connect(a.destination);
    src.start(t);
  }
}

// ───────────── The stage: a live band loop for the concert venue ─────────────
// Punchier than the turntable loop: four-bar R&B/hip-hop groove with claps, a sub bass and
// chord stabs. Each song in the set changes key and tempo. beat() lets the visuals lock to it.
let sBus: GainNode | null = null;
let sTimer: number | null = null;
let sNext = 0, sStep = 0, sStart = 0, sBpm = 96, sKey = 0, sOn = false;
const S_CHORDS = [
  [57, 60, 64, 67], // Am7
  [53, 57, 60, 64], // Fmaj7
  [48, 52, 55, 59], // Cmaj7
  [55, 59, 62, 65], // G7
];
const S_BASS = [33, 29, 36, 31];

function clap(t: number) {
  const a = ctx!;
  for (const d of [0, 0.012, 0.024]) {
    const s = a.createBufferSource(); s.buffer = noiseBuf(0.12);
    const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 0.9;
    const g = a.createGain();
    g.gain.setValueAtTime(0.18, t + d); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.11);
    s.connect(f).connect(g).connect(sBus!); s.start(t + d);
  }
}
function stab(t: number, notes: number[], dur: number) {
  const a = ctx!;
  notes.forEach((n) => {
    const o = a.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(n + sKey);
    const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(2400, t); f.frequency.exponentialRampToValueAtTime(500, t + dur);
    const g = a.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.035, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f).connect(g).connect(sBus!); o.start(t); o.stop(t + dur + 0.05);
  });
}
function sub(t: number, n: number, dur: number) {
  const a = ctx!;
  const o = a.createOscillator(); o.type = 'triangle'; o.frequency.value = hz(n + sKey);
  const g = a.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(sBus!); o.start(t); o.stop(t + dur + 0.05);
}
function bigKick(t: number) {
  const a = ctx!;
  const o = a.createOscillator(); const g = a.createGain();
  o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
  g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
  o.connect(g).connect(sBus!); o.start(t); o.stop(t + 0.35);
}
function sHat(t: number, v: number) {
  const a = ctx!;
  const s = a.createBufferSource(); s.buffer = noiseBuf(0.05);
  const f = a.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 8000;
  const g = a.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
  s.connect(f).connect(g).connect(sBus!); s.start(t);
}
function sSchedule() {
  const a = ctx!;
  const st = 60 / sBpm / 4; // sixteenths
  while (sNext < a.currentTime + 0.2) {
    const bar = Math.floor(sStep / 16) % 4, s = sStep % 16;
    if (s === 0 || s === 7 || s === 10) bigKick(sNext);
    if (s === 4 || s === 12) clap(sNext);
    if (s % 2 === 0) sHat(sNext, s % 4 === 2 ? 0.05 : 0.025);
    if (s === 0) sub(sNext, S_BASS[bar], st * 5);
    if (s === 6) sub(sNext, S_BASS[bar] + 12, st * 2);
    if (s === 10) sub(sNext, S_BASS[bar] + 7, st * 4);
    if (s === 0 || s === 3 || s === 8 || s === 14) stab(sNext, S_CHORDS[bar], st * (s === 0 ? 3 : 1.6));
    sNext += st; sStep++;
  }
}
export function stagePlay(song = 0) {
  const a = ensure(); a.resume();
  if (!sBus) { sBus = a.createGain(); sBus.connect(a.destination); }
  sBpm = [96, 102, 88, 108, 92, 112][song % 6]; sKey = [0, 3, -2, 5, 2, 7][song % 6];
  sBus.gain.cancelScheduledValues(a.currentTime);
  sBus.gain.setValueAtTime(0.0001, a.currentTime);
  sBus.gain.exponentialRampToValueAtTime(0.55, a.currentTime + 0.6);
  sNext = a.currentTime + 0.08; sStart = sNext; sStep = 0; sOn = true;
  if (sTimer) clearInterval(sTimer);
  sTimer = window.setInterval(sSchedule, 50); sSchedule();
}
export function stageStop() {
  if (!ctx || !sBus) return;
  sOn = false;
  if (sTimer) clearInterval(sTimer); sTimer = null;
  sBus.gain.cancelScheduledValues(ctx.currentTime);
  sBus.gain.setValueAtTime(Math.max(0.0001, sBus.gain.value), ctx.currentTime);
  sBus.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.5);
}
/** Beats since the song started (fractional), and its tempo. Null when the band isn't playing. */
export function stageBeat(): { beat: number; bpm: number } | null {
  if (!ctx || !sOn) return null;
  return { beat: Math.max(0, (ctx.currentTime - sStart) * sBpm / 60), bpm: sBpm };
}
/** Crowd noise: a swell of filtered noise, louder with more hype (0..1). */
export function cheer(level = 0.5, dur = 1.6) {
  const a = ensure(); a.resume();
  const src = a.createBufferSource(); src.buffer = noiseBuf(dur);
  const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1200; f.Q.value = 0.5;
  const f2 = a.createBiquadFilter(); f2.type = 'peaking'; f2.frequency.value = 2600; f2.gain.value = 6;
  const g = a.createGain(); const t = a.currentTime, v = 0.04 + level * 0.12;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(f2).connect(g).connect(a.destination); src.start(t);
}
