// The Office: a small top-down engine written from scratch.
// World renders at 352×240 into an offscreen canvas; a camera crops it to the screen,
// following the player when the screen is too small to show the whole room crisply.
import { W, H, T, THINGS, START, buildSolid, findPath, nearestOpen, type Thing, type Dir } from './world';
import { buildBackground, buildSprites, buildLighting, buildGlow, canvas, rect, type Sprite } from './art';
import { buildPlayer } from './sprite';
import { panel, type Profile } from './panels';
import { Dog } from './dog';
import { drawText, label, measure } from './pixelfont';
import * as music from './music';
import { mountBox } from './box';
import { mountVenue } from './concert';
import { url } from '../url';
import { track } from '../track';
import { ACT_TITLES, certificateHTML, certificatePNG, encode, newBillNumber, type Assent } from '../certificate';

const profile: Profile = JSON.parse(document.getElementById('profile-data')!.textContent!);

const $ = <E extends HTMLElement>(s: string) => document.querySelector<E>(s)!;
const stage = $<HTMLCanvasElement>('#stage');
const wrap = $<HTMLDivElement>('#stage-wrap');
const prompt = $<HTMLButtonElement>('#prompt');
const dlg = $<HTMLDialogElement>('#panel');
const intro = $<HTMLDivElement>('#intro');
const nowPlaying = $<HTMLDivElement>('#now-playing');
const ctx = stage.getContext('2d')!;
const [world, wctx] = canvas(W, H);

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
// Sound starts off: nobody should get a surprise band in an open-plan office.
let soundOn = false;
try { soundOn = localStorage.getItem('vs-sound') === 'on'; } catch {}

// ───────────── World state ─────────────
const solid = buildSolid();
const frames = buildPlayer();
const dog = new Dog(solid);
let bg: HTMLCanvasElement;
let sprites: Sprite[] = [];
let darkness: HTMLCanvasElement;
let glow: HTMLCanvasElement;

const player = {
  x: START[0] * T + 8,
  y: START[1] * T + 12,
  dir: 'up' as Dir,
  anim: 0,
  moving: false,
  path: [] as [number, number][],
  pending: null as Target | null,
  dustT: 0,
};

type Target = { kind: 'thing'; t: Thing } | { kind: 'dog' };
const keys = new Set<string>();
let near: Target | null = null;
let hover: Target | null = null;
let paused = true;
let bubble: { text: string; t: number } | null = null;
const said = new Set<string>();
const dust: { x: number; y: number; t: number }[] = [];

// camera
const cam = { x: 0, y: 0, w: W, h: H, s: 3 };

// ───────────── Assets ─────────────
function load(src: string) {
  return new Promise<HTMLImageElement | undefined>((res) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = () => res(undefined);
    i.src = src;
  });
}

async function init() {
  const [mirror, logo] = await Promise.all([load(url('/media/mirror.webp')), load(url('/media/refill-logo.png'))]);
  bg = buildBackground({ mirror, logo });
  // nameplate on the desk, in the Office's own pixel type
  const bctx = bg.getContext('2d')!;
  bctx.imageSmoothingEnabled = false;
  sprites = buildSprites();
  const desk = sprites.find((s) => s.base === 7 * T);
  if (desk) {
    const dc = desk.cv.getContext('2d')!;
    const w = desk.cv.width;
    dc.fillStyle = '#c9a24a'; dc.fillRect(w / 2 - 9, 16, 18, 7);
    dc.fillStyle = '#8a6a22'; dc.fillRect(w / 2 - 9, 22, 18, 1);
    drawText(dc, 'VS', w / 2 - 3, 17, '#3a2a10');
  }
  darkness = buildLighting();
  glow = buildGlow();
  fit();
  requestAnimationFrame(loop);

  const hash = location.hash.slice(1);
  if (hash === 'dog') { hideIntro(); openDog(); return; }
  if (hash === 'venue') { hideIntro(); enterVenue(); return; }
  const t = THINGS.find((x) => x.id === hash || x.panel === hash);
  if (t) { hideIntro(); teleportTo(t); openThing(t); }
}

// ───────────── Layout + camera ─────────────
function fit() {
  // Fill the whole window: scale so the room covers the screen, and let the camera
  // follow the player across whatever does not fit.
  const vw = innerWidth, vh = innerHeight;
  const cover = Math.max(vw / W, vh / H);
  cam.s = Math.max(2, cover);
  cam.w = Math.min(W, Math.ceil(vw / cam.s));
  cam.h = Math.min(H, Math.ceil(vh / cam.s));
  stage.width = cam.w;
  stage.height = cam.h;
  ctx.imageSmoothingEnabled = false;
  stage.style.width = `${cam.w * cam.s}px`;
  stage.style.height = `${cam.h * cam.s}px`;
  snapCamera();
}
addEventListener('resize', fit);

function camTarget() {
  return {
    x: Math.max(0, Math.min(W - cam.w, player.x - cam.w / 2)),
    y: Math.max(0, Math.min(H - cam.h, player.y - 10 - cam.h / 2)),
  };
}
function snapCamera() { const t = camTarget(); cam.x = t.x; cam.y = t.y; }

// ───────────── Movement ─────────────
const tileOf = (x: number, y: number): [number, number] => [Math.floor(x / T), Math.floor(y / T)];

function blocked(x: number, y: number) {
  for (const [dx, dy] of [[-4, -5], [3, -5], [-4, -1], [3, -1]]) {
    const [tx, ty] = tileOf(x + dx, y + dy);
    if (solid[ty]?.[tx] !== false) return true;
  }
  return false;
}

function walkTo(target: Target | null, tile?: [number, number]) {
  let goal: [number, number];
  if (target?.kind === 'thing') goal = target.t.spot;
  else if (target?.kind === 'dog') {
    const [cx, cy] = dog.tile;
    goal = [[cx - 1, cy], [cx + 1, cy], [cx, cy + 1], [cx, cy - 1]].find(([x, y]) => solid[y]?.[x] === false) as [number, number] || dog.tile;
  } else goal = tile!;
  const path = findPath(solid, tileOf(player.x, player.y), goal);
  if (!path) return;
  player.path = path;
  player.pending = target;
  if (path.length === 0 && target) arrive();
}

function teleportTo(t: Thing) {
  player.x = t.spot[0] * T + 8;
  player.y = t.spot[1] * T + 12;
  player.dir = t.face;
  snapCamera();
}

function arrive() {
  const t = player.pending;
  player.pending = null;
  if (!t) return;
  if (t.kind === 'thing') { player.dir = t.t.face; openThing(t.t); }
  else openDog();
}

function say(text: string) {
  bubble = { text, t: 0 };
}

function update(dt: number) {
  dog.update(dt, player, reduced);
  dust.forEach((d) => (d.t += dt));
  while (dust.length && dust[0].t > 0.5) dust.shift();
  if (bubble) { bubble.t += dt; if (bubble.t > 2.6) bubble = null; }

  if (paused) { player.moving = false; return; }
  const speed = 68;
  let vx = 0, vy = 0;
  if (keys.has('ArrowLeft') || keys.has('a')) vx -= 1;
  if (keys.has('ArrowRight') || keys.has('d')) vx += 1;
  if (keys.has('ArrowUp') || keys.has('w')) vy -= 1;
  if (keys.has('ArrowDown') || keys.has('s')) vy += 1;

  if (vx || vy) {
    player.path = [];
    player.pending = null;
    const len = Math.hypot(vx, vy);
    vx = (vx / len) * speed * dt;
    vy = (vy / len) * speed * dt;
    player.dir = Math.abs(vx) > Math.abs(vy) ? (vx < 0 ? 'left' : 'right') : vy < 0 ? 'up' : 'down';
    if (!blocked(player.x + vx, player.y)) player.x += vx;
    if (!blocked(player.x, player.y + vy)) player.y += vy;
    player.moving = true;
  } else if (player.path.length) {
    const [tx, ty] = player.path[0];
    const gx = tx * T + 8, gy = ty * T + 12;
    const dx = gx - player.x, dy = gy - player.y;
    const d = Math.hypot(dx, dy), step = speed * dt;
    if (d <= step) {
      player.x = gx; player.y = gy;
      player.path.shift();
      if (!player.path.length) arrive();
    } else {
      player.x += (dx / d) * step;
      player.y += (dy / d) * step;
      player.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
    }
    player.moving = true;
  } else player.moving = false;

  if (player.moving) {
    player.anim += dt;
    player.dustT += dt;
    if (player.dustT > 0.22 && !reduced) { player.dustT = 0; dust.push({ x: player.x + (Math.random() * 4 - 2), y: player.y - 1, t: 0 }); }
  }

  // nearest interactable (furniture or the dog)
  let best: Target | null = null, bd = 22;
  for (const t of THINGS) {
    const d = Math.hypot(t.spot[0] * T + 8 - player.x, t.spot[1] * T + 12 - player.y);
    if (d < bd) { bd = d; best = { kind: 'thing', t }; }
  }
  if (Math.hypot(dog.x - player.x, dog.y - player.y) < 20) best = { kind: 'dog' };
  if (key(best) !== key(near)) {
    near = best;
    if (near) {
      prompt.hidden = false;
      prompt.querySelector('.p-label')!.textContent = near.kind === 'dog' ? 'Pet Rambo' : near.t.label;
      if (soundOn) music.blip(880, 0.04);
      if (near.kind === 'thing' && !said.has(near.t.id)) { said.add(near.t.id); say(near.t.quip); }
    } else prompt.hidden = true;
  }
}
const key = (t: Target | null) => (t ? (t.kind === 'dog' ? 'dog' : t.t.id) : '');

// ───────────── Rendering ─────────────
let time = 0;
const stars = Array.from({ length: 10 }, (_, i) => [150 + ((i * 37) % 52), 8 + ((i * 13) % 18)]);
const c = wctx;

function drawPlayer() {
  const f = frames[player.dir];
  const i = player.moving ? 1 + (Math.floor(player.anim * 8) % 2) : 0;
  const x = Math.round(player.x - 6), y = Math.round(player.y - 20);
  c.fillStyle = 'rgba(0,0,0,.35)';
  c.fillRect(x + 2, y + 18, 8, 3);
  c.fillRect(x + 1, y + 19, 10, 1);
  c.drawImage(f[i], x, y);
  // blink every few seconds when facing the camera or sideways
  const blink = !reduced && time % 3.7 < 0.12;
  if (blink && player.dir === 'down') { rect(c, x + 3, y + 5, 1, 1, '#b07a53'); rect(c, x + 8, y + 5, 1, 1, '#b07a53'); }
  if (blink && player.dir === 'left') rect(c, x + 3, y + 5, 1, 1, '#b07a53');
  if (blink && player.dir === 'right') rect(c, x + 8, y + 5, 1, 1, '#b07a53');
}

function animated() {
  if (!reduced) for (const [sx, sy] of stars) {
    const a = 0.5 + 0.5 * Math.sin(time * 2 + sx);
    c.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`;
    c.fillRect(sx, sy, 1, 1);
  }
  const sy = 10 + (reduced ? 4 : Math.round(4 + 4 * Math.sin(time * 1.3)));
  c.fillStyle = 'rgba(235,235,235,.6)';
  c.fillRect(26, 6, 1, sy - 6);
  rect(c, 25, sy, 3, 2, '#111');
  rect(c, 24, sy, 1, 1, '#111'); rect(c, 28, sy, 1, 1, '#111');
  rect(c, 24, sy + 2, 1, 1, '#111'); rect(c, 28, sy + 2, 1, 1, '#111');
  const tvc = ['#22324e', '#263a5c', '#1f2d47', '#2b3f66'][Math.floor(time * 3) % 4];
  rect(c, T + 15, 9 * T - 4, 2, 3 * T - 2, reduced ? '#22324e' : tvc);
  // footstep dust
  for (const d of dust) {
    const k = d.t / 0.5;
    c.fillStyle = `rgba(210,190,160,${(0.5 * (1 - k)).toFixed(2)})`;
    c.fillRect(Math.round(d.x - k * 2), Math.round(d.y - k * 2), 1, 1);
    c.fillRect(Math.round(d.x + k * 2), Math.round(d.y - k * 2), 1, 1);
  }
}

function animatedOnSprites() {
  const rx = 20 * T + 8, ry = 5 * T + 4;
  if (music.isPlaying()) {
    rect(c, rx - 5, ry - 5, 10, 10, '#0c0c0c');
    rect(c, rx - 4, ry - 6, 8, 12, '#0c0c0c');
    rect(c, rx - 1, ry - 1, 2, 2, '#e9c46a');
    const a = time * 4;
    rect(c, Math.round(rx + Math.cos(a) * 3), Math.round(ry + Math.sin(a) * 3), 1, 1, '#777');
    rect(c, rx + 5, ry - 6, 1, 8, '#bbb');
    if (!reduced) for (let i = 0; i < 3; i++) {
      const t = (time * 0.6 + i / 3) % 1;
      drawText(c, '*', rx - 14 - i * 4 + Math.round(Math.sin(time * 3 + i) * 2), Math.round(ry - 8 - t * 20), `rgba(255,214,150,${(1 - t).toFixed(2)})`);
    }
  } else {
    rect(c, rx - 4, ry - 4, 8, 8, '#151515');
    rect(c, rx - 1, ry - 1, 2, 2, '#c9a24a');
    rect(c, rx + 5, ry - 6, 1, 6, '#bbb');
  }
  if (!reduced) for (let i = 0; i < 3; i++) {
    const t = (time * 0.5 + i / 3) % 1;
    const x = 20 * T + 6 + Math.round(Math.sin(time * 2 + i) * 1.5) + i;
    rect(c, x, Math.round(10 * T - 4 - t * 14), 1, 2, `rgba(230,230,230,${(0.5 * (1 - t)).toFixed(2)})`);
  }
}

function brackets(r: { x: number; y: number; w: number; h: number }, col: string) {
  const { x, y, w, h } = r;
  const k = 4 + (reduced ? 0 : Math.round(Math.sin(time * 5)));
  c.fillStyle = col;
  for (const [cx, cy, sx, sy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) {
    c.fillRect(sx > 0 ? cx - 1 : cx - k + 1, cy - (sy > 0 ? 1 : 0), k, 1);
    c.fillRect(cx - (sx > 0 ? 1 : 0), sy > 0 ? cy - 1 : cy - k + 1, 1, k);
  }
}
const dogRect = () => ({ x: Math.round(dog.x - 8), y: Math.round(dog.y - 12), w: 16, h: 14 });
const rectOf = (t: Target) => (t.kind === 'dog' ? dogRect() : t.t.hit);

function render() {
  c.drawImage(bg, 0, 0);
  animated();
  const list: { base: number; draw: () => void }[] = sprites.map((s) => ({ base: s.base, draw: () => c.drawImage(s.cv, s.x, s.y) }));
  list.push({ base: player.y, draw: drawPlayer });
  list.push({ base: dog.base, draw: () => dog.draw(c, time, (t, x, y, col) => drawText(c, t, x, y, col)) });
  list.sort((a, b) => a.base - b.base).forEach((d) => d.draw());
  animatedOnSprites();

  c.drawImage(darkness, 0, 0);
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = reduced ? 1 : 0.92 + 0.08 * Math.sin(time * 7) * Math.sin(time * 3.1);
  c.drawImage(glow, 0, 0);
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';

  // UI in world space, drawn above the lighting so it stays readable
  if (hover && key(hover) !== key(near)) brackets(rectOf(hover), 'rgba(255,255,255,.55)');
  if (near) {
    const r = rectOf(near);
    brackets(r, '#ffc46b');
    const text = near.kind === 'dog' ? 'RAMBO ♥' : near.t.label;
    const top = Math.max(12, r.y - 2);
    const cx = Math.max(measure(text) / 2 + 4, Math.min(W - measure(text) / 2 - 4, r.x + r.w / 2));
    label(c, text, cx, top);
  }
  if (bubble && !dlg.open) {
    const pop = Math.min(1, bubble.t * 8);
    if (pop > 0.3) {
      const cx = Math.max(measure(bubble.text) / 2 + 4, Math.min(W - measure(bubble.text) / 2 - 4, player.x));
      label(c, bubble.text, cx, Math.round(player.y - 22 - (1 - pop) * 3), { bg: '#fbf4e2', fg: '#15140f', border: '#15140f' });
    }
  }

  // camera
  const tgt = camTarget();
  cam.x += (tgt.x - cam.x) * (reduced ? 1 : 0.12);
  cam.y += (tgt.y - cam.y) * (reduced ? 1 : 0.12);
  ctx.drawImage(world, Math.round(cam.x), Math.round(cam.y), cam.w, cam.h, 0, 0, cam.w, cam.h);
}

let last = performance.now();
function loop(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  time += dt;
  update(dt);
  render();
  requestAnimationFrame(loop);
}

// ───────────── Input ─────────────
const KEYMAP: Record<string, string> = { W: 'w', A: 'a', S: 's', D: 'd' };
const MOVE = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd'];
addEventListener('keydown', (e) => {
  if (dlg.open || venue) return;
  const k = KEYMAP[e.key] || e.key;
  if (!intro.hidden && (['Enter', ' '].includes(k) || MOVE.includes(k))) hideIntro();
  if ((e.target as HTMLElement).closest('input, textarea, select, button, a')) return;
  if (MOVE.includes(k)) { keys.add(k); e.preventDefault(); }
  else if ((k === 'e' || k === 'E' || k === 'Enter' || k === ' ') && near && !paused) {
    e.preventDefault();
    if (near.kind === 'dog') openDog(); else { player.dir = near.t.face; openThing(near.t); }
  }
});
addEventListener('keyup', (e) => keys.delete(KEYMAP[e.key] || e.key));
addEventListener('blur', () => keys.clear());

function toBase(e: PointerEvent): [number, number] {
  const r = stage.getBoundingClientRect();
  return [((e.clientX - r.left) / r.width) * cam.w + cam.x, ((e.clientY - r.top) / r.height) * cam.h + cam.y];
}
function targetAt(x: number, y: number): Target | null {
  const cr = dogRect();
  if (x >= cr.x - 2 && x <= cr.x + cr.w + 2 && y >= cr.y - 2 && y <= cr.y + cr.h + 2) return { kind: 'dog' };
  const hits = THINGS.filter((t) => x >= t.hit.x && x <= t.hit.x + t.hit.w && y >= t.hit.y && y <= t.hit.y + t.hit.h);
  const t = hits.sort((a, b) => a.hit.w * a.hit.h - b.hit.w * b.hit.h)[0];
  return t ? { kind: 'thing', t } : null;
}
stage.addEventListener('pointerdown', (e) => {
  if (!intro.hidden) hideIntro();
  if (paused) return;
  const [x, y] = toBase(e);
  const t = targetAt(x, y);
  if (t) {
    if (soundOn) music.blip(520, 0.05);
    walkTo(t);
  } else {
    const [tx, ty] = tileOf(x, y);
    walkTo(null, solid[ty]?.[tx] === false ? [tx, ty] : nearestOpen(solid, tx, ty));
  }
});
stage.addEventListener('pointermove', (e) => {
  const [x, y] = toBase(e);
  hover = targetAt(x, y);
  stage.style.cursor = hover ? 'pointer' : 'default';
});
stage.addEventListener('pointerleave', () => { hover = null; });
prompt.addEventListener('click', () => {
  if (!near) return;
  if (near.kind === 'dog') openDog(); else { player.dir = near.t.face; openThing(near.t); }
});

// ───────────── Intro ─────────────
function hideIntro() {
  if (intro.hidden) return;
  intro.hidden = true;
  paused = false;
  stage.focus({ preventScroll: true });
  setTimeout(() => say('LATE NIGHT AGAIN.'), 400);
}
$('#intro-start').addEventListener('click', hideIntro);

// ───────────── Room directory ─────────────
const dir = $<HTMLDivElement>('#directory');
const seen = new Set<string>();
const TOTAL = THINGS.length + 1;
dir.innerHTML = THINGS.map((t) => `<button type="button" data-id="${t.id}"><span class="dot"></span>${t.label}</button>`).join('')
  + `<button type="button" data-id="dog"><span class="dot"></span>Rambo (the dog)</button>`;
$('#seen-count').textContent = `0/${TOTAL}`;
dir.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-id]');
  if (!b) return;
  hideIntro();
  $('#menu-toggle').setAttribute('aria-expanded', 'false');
  dir.classList.remove('open');
  if (b.dataset.id === 'dog') { if (reduced) openDog(); else walkTo({ kind: 'dog' }); return; }
  const t = THINGS.find((x) => x.id === b.dataset.id)!;
  if (reduced) { teleportTo(t); openThing(t); } else walkTo({ kind: 'thing', t });
});
$('#menu-toggle').addEventListener('click', (e) => {
  const open = dir.classList.toggle('open');
  (e.currentTarget as HTMLElement).setAttribute('aria-expanded', String(open));
});

// ───────────── Sound ─────────────
const soundBtn = $<HTMLButtonElement>('#sound');
function syncSound() {
  soundBtn.setAttribute('aria-pressed', String(soundOn));
  soundBtn.querySelector('span')!.textContent = soundOn ? 'Sound on' : 'Sound off';
}
function setSound(on: boolean) {
  soundOn = on;
  try { localStorage.setItem('vs-sound', soundOn ? 'on' : 'off'); } catch {}
  if (!soundOn) { music.stop(); syncMusic(); }
  syncSound();
}
soundBtn.addEventListener('click', () => setSound(!soundOn));
syncSound();

function syncMusic() {
  const on = music.isPlaying();
  nowPlaying.hidden = !on;
  dlg.querySelectorAll<HTMLButtonElement>('[data-action="music"]').forEach((b) => (b.textContent = on ? '■ Stop the record' : '▶ Play the house loop'));
}
$('#np-stop').addEventListener('click', () => { music.stop(); syncMusic(); });

// ───────────── True full screen ─────────────
const fsBtn = document.querySelector<HTMLButtonElement>('#fullscreen');
function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen?.();
  else document.documentElement.requestFullscreen?.().catch(() => {});
}
fsBtn?.addEventListener('click', toggleFullscreen);
if (!document.documentElement.requestFullscreen && fsBtn) fsBtn.hidden = true;
addEventListener('keydown', (e) => { if ((e.key === 'f' || e.key === 'F') && !dlg.open && !(e.target as HTMLElement).closest('input, textarea')) toggleFullscreen(); });
document.addEventListener('fullscreenchange', () => { fsBtn?.setAttribute('aria-pressed', String(!!document.fullscreenElement)); setTimeout(fit, 50); });

// ───────────── Panels ─────────────
const dlgBody = $<HTMLDivElement>('#panel-body');
const dlgTitle = $<HTMLHeadingElement>('#panel-title');
const dlgKicker = $<HTMLParagraphElement>('#panel-kicker');

function markSeen(id: string) {
  seen.add(id);
  dir.querySelector(`[data-id="${id}"]`)?.classList.add('seen');
  $('#seen-count').textContent = `${seen.size}/${TOTAL}`;
  if (seen.size === TOTAL) setTimeout(() => say('EVERYTHING. SEEN. ♥'), 600);
}

function showPanel(id: string, panelId: string) {
  const p = panel(panelId, profile);
  dlgKicker.textContent = p.kicker;
  dlgTitle.innerHTML = p.title;
  dlgBody.innerHTML = p.html;
  dlg.dataset.panel = panelId;
  paused = true;
  keys.clear();
  if (soundOn) music.blip(740, 0.06);
  bubble = null;
  if (!dlg.open) dlg.showModal();
  dlgBody.scrollTop = 0;
  markSeen(id);
  track(`office/${id}`);
  history.replaceState(null, '', `#${id}`);
  if (panelId === 'bill') wireBill();
  if (panelId === 'records') syncMusic();
  if (panelId === 'screen') {
    const host = dlgBody.querySelector<HTMLElement>('[data-game="box"]');
    if (host) unmountGame = mountBox(host, { blip: (f, d) => music.blip(f, d), on: () => soundOn });
  }
}
function openThing(t: Thing) { if (t.id === 'door') enterVenue(); else showPanel(t.id, t.panel); }

// ───────────── Out the door: the venue ─────────────
let venue: ReturnType<typeof mountVenue> | null = null;
function enterVenue() {
  if (venue) return;
  paused = true; keys.clear(); prompt.hidden = true; near = null;
  music.stop(); syncMusic();
  document.body.classList.add('in-venue');
  venue = mountVenue(document.body, {
    frames, reduced, sound: () => soundOn, setSound,
    onExit: exitVenue,
    onPass: () => showPanel('door', 'door'),
  });
  markSeen('door');
  track('office/venue');
  history.replaceState(null, '', '#venue');
}
function exitVenue() {
  if (!venue) return;
  venue.destroy(); venue = null;
  document.body.classList.remove('in-venue');
  const door = THINGS.find((x) => x.id === 'door')!;
  teleportTo(door); player.dir = 'up';
  paused = false;
  history.replaceState(null, '', location.pathname);
  stage.focus({ preventScroll: true });
  setTimeout(() => say('WHAT A NIGHT.'), 300);
}
function openDog() {
  dog.pet();
  if (soundOn) { music.woof(); setTimeout(() => music.pant(1.4), 420); }
  setTimeout(() => showPanel('dog', 'dog'), reduced ? 0 : 650);
}

let unmountGame: (() => void) | null = null;
dlg.addEventListener('close', () => {
  unmountGame?.(); unmountGame = null;
  paused = !!venue;
  history.replaceState(null, '', venue ? '#venue' : location.pathname);
  if (venue) venue.focus(); else stage.focus({ preventScroll: true });
});
$('#panel-close').addEventListener('click', () => dlg.close());
dlg.addEventListener('click', (e) => {
  if (e.target === dlg) dlg.close();
  const target = e.target as HTMLElement;
  const tr = target.closest<HTMLElement>('[data-track]');
  if (tr) track(tr.dataset.track!);
  if (target.closest('[data-action="music"]')) {
    if (!soundOn) { soundOn = true; syncSound(); }
    music.toggle();
    syncMusic();
  }
  const play = target.closest<HTMLElement>('[data-play]');
  if (play) {
    const id = play.dataset.play!;
    if (!/^[A-Za-z0-9]{22}$/.test(id)) return;
    music.stop(); syncMusic();
    const deck = dlgBody.querySelector<HTMLElement>('.deck')!;
    deck.innerHTML = `<iframe title="Spotify player" src="https://open.spotify.com/embed/track/${id}?utm_source=generator&theme=0" width="100%" height="80" frameborder="0" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe>`;
    dlgBody.querySelectorAll('[data-play]').forEach((b) => b.toggleAttribute('aria-current', b === play));
    const label = dlgBody.querySelector<HTMLElement>('.disc-label');
    const cover = play.dataset.cover;
    if (label) label.style.backgroundImage = cover && /^https:\/\/[a-z0-9.-]+\.spotifycdn\.com\//.test(cover) ? `url("${cover}")` : '';
    dlgBody.querySelector('.turntable')?.classList.add('spinning');
    track(`spotify/${id}`);
  }
  if (target.closest('[data-action="pet"]')) {
    dlg.close();
    dog.pet();
    if (soundOn) music.pant(1.4);
  }
});

// ───────────── Sign the Bill ─────────────
function wireBill() {
  const form = dlgBody.querySelector<HTMLFormElement>('.billform')!;
  const out = dlgBody.querySelector<HTMLDivElement>('.assent')!;
  const sel = form.querySelector<HTMLSelectElement>('select[name="t"]')!;
  const custom = form.querySelector<HTMLLabelElement>('.custom')!;
  sel.addEventListener('change', () => { custom.hidden = sel.value !== '__custom'; });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    let title = String(fd.get('t'));
    if (title === '__custom') {
      title = String(fd.get('tc') || '').trim() || ACT_TITLES[0];
      if (!/^an act/i.test(title)) title = `An Act to ${title.replace(/^to\s+/i, '')}`;
    }
    const a: Assent = {
      t: title,
      n: String(fd.get('n') || '').trim().slice(0, 60) || 'A Distinguished Visitor',
      o: String(fd.get('o') || '').trim().slice(0, 80),
      m: String(fd.get('m') || '').trim().slice(0, 280),
      d: new Date().toISOString(),
      b: newBillNumber(),
    };
    const link = `${location.origin}${url('/assent/')}#${encode(a)}`;
    const subject = `Royal Assent: ${a.t}`;
    const body = `Hi Vishnu,\n\nI signed a bill at your desk: “${a.t}”.${a.m ? `\n\nClause 1: ${a.m}` : ''}\n\nCertificate: ${link}\n\n${a.n}${a.o ? `, ${a.o}` : ''}`;
    out.innerHTML = `${certificateHTML(a)}
      <div class="assent-actions">
        <a class="btn primary" href="mailto:${profile.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}">Send it to Vishnu ✉</a>
        <button class="btn" type="button" data-copy>Copy link</button>
        <button class="btn" type="button" data-png>Download PNG</button>
        <button class="btn ghost" type="button" data-again>Draft another</button>
      </div>`;
    form.hidden = true;
    out.hidden = false;
    if (soundOn) { music.blip(523, 0.08); setTimeout(() => music.blip(784, 0.12), 90); }
    out.querySelector('[data-copy]')!.addEventListener('click', async (ev) => {
      const b = ev.currentTarget as HTMLButtonElement;
      try { await navigator.clipboard.writeText(link); b.textContent = 'Copied ✓'; } catch { window.prompt('Copy this link:', link); }
    });
    out.querySelector('[data-png]')!.addEventListener('click', async () => {
      const blob = await certificatePNG(a);
      if (!blob) return;
      const u = URL.createObjectURL(blob);
      const l = document.createElement('a');
      l.href = u; l.download = `royal-assent-${a.b}.png`; l.click();
      setTimeout(() => URL.revokeObjectURL(u), 2000);
    });
    out.querySelector('[data-again]')!.addEventListener('click', () => { form.hidden = false; out.hidden = true; });
  });
}

init();
