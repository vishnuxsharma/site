// The venue: step out of the Office door and you're at Vishnu's own show.
// A pixel concert hall drawn live: light rig, LED wall, a band, and a crowd that answers
// to you. Tap (or press Space) on the beat to hype them up; fill the meter to finish a song.
import { canvas } from './art';
import { drawText, label, measure } from './pixelfont';
import type { Frames } from './sprite';
import * as music from './music';

type Opts = {
  frames: Frames;
  sound: () => boolean;
  setSound: (on: boolean) => void;
  reduced: boolean;
  onExit: () => void;
  onPass: () => void;
};

const SET = [
  { title: 'LATE NIGHT AGAIN', say: 'THIS ONE IS FOR EVERY 2AM.' },
  { title: 'ROYAL ASSENT', say: 'SIGN ON THE DOTTED LINE!' },
  { title: 'HANDS UP, CHIN DOWN', say: 'FOR EVERYONE AT SYDFIT.' },
  { title: 'SECOND READING', say: 'ONE MORE TIME, WITH FEELING.' },
  { title: 'RAMBO (GOOD BOY)', say: 'RAMBO, WHERE YOU AT?!' },
  { title: "SUMMER '27", say: 'ONE MORE? ONE MORE!' },
];
const ENCORE = SET.length - 1;
const BPM = [96, 102, 88, 108, 92, 112];
const PALETTES: [string, string][] = [
  ['255,92,140', '110,140,255'], ['255,190,80', '255,90,60'], ['80,220,180', '120,110,255'],
  ['255,140,60', '255,220,120'], ['170,120,255', '255,110,200'], ['255,240,200', '120,200,255'],
];

type Fan = { x: number; k: number; f: number; hands: number; phone: boolean; shade: number };
type Row = { y: number; k: number; fans: Fan[] };

export function mountVenue(host: HTMLElement, o: Opts) {
  const root = document.createElement('section');
  root.className = 'venue';
  root.setAttribute('aria-label', 'The concert venue');
  root.innerHTML = `
    <canvas class="venue-canvas" role="img" aria-label="A concert hall. Vishnu is on stage with a band, under moving lights, in front of a packed crowd."></canvas>
    <div class="ticket-wrap">
      <div class="ticket" role="dialog" aria-labelledby="tk-title">
        <div class="tk-main">
          <p class="tk-k">Admit one · General admission · Floor</p>
          <h2 id="tk-title">VISHNU <span>live</span></h2>
          <p class="tk-tour">The Late Night Tour · one night only</p>
          <dl><div><dt>Doors</dt><dd>9:00 PM</dd></div><div><dt>Show</dt><dd>9:30 PM</dd></div><div><dt>Sec</dt><dd>GA</dd></div><div><dt>Price</dt><dd>Free (you walked in)</dd></div></dl>
          <p class="tk-btns"><button class="tk-go" type="button">Enter with sound ♪</button> <button class="tk-quiet" type="button">Enter quietly</button></p>
        </div>
        <div class="tk-stub" aria-hidden="true"><span>ADMIT ONE</span><span class="tk-bar"></span><span>Nº 000519</span></div>
      </div>
    </div>
    <div class="venue-ui">
      <button class="v-back" type="button">← Back to the office</button>
      <div class="v-mid">
        <div class="v-meter" role="meter" aria-label="Crowd hype" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span class="v-fill"></span><b>Crowd</b></div>
        <button class="v-hype" type="button"><b>Hype</b><span>tap on the beat · Space</span></button>
      </div>
      <button class="v-pass" type="button">Backstage pass</button>
    </div>
    <p class="sr-only" aria-live="polite"></p>`;
  host.appendChild(root);
  const cv = root.querySelector<HTMLCanvasElement>('.venue-canvas')!;
  const c = cv.getContext('2d')!;
  const ticket = root.querySelector<HTMLDivElement>('.ticket-wrap')!;
  const live = root.querySelector<HTMLParagraphElement>('[aria-live]')!;
  const meter = root.querySelector<HTMLDivElement>('.v-meter')!;
  const fill = root.querySelector<HTMLSpanElement>('.v-fill')!;
  const hypeBtn = root.querySelector<HTMLButtonElement>('.v-hype')!;
  let shown = -1;
  const R = o.reduced;

  let LW = 320, LH = 180;
  let rows: Row[] = [];
  let state: 'ticket' | 'show' | 'break' | 'encore' | 'end' = 'ticket';
  let song = 0, hype = 0, combo = 0, t = 0, songT = 0, breakT = 0, lastBeatTapped = -1;
  let pop: { text: string; col: string; t: number } | null = null;
  let bubble: { text: string; t: number } | null = null;
  let jump = 0, flash = 0, raf = 0, last = performance.now();
  const confetti: { x: number; y: number; vx: number; vy: number; c: string; r: number }[] = [];

  // Big LED-wall lettering: the pixel font at 3x, pre-rendered.
  function big(text: string, col: string, scale = 3) {
    const [b, bc] = canvas(measure(text) + 2, 7);
    drawText(bc, text, 1, 1, col);
    const [o2, oc] = canvas(b.width * scale, b.height * scale);
    oc.imageSmoothingEnabled = false;
    oc.drawImage(b, 0, 0, o2.width, o2.height);
    return o2;
  }
  const NAME = big('VISHNU', '#ffffff');

  // ───── layout ─────
  function fit() {
    const vw = innerWidth, vh = innerHeight;
    let s: number;
    if (vw >= vh) { s = vw / 320; if (vh / s < 190) s = vh / 190; }
    else s = vw / 180;
    LW = Math.ceil(vw / s); LH = Math.ceil(vh / s);
    cv.width = LW; cv.height = LH;
    c.imageSmoothingEnabled = false;
    buildCrowd();
  }
  const stageY = () => Math.round(LH * (LW < LH ? 0.5 : 0.58));

  function buildCrowd() {
    rows = [];
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const top = stageY() + 20;
    let y = top, i = 0;
    while (y < LH + 14) {
      const k = y > top + (LH - top) * 0.45 ? 2 : 1;
      const fans: Fan[] = [];
      for (let x = -8 + (i % 2) * 5 * k; x < LW + 10; x += k * 9 + Math.floor(rnd() * 4 * k)) {
        fans.push({ x, k, f: rnd() * 6.28, hands: rnd(), phone: rnd() < 0.3, shade: Math.floor(rnd() * 3) });
      }
      rows.push({ y, k, fans });
      y += k === 1 ? 8 : 14; i++;
    }
  }

  // ───── timing ─────
  function beatNow(): number {
    const b = music.stageBeat();
    if (b) return b.beat;
    return (songT * BPM[song]) / 60;
  }
  const beatLen = () => 60 / BPM[song];

  function startSong(i: number) {
    song = i; hype = 0; combo = 0; songT = 0; lastBeatTapped = -1;
    state = i === ENCORE ? 'encore' : 'show';
    if (o.sound()) music.stagePlay(i);
    bubble = { text: SET[i].say, t: 0 };
    live.textContent = `Song ${i + 1} of ${SET.length}: ${SET[i].title}. ${SET[i].say}`;
  }

  function enter() {
    if (state !== 'ticket') return;
    ticket.classList.add('gone');
    setTimeout(() => (ticket.hidden = true), R ? 0 : 500);
    if (o.sound()) music.cheer(0.7, 2.4);
    startSong(0);
    root.querySelector<HTMLButtonElement>('.v-hype')!.focus({ preventScroll: true });
  }

  function hit() {
    if (state === 'ticket') { enter(); return; }
    if (state === 'end') { startSong(0); return; }
    if (state !== 'show' && state !== 'encore') return;
    jump = 0.18;
    const b = beatNow(), n = Math.round(b);
    const off = Math.abs(b - n) * beatLen();
    if (n === lastBeatTapped || off > 0.16) {
      combo = 0; hype = Math.max(0, hype - 2);
      pop = { text: 'OFF BEAT', col: '#9fb4e8', t: 0.6 };
      if (o.sound()) music.blip(196, 0.04);
      return;
    }
    lastBeatTapped = n;
    combo++;
    const perfect = off < 0.08;
    hype = Math.min(100, hype + (perfect ? 6 : 4) + (combo >= 8 ? 2 : 0));
    flash = 1;
    pop = { text: perfect ? (combo >= 8 ? `PERFECT x${combo}` : 'PERFECT') : 'GOOD', col: perfect ? '#ffe6b0' : '#8fe3a8', t: 0.6 };
    if (hype >= 100) finishSong();
  }

  function finishSong() {
    burst();
    if (o.sound()) { music.cheer(1, 2.8); music.stageStop(); }
    if (song === ENCORE) {
      state = 'end';
      bubble = { text: "THAT'S THE SHOW. GOODNIGHT!", t: 0 };
      live.textContent = "That's the show. Goodnight! Press Hype to play the set again.";
      return;
    }
    if (song === ENCORE - 1) {
      state = 'break'; breakT = 3.2;
      bubble = { text: 'THANK YOU! GOODNIGHT!', t: 0 };
      live.textContent = 'The crowd is chanting for an encore.';
      return;
    }
    state = 'break'; breakT = 2.4;
    live.textContent = `${SET[song].title} is done. The crowd goes wild.`;
  }

  function burst() {
    if (R) return;
    const pal = ['#ff5c8c', '#ffd25c', '#6c8cff', '#7fe3b0', '#ffffff'];
    for (let i = 0; i < 90; i++) confetti.push({ x: Math.random() * LW, y: -Math.random() * 40, vx: (Math.random() - 0.5) * 20, vy: 20 + Math.random() * 30, c: pal[i % pal.length], r: Math.random() * 6 });
  }

  // ───── update ─────
  function update(dt: number) {
    t += dt; songT += dt;
    jump = Math.max(0, jump - dt); flash = Math.max(0, flash - dt * 3);
    if (pop) { pop.t -= dt; if (pop.t <= 0) pop = null; }
    if (bubble) { bubble.t += dt; if (bubble.t > 2.6) bubble = null; }
    for (const p of confetti) { p.x += p.vx * dt; p.y += p.vy * dt; p.r += dt * 6; }
    while (confetti.length && confetti[0].y > LH + 5) confetti.shift();

    // keep the band in step with the sound toggle
    const playingSong = state === 'show' || state === 'encore';
    if (playingSong && o.sound() && !music.stageBeat()) music.stagePlay(song);
    if (!o.sound() && music.stageBeat()) music.stageStop();

    if (playingSong) hype = Math.max(0, hype - dt * 2.2);
    if (state === 'break') {
      breakT -= dt;
      if (breakT <= 0) {
        if (song === ENCORE - 1) { bubble = { text: 'YOU WANT ONE MORE?', t: 0 }; startSong(ENCORE); }
        else startSong(song + 1);
      }
    }
  }

  // ───── drawing ─────
  const rgba = (rgb: string, a: number) => `rgba(${rgb},${a.toFixed(3)})`;

  function draw() {
    const b = state === 'show' || state === 'encore' ? beatNow() : t * 1.5;
    const ph = b % 1, onBeat = 1 - ph;
    const [c1, c2] = PALETTES[song];
    const sy = stageY(), cx = Math.round(LW / 2);
    const hp = state === 'end' || state === 'break' ? 1 : hype / 100;

    // room
    c.fillStyle = '#07060b'; c.fillRect(0, 0, LW, LH);
    c.fillStyle = '#0d0b14';
    for (let x = 0; x < LW; x += 14) c.fillRect(x, 0, 1, sy - 22);

    // LED wall
    const wy = LW < LH ? 46 : 26, ww = Math.min(LW - 40, 220), wh = Math.max(40, sy - 22 - wy - 8), wx = cx - Math.round(ww / 2);
    c.fillStyle = '#020204'; c.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);
    c.fillStyle = '#0a0a12'; c.fillRect(wx, wy, ww, wh);
    const bars = Math.floor(ww / 6);
    for (let i = 0; i < bars; i++) {
      const v = R ? 0.3 : (0.5 + 0.5 * Math.sin(i * 0.9 + b * 3.1)) * (0.4 + 0.6 * onBeat) * (0.4 + hp * 0.6);
      const h = Math.round(v * (wh - 6));
      c.fillStyle = rgba(i % 2 ? c1 : c2, 0.45);
      c.fillRect(wx + 2 + i * 6, wy + wh - 2 - h, 4, h);
    }
    c.fillStyle = 'rgba(0,0,0,.35)'; for (let y = wy; y < wy + wh; y += 2) c.fillRect(wx, y, ww, 1);
    const nameScale = ww >= 160 ? 1 : 2 / 3;
    const nw = Math.round(NAME.width * nameScale), nh = Math.round(NAME.height * nameScale);
    c.globalAlpha = 0.85 + 0.15 * onBeat;
    c.drawImage(NAME, cx - Math.round(nw / 2), wy + 6, nw, nh);
    c.globalAlpha = 1;
    const sub = state === 'break' ? (song === ENCORE - 1 ? 'ENCORE? ENCORE!' : 'MAKE SOME NOISE') : state === 'end' ? 'THANK YOU, GOODNIGHT' : SET[song].title;
    drawText(c, sub, cx - Math.round(measure(sub) / 2), wy + 8 + nh, '#ffe6b0');

    // truss + cans
    c.fillStyle = '#26232e'; c.fillRect(0, 8, LW, 3); c.fillRect(0, 14, LW, 1);
    for (let x = 4; x < LW; x += 8) c.fillRect(x, 11, 1, 3);
    const cans: number[] = [];
    for (let x = 18; x < LW - 10; x += Math.max(26, Math.round(LW / 9))) cans.push(x);

    // beams (additive)
    c.globalCompositeOperation = 'lighter';
    cans.forEach((x, i) => {
      const a = R ? (i % 2 ? 0.15 : -0.15) : Math.sin(b * Math.PI / 4 + i * 1.3) * 0.55;
      const ex = x + Math.tan(a) * (sy - 14);
      const w = 10 + hp * 10;
      const al = 0.05 + 0.08 * hp + 0.1 * flash;
      c.fillStyle = rgba(i % 2 ? c1 : c2, al);
      c.beginPath(); c.moveTo(x - 1, 15); c.lineTo(x + 2, 15); c.lineTo(ex + w, sy + 4); c.lineTo(ex - w, sy + 4); c.closePath(); c.fill();
    });
    c.globalCompositeOperation = 'source-over';
    cans.forEach((x, i) => { c.fillStyle = '#3a3644'; c.fillRect(x - 2, 14, 5, 4); c.fillStyle = rgba(i % 2 ? c1 : c2, 0.9); c.fillRect(x - 1, 17, 3, 1); });

    // stage deck
    c.fillStyle = '#17141d'; c.fillRect(0, sy - 22, LW, 22);
    c.fillStyle = '#211d29'; for (let x = 0; x < LW; x += 16) c.fillRect(x, sy - 22, 1, 22);
    c.fillStyle = '#0c0a10'; c.fillRect(0, sy, LW, 10);
    c.fillStyle = '#2b2733'; c.fillRect(0, sy, LW, 1);

    // amp stacks
    for (const ax of [cx - Math.round(ww / 2) - 4, cx + Math.round(ww / 2) - 18]) {
      if (ax < -10 || ax > LW) continue;
      c.fillStyle = '#121016'; c.fillRect(ax, sy - 44, 22, 26);
      c.fillStyle = '#1e1b24'; c.fillRect(ax + 2, sy - 42, 18, 10); c.fillRect(ax + 2, sy - 30, 18, 10);
      c.fillStyle = '#2c2833'; c.fillRect(ax + 6, sy - 40, 10, 6); c.fillRect(ax + 6, sy - 28, 10, 6);
    }
    // drummer + kit (left), keys (right)
    const dx = cx - 46;
    const hitL = !R && ph < 0.25;
    c.fillStyle = '#0e0c12'; c.fillRect(dx - 4, sy - 40, 9, 12); c.fillRect(dx - 2, sy - 46, 5, 6);
    c.fillStyle = '#d9d2c2'; c.fillRect(dx - 7, sy - (hitL ? 34 : 38), 4, 1); c.fillRect(dx + 4, sy - (hitL ? 38 : 34), 4, 1);
    c.fillStyle = '#c8b36a'; c.fillRect(dx - 12, sy - 38, 7, 1); c.fillRect(dx + 7, sy - 36, 7, 1);
    c.fillStyle = '#2b2733'; c.fillRect(dx - 6, sy - 30, 13, 10);
    c.fillStyle = '#e9e3d6'; c.fillRect(dx - 4, sy - 28, 9, 6);
    c.fillStyle = rgba(c1, 0.9); drawText(c, 'VS', dx - 3, sy - 28, rgba(c1, 1));
    const kx = cx + 40;
    c.fillStyle = '#0e0c12'; c.fillRect(kx, sy - 38, 8, 11); c.fillRect(kx + 2, sy - 44, 5, 6);
    c.fillStyle = '#2b2733'; c.fillRect(kx - 8, sy - 30, 22, 3); c.fillRect(kx - 6, sy - 27, 1, 8); c.fillRect(kx + 12, sy - 27, 1, 8);
    c.fillStyle = '#e9e3d6'; for (let i = 0; i < 10; i++) c.fillRect(kx - 7 + i * 2, sy - 30, 1, 1);

    // spotlight on Vishnu
    c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(cx, sy - 14, 2, cx, sy - 14, 34 + hp * 10);
    g.addColorStop(0, `rgba(255,240,210,${(0.28 + 0.12 * flash).toFixed(2)})`); g.addColorStop(1, 'rgba(255,240,210,0)');
    c.fillStyle = g; c.fillRect(cx - 50, sy - 60, 100, 70);
    c.beginPath(); c.moveTo(cx - 2, 15); c.lineTo(cx + 2, 15); c.lineTo(cx + 18, sy - 4); c.lineTo(cx - 18, sy - 4); c.closePath();
    c.fillStyle = 'rgba(255,240,210,.07)'; c.fill();
    c.globalCompositeOperation = 'source-over';

    // Vishnu, 2x, bobbing on the beat
    const fr = o.frames.down[0];
    const bob = R ? 0 : Math.round(onBeat * 1.5) + (jump > 0 ? 4 : 0);
    const vx = cx - 12, vy = sy - 8 - 40 - bob;
    c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(cx - 9, sy - 9, 18, 2);
    c.drawImage(fr, vx, vy, 24, 40);
    // mic stand + mic in hand
    c.fillStyle = '#9a96a3'; c.fillRect(cx + 11, sy - 34, 1, 26); c.fillRect(cx + 8, sy - 9, 7, 1);
    c.fillStyle = '#b07a53'; c.fillRect(cx + 5, vy + 20, 4, 3);
    c.fillStyle = '#1c1b1f'; c.fillRect(cx + 6, vy + 13, 3, 8);
    c.fillStyle = '#c9c4cf'; c.fillRect(cx + 5, vy + 11, 5, 3);
    // monitors
    c.fillStyle = '#0f0d13'; c.fillRect(cx - 34, sy - 7, 14, 6); c.fillRect(cx + 20, sy - 7, 14, 6);
    c.fillStyle = '#26222c'; c.fillRect(cx - 33, sy - 6, 12, 2); c.fillRect(cx + 21, sy - 6, 12, 2);

    // crowd (back to front)
    const handsTier = hp;
    for (const row of rows) {
      for (const p of row.fans) {
        const k = p.k;
        const lift = R ? 0 : Math.round(Math.max(0, Math.sin((b + p.f / 6.28) * Math.PI * 2)) * (0.6 + hp * 1.4) * k);
        const x = Math.round(p.x), y = row.y - lift;
        const body = k === 1 ? ['#0d0b12', '#110f17', '#0f0d14'][p.shade] : ['#17141e', '#1c1924', '#141119'][p.shade];
        c.fillStyle = body;
        c.fillRect(x - 5 * k, y - 4 * k, 10 * k, 6 * k);
        c.fillRect(x - 2 * k, y - 9 * k, 5 * k, 5 * k);
        c.fillStyle = rgba(p.x % 2 ? c1 : c2, 0.18 + 0.25 * onBeat);
        c.fillRect(x - 1 * k, y - 9 * k, 3 * k, 1);
        if (p.hands < handsTier) {
          c.fillStyle = body;
          const sway = R ? 0 : Math.round(Math.sin(t * 2 + p.f) * k);
          c.fillRect(x - 5 * k + sway, y - 12 * k, k, 8 * k);
          c.fillRect(x + 4 * k + sway, y - 12 * k, k, 8 * k);
          if (p.phone) {
            c.fillStyle = '#dfe8ff'; c.fillRect(x + 4 * k + sway, y - 14 * k, k, 2 * k);
            c.globalCompositeOperation = 'lighter';
            c.fillStyle = 'rgba(200,220,255,.07)'; c.fillRect(x + 3 * k + sway, y - 15 * k, 3 * k, 4 * k);
            c.globalCompositeOperation = 'source-over';
          }
        }
      }
    }
    // Rambo, front row, on someone's shoulders
    const clear = LH - (LW < LH ? 90 : 46);
    const front = [...rows].reverse().find((r) => r.y < clear);
    if (front) {
      const rx = Math.round(LW * 0.3), ry = front.y - 22 - (R ? 0 : Math.round(onBeat * 2));
      const px = (x: number, y: number, w: number, h: number, col: string) => { c.fillStyle = col; c.fillRect(rx + x * 2, ry + y * 2, w * 2, h * 2); };
      px(0, 0, 2, 3, '#1d1b1f'); px(6, 0, 2, 3, '#1d1b1f');
      px(1, 2, 6, 5, '#1d1b1f'); px(3, 2, 2, 5, '#f2f0ea'); px(2, 5, 4, 2, '#f2f0ea');
      px(1, 4, 1, 1, '#c98a4b'); px(6, 4, 1, 1, '#c98a4b'); px(2, 3, 1, 1, '#0e0e0e'); px(5, 3, 1, 1, '#0e0e0e');
      px(3, 6, 2, 1, '#0e0e0e'); px(2, 7, 4, 1, '#0b0b0b'); px(3, 7, 2, 1, '#4a4a4a');
      if (state !== 'ticket') label(c, 'RAMBO!', rx + 8, ry - 2, { bg: '#fbf4e2', fg: '#15140f', border: '#15140f', tail: false });
    }

    // beat ring: a target that closes on each beat
    if (state === 'show' || state === 'encore') {
      const r = 4 + Math.round((1 - ph) * 10);
      const bx = cx, by = sy + 4;
      c.strokeStyle = rgba(c1, 0.9); c.lineWidth = 1;
      c.beginPath(); c.arc(bx + 0.5, by + 0.5, 4, 0, Math.PI * 2); c.stroke();
      c.strokeStyle = `rgba(255,255,255,${(0.25 + 0.6 * ph).toFixed(2)})`;
      c.beginPath(); c.arc(bx + 0.5, by + 0.5, r, 0, Math.PI * 2); c.stroke();
    }

    // confetti
    for (const p of confetti) { c.fillStyle = p.c; c.fillRect(Math.round(p.x + Math.sin(p.r) * 2), Math.round(p.y), Math.sin(p.r) > 0 ? 2 : 1, 1); }

    // words
    if (bubble && state !== 'ticket') label(c, bubble.text, cx, vy - 3, { bg: '#fbf4e2', fg: '#15140f', border: '#15140f' });
    if (pop) drawText(c, pop.text, cx - Math.round(measure(pop.text) / 2), sy + 14 - Math.round((0.6 - pop.t) * 10), pop.col, '#000');
    const sl = state === 'ticket' ? '' : `SONG ${song + 1}/${SET.length}${song === ENCORE ? ' - ENCORE' : ''}`;
    if (sl) drawText(c, sl, cx - Math.round(measure(sl) / 2), wy - 8, '#ffc46b', '#000');
  }

  function loop(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    update(dt); draw();
    const v = state === 'break' || state === 'end' ? 100 : Math.round(hype);
    if (v !== shown) { shown = v; fill.style.width = `${v}%`; meter.setAttribute('aria-valuenow', String(v)); }
    if (!R && (state === 'show' || state === 'encore')) hypeBtn.style.setProperty('--pulse', (1 - (beatNow() % 1)).toFixed(2));
    raf = requestAnimationFrame(loop);
  }

  // ───── input ─────
  const kd = (e: KeyboardEvent) => {
    if (document.querySelector('dialog[open]')) return;
    if (e.key === 'Escape') { e.preventDefault(); o.onExit(); return; }
    if (e.key === ' ' || e.key === 'Enter') {
      const tgt = e.target instanceof Element ? e.target : null;
      if (tgt?.closest('button') && !tgt.closest('.v-hype')) return; // let other buttons click normally
      e.preventDefault(); if (!e.repeat) hit();
    }
  };
  addEventListener('keydown', kd, true);
  cv.addEventListener('pointerdown', (e) => { e.preventDefault(); hit(); });
  root.querySelector('.v-hype')!.addEventListener('pointerdown', (e) => { e.preventDefault(); hit(); });
  root.querySelector('.v-hype')!.addEventListener('click', (e) => { if (!(e as PointerEvent).pointerType) hit(); });
  root.querySelector('.tk-go')!.addEventListener('click', () => { o.setSound(true); enter(); });
  root.querySelector('.tk-quiet')!.addEventListener('click', () => { o.setSound(false); enter(); });
  ticket.addEventListener('click', (e) => { if (e.target === ticket) enter(); });
  root.querySelector('.v-back')!.addEventListener('click', () => o.onExit());
  root.querySelector('.v-pass')!.addEventListener('click', () => o.onPass());
  addEventListener('resize', fit);

  fit();
  raf = requestAnimationFrame(loop);
  root.querySelector<HTMLButtonElement>('.tk-go')!.focus({ preventScroll: true });

  return {
    focus: () => root.querySelector<HTMLButtonElement>(state === 'ticket' ? '.tk-go' : '.v-hype')!.focus({ preventScroll: true }),
    destroy: () => {
      cancelAnimationFrame(raf);
      removeEventListener('keydown', kd, true);
      removeEventListener('resize', fit);
      music.stageStop();
      root.remove();
    },
  };
}
