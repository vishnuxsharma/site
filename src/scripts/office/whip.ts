// "Whip the Vote": an original mini-game for the Office TV.
// Rambo is the party whip. Herd the wandering MPs into the Aye lobby before the
// division bell. MPs drift and wander, and scatter away from the dog.
import { canvas } from './art';
import { drawText, measure } from './pixelfont';

const GW = 192, GH = 120;
const LOBBY = { x: 148, y: 30, w: 38, h: 60 };
const N = 7, TIME = 40;

type MP = { x: number; y: number; vx: number; vy: number; tie: string; in: boolean; t: number };

export function mountWhip(host: HTMLElement, sound: { blip: (f: number, d: number) => void; on: () => boolean }) {
  const [cv, c] = canvas(GW, GH);
  cv.className = 'whip-canvas';
  cv.tabIndex = 0;
  cv.setAttribute('aria-label', 'Whip the Vote: move Rambo with the arrow keys or by pointing, and herd the MPs into the Aye lobby on the right.');
  host.appendChild(cv);

  let best = 0;
  try { best = +(localStorage.getItem('vs-whip-best') || 0); } catch {}
  let state: 'title' | 'play' | 'won' | 'lost' = 'title';
  let left = TIME, t = 0, raf = 0, last = performance.now();
  const dog = { x: 30, y: 60, face: 1 };
  let target: { x: number; y: number } | null = null;
  const keys = new Set<string>();
  let mps: MP[] = [];
  const TIES = ['#c8312c', '#2f5fb3', '#e0a42a', '#3f8f5a', '#8a4bb5', '#d8662a', '#2a9bb0'];

  function reset() {
    mps = Array.from({ length: N }, (_, i) => ({
      x: 40 + Math.random() * 80, y: 16 + Math.random() * 90,
      vx: (Math.random() - .5) * 10, vy: (Math.random() - .5) * 10, tie: TIES[i % TIES.length], in: false, t: Math.random() * 6,
    }));
    dog.x = 20; dog.y = 60; left = TIME; target = null;
  }
  reset();

  function start() { reset(); state = 'play'; cv.focus(); if (sound.on()) sound.blip(660, .08); }

  const inLobby = (m: MP) => m.x > LOBBY.x + 3 && m.x < LOBBY.x + LOBBY.w - 3 && m.y > LOBBY.y + 3 && m.y < LOBBY.y + LOBBY.h - 3;

  function update(dt: number) {
    t += dt;
    if (state !== 'play') return;
    left -= dt;
    // dog
    let ax = 0, ay = 0;
    if (keys.has('ArrowLeft') || keys.has('a')) ax -= 1;
    if (keys.has('ArrowRight') || keys.has('d')) ax += 1;
    if (keys.has('ArrowUp') || keys.has('w')) ay -= 1;
    if (keys.has('ArrowDown') || keys.has('s')) ay += 1;
    if (!ax && !ay && target) { const dx = target.x - dog.x, dy = target.y - dog.y, d = Math.hypot(dx, dy); if (d > 2) { ax = dx / d; ay = dy / d; } }
    const l = Math.hypot(ax, ay) || 1;
    dog.x = Math.max(6, Math.min(GW - 6, dog.x + (ax / l) * 70 * dt));
    dog.y = Math.max(8, Math.min(GH - 4, dog.y + (ay / l) * 70 * dt));
    if (ax) dog.face = ax > 0 ? 1 : -1;
    // MPs
    for (const m of mps) {
      if (m.in) { m.vx *= .8; m.vy *= .8; continue; }
      m.t += dt;
      const dx = m.x - dog.x, dy = m.y - dog.y, d = Math.hypot(dx, dy);
      if (d < 30) { m.vx += (dx / d) * 160 * dt * (1 - d / 30) * 3; m.vy += (dy / d) * 160 * dt * (1 - d / 30) * 3; }
      m.vx += Math.cos(m.t * 1.7 + m.y) * 12 * dt; m.vy += Math.sin(m.t * 1.3 + m.x) * 12 * dt;
      m.vx += -6 * dt; // MPs drift toward the exit on the left, away from the vote
      const sp = Math.hypot(m.vx, m.vy), max = 46;
      if (sp > max) { m.vx = (m.vx / sp) * max; m.vy = (m.vy / sp) * max; }
      m.x += m.vx * dt; m.y += m.vy * dt;
      if (m.x < 4) { m.x = 4; m.vx = Math.abs(m.vx); }
      if (m.x > GW - 4) { m.x = GW - 4; m.vx = -Math.abs(m.vx); }
      if (m.y < 10) { m.y = 10; m.vy = Math.abs(m.vy); }
      if (m.y > GH - 3) { m.y = GH - 3; m.vy = -Math.abs(m.vy); }
      if (inLobby(m)) { m.in = true; if (sound.on()) sound.blip(880, .05); }
    }
    const n = mps.filter((m) => m.in).length;
    if (n === N) {
      state = 'won';
      const score = Math.round((TIME - left) * 10) / 10;
      if (!best || score < best) { best = score; try { localStorage.setItem('vs-whip-best', String(best)); } catch {} }
      if (sound.on()) { sound.blip(523, .1); setTimeout(() => sound.blip(784, .16), 110); }
    } else if (left <= 0) {
      left = 0; state = 'lost';
      if (sound.on()) sound.blip(196, .3);
    }
  }

  function person(m: MP) {
    const x = Math.round(m.x) - 2, y = Math.round(m.y) - 7;
    c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x, y + 7, 5, 1);
    c.fillStyle = '#c99b74'; c.fillRect(x + 1, y, 3, 2);        // head
    c.fillStyle = '#2b2f3a'; c.fillRect(x, y + 2, 5, 4);        // suit
    c.fillStyle = '#f2f0ea'; c.fillRect(x + 2, y + 2, 1, 1);    // shirt
    c.fillStyle = m.tie; c.fillRect(x + 2, y + 3, 1, 2);        // tie
    const step = m.in ? 0 : Math.floor(m.t * 8) % 2;
    c.fillStyle = '#1b1d24'; c.fillRect(x + 1, y + 6, 1, 1 + step); c.fillRect(x + 3, y + 6, 1, 2 - step);
  }

  function rambo() {
    const x = Math.round(dog.x) - 5, y = Math.round(dog.y) - 6;
    const f = (dx: number) => (dog.face > 0 ? dx : 9 - dx);
    const px = (dx: number, dy: number, col: string) => { c.fillStyle = col; c.fillRect(x + f(dx), y + dy, 1, 1); };
    c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(x + 1, y + 6, 9, 1);
    for (let i = 1; i < 7; i++) { px(i, 2, '#1d1b1f'); px(i, 3, '#1d1b1f'); }
    px(0, 1, '#1d1b1f'); px(1, 4, '#c98a4b'); px(2, 5, '#f2f0ea'); px(5, 5, '#f2f0ea');
    px(7, 1, '#1d1b1f'); px(8, 1, '#1d1b1f'); px(7, 2, '#f2f0ea'); px(8, 2, '#1d1b1f'); px(9, 2, '#0e0e0e');
    px(7, 3, '#f2f0ea'); px(8, 3, '#f2f0ea'); px(7, 0, '#1d1b1f'); px(8, 0, '#c98a4b'); px(6, 4, '#0b0b0b');
    const step = state === 'play' ? Math.floor(t * 10) % 2 : 0;
    px(2, 4 + step, '#c98a4b'); px(6, 4 + (1 - step), '#f2f0ea');
  }

  function center(text: string, y: number, col: string) { drawText(c, text, Math.round((GW - measure(text)) / 2), y, col, '#000'); }

  function draw() {
    // carpet of the Commons
    c.fillStyle = '#1e5a3f'; c.fillRect(0, 0, GW, GH);
    c.fillStyle = '#245f45'; for (let y = 0; y < GH; y += 4) c.fillRect(0, y, GW, 1);
    // benches
    c.fillStyle = '#163f2d'; for (let i = 0; i < 4; i++) { c.fillRect(20 + i * 30, 12, 22, 4); c.fillRect(20 + i * 30, GH - 16, 22, 4); }
    // the Aye lobby
    c.fillStyle = '#d9c38f'; c.fillRect(LOBBY.x, LOBBY.y, LOBBY.w, LOBBY.h);
    c.fillStyle = '#b89c62'; c.fillRect(LOBBY.x, LOBBY.y, LOBBY.w, 2); c.fillRect(LOBBY.x, LOBBY.y + LOBBY.h - 2, LOBBY.w, 2);
    c.fillStyle = '#8a6b3c'; c.fillRect(LOBBY.x, LOBBY.y, 2, 14); c.fillRect(LOBBY.x, LOBBY.y + LOBBY.h - 14, 2, 14);
    drawText(c, 'AYE', LOBBY.x + 13, LOBBY.y + 6, '#5a3d1c');
    // entities, sorted by y
    [...mps.map((m) => ({ y: m.y, d: () => person(m) })), { y: dog.y, d: rambo }].sort((a, b) => a.y - b.y).forEach((e) => e.d());
    // HUD
    const n = mps.filter((m) => m.in).length;
    c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(0, 0, GW, 9);
    drawText(c, `AYES ${n}/${N}`, 3, 2, '#ffe6b0');
    const tl = `BELL ${Math.ceil(left)}S`;
    drawText(c, tl, GW - measure(tl) - 3, 2, left < 10 ? '#ff8a7a' : '#ffe6b0');
    if (state !== 'play') {
      c.fillStyle = 'rgba(8,10,20,.7)'; c.fillRect(0, 0, GW, GH);
      if (state === 'title') {
        center('WHIP THE VOTE', 30, '#ffc46b');
        center('YOU ARE RAMBO, PARTY WHIP.', 48, '#f2f0ea');
        center('HERD ALL 7 MPS INTO THE', 58, '#f2f0ea');
        center('AYE LOBBY BEFORE THE BELL.', 66, '#f2f0ea');
        center('ARROWS / WASD OR POINT', 82, '#9fb4e8');
        if (Math.floor(t * 2) % 2) center('PRESS ENTER OR TAP', 98, '#ffc46b');
      } else {
        center(state === 'won' ? 'MOTION CARRIED' : 'MOTION DEFEATED', 34, state === 'won' ? '#8fe3a8' : '#ff8a7a');
        if (state === 'won') center(`ALL AYES IN ${(TIME - left).toFixed(1)}S`, 52, '#f2f0ea');
        else center(`${n} OF ${N} MADE IT. THE WHIP IS DISPLEASED.`, 52, '#f2f0ea');
        if (best) center(`RECORD: ${best.toFixed(1)}S`, 66, '#ffc46b');
        if (Math.floor(t * 2) % 2) center('ENTER OR TAP TO PLAY AGAIN', 90, '#ffc46b');
      }
    }
  }

  function loop(now: number) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    update(dt); draw();
    raf = requestAnimationFrame(loop);
  }
  raf = requestAnimationFrame(loop);

  const MOVE = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd'];
  const kd = (e: KeyboardEvent) => {
    if (document.activeElement !== cv) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (MOVE.includes(k)) { keys.add(k); target = null; e.preventDefault(); }
    if ((k === 'Enter' || k === ' ') && state !== 'play') { e.preventDefault(); start(); }
  };
  const ku = (e: KeyboardEvent) => keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
  addEventListener('keydown', kd);
  addEventListener('keyup', ku);
  const pos = (e: PointerEvent) => { const r = cv.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * GW, y: ((e.clientY - r.top) / r.height) * GH }; };
  cv.addEventListener('pointerdown', (e) => { cv.focus(); if (state !== 'play') { start(); return; } target = pos(e); cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', (e) => { if (state === 'play' && (e.buttons || e.pointerType === 'mouse')) target = pos(e); });

  return () => { cancelAnimationFrame(raf); removeEventListener('keydown', kd); removeEventListener('keyup', ku); cv.remove(); };
}
