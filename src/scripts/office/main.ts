// The Office: a tiny top-down engine. Walk with keys or taps, interact with E / Enter / tap.
import { W, H, T, THINGS, START, buildSolid, findPath, nearestOpen, type Thing, type Dir } from './world';
import { buildBackground, buildSprites, buildLighting, buildGlow, rect, type Sprite } from './art';
import { buildPlayer } from './sprite';
import { panel, type Profile } from './panels';
import * as music from './music';
import { url } from '../url';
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
stage.width = W;
stage.height = H;
ctx.imageSmoothingEnabled = false;

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let soundOn = true;
try { soundOn = localStorage.getItem('vs-sound') !== 'off'; } catch {}

// ───────────── World state ─────────────
const solid = buildSolid();
const frames = buildPlayer();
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
  pending: null as Thing | null,
};

const keys = new Set<string>();
let near: Thing | null = null;
let hover: Thing | null = null;
let paused = true;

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
  sprites = buildSprites();
  darkness = buildLighting();
  glow = buildGlow();
  fit();
  requestAnimationFrame(loop);

  const hash = location.hash.slice(1);
  const t = THINGS.find((x) => x.id === hash || x.panel === hash);
  if (t) { hideIntro(); teleportTo(t); openPanel(t); }
}

// ───────────── Layout ─────────────
function fit() {
  const r = wrap.getBoundingClientRect();
  let s = Math.min(r.width / W, r.height / H);
  s = s >= 2 ? Math.floor(s) : Math.max(1, Math.floor(s * 4) / 4);
  stage.style.width = `${W * s}px`;
  stage.style.height = `${H * s}px`;
}
addEventListener('resize', fit);

// ───────────── Movement ─────────────
const tileOf = (x: number, y: number): [number, number] => [Math.floor(x / T), Math.floor(y / T)];

function blocked(x: number, y: number) {
  // feet box: 8 wide, 5 tall, bottom at y
  for (const [dx, dy] of [[-4, -5], [3, -5], [-4, -1], [3, -1]]) {
    const [tx, ty] = tileOf(x + dx, y + dy);
    if (solid[ty]?.[tx] !== false) return true;
  }
  return false;
}

function walkTo(t: Thing | null, tile?: [number, number]) {
  const goal = t ? t.spot : tile!;
  const from = tileOf(player.x, player.y);
  const path = findPath(solid, from, goal);
  if (!path) return;
  player.path = path;
  player.pending = t;
  if (path.length === 0 && t) arrive();
}

function teleportTo(t: Thing) {
  player.x = t.spot[0] * T + 8;
  player.y = t.spot[1] * T + 12;
  player.dir = t.face;
}

function arrive() {
  const t = player.pending;
  player.pending = null;
  if (!t) return;
  player.dir = t.face;
  openPanel(t);
}

function update(dt: number) {
  if (paused) { player.moving = false; return; }
  const speed = 66;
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
    const d = Math.hypot(dx, dy);
    const step = speed * dt;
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
  } else {
    player.moving = false;
  }
  player.anim += player.moving ? dt : 0;

  // nearest interactable
  let best: Thing | null = null, bd = 22;
  for (const t of THINGS) {
    const d = Math.hypot(t.spot[0] * T + 8 - player.x, t.spot[1] * T + 12 - player.y);
    if (d < bd) { bd = d; best = t; }
  }
  if (best !== near) {
    near = best;
    if (near) {
      prompt.hidden = false;
      prompt.querySelector('.p-label')!.textContent = near.label;
      if (soundOn) music.blip(880, 0.04);
    } else prompt.hidden = true;
  }
}

// ───────────── Rendering ─────────────
let time = 0;
const stars = Array.from({ length: 10 }, (_, i) => [150 + ((i * 37) % 52), 8 + ((i * 13) % 18)]);

function drawPlayer() {
  const f = frames[player.dir];
  const i = player.moving ? 1 + (Math.floor(player.anim * 8) % 2) : 0;
  const x = Math.round(player.x - 6), y = Math.round(player.y - 20);
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.fillRect(x + 2, y + 18, 8, 3);
  ctx.fillRect(x + 1, y + 19, 10, 1);
  ctx.drawImage(f[i], x, y);
}

function animated() {
  // twinkling stars in the window
  if (!reduced) for (const [sx, sy] of stars) {
    const a = 0.5 + 0.5 * Math.sin(time * 2 + sx);
    ctx.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`;
    ctx.fillRect(sx, sy, 1, 1);
  }
  // spider bobbing on its thread
  const sy = 10 + (reduced ? 4 : Math.round(4 + 4 * Math.sin(time * 1.3)));
  ctx.fillStyle = 'rgba(235,235,235,.6)';
  ctx.fillRect(26, 6, 1, sy - 6);
  rect(ctx, 25, sy, 3, 2, '#111');
  rect(ctx, 24, sy, 1, 1, '#111'); rect(ctx, 28, sy, 1, 1, '#111');
  rect(ctx, 24, sy + 2, 1, 1, '#111'); rect(ctx, 28, sy + 2, 1, 1, '#111');
  // TV flicker
  const tvc = ['#22324e', '#263a5c', '#1f2d47', '#2b3f66'][Math.floor(time * 3) % 4];
  rect(ctx, T + 15, 9 * T - 4, 2, 3 * T - 2, reduced ? '#22324e' : tvc);
}

function animatedOnSprites() {
  // spinning record + steam drawn after sprites so they sit on top
  const rx = 20 * T + 8, ry = 5 * T + 4;
  if (music.isPlaying()) {
    rect(ctx, rx - 5, ry - 5, 10, 10, '#0c0c0c');
    rect(ctx, rx - 4, ry - 6, 8, 12, '#0c0c0c');
    rect(ctx, rx - 1, ry - 1, 2, 2, '#e9c46a');
    const a = time * 4;
    rect(ctx, Math.round(rx + Math.cos(a) * 3), Math.round(ry + Math.sin(a) * 3), 1, 1, '#777');
    // tonearm
    rect(ctx, rx + 5, ry - 6, 1, 8, '#bbb');
    // notes floating up
    if (!reduced) for (let i = 0; i < 2; i++) {
      const t = (time * 0.6 + i * 0.5) % 1;
      rect(ctx, rx - 10 - i * 3, Math.round(ry - 6 - t * 18), 2, 2, `rgba(255,214,150,${(1 - t).toFixed(2)})`);
    }
  } else {
    rect(ctx, rx - 4, ry - 4, 8, 8, '#151515');
    rect(ctx, rx - 1, ry - 1, 2, 2, '#c9a24a');
    rect(ctx, rx + 5, ry - 6, 1, 6, '#bbb');
  }
  // steam from the chili
  if (!reduced) for (let i = 0; i < 3; i++) {
    const t = (time * 0.5 + i / 3) % 1;
    const x = 20 * T + 6 + Math.round(Math.sin(time * 2 + i) * 1.5) + i;
    rect(ctx, x, Math.round(10 * T - 4 - t * 14), 1, 2, `rgba(230,230,230,${(0.5 * (1 - t)).toFixed(2)})`);
  }
}

function brackets(t: Thing, col: string) {
  const { x, y, w, h } = t.hit;
  const k = 4 + (reduced ? 0 : Math.round(Math.sin(time * 5)));
  ctx.fillStyle = col;
  for (const [cx, cy, sx, sy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) {
    ctx.fillRect(sx > 0 ? cx - 1 : cx - k + 1, cy - (sy > 0 ? 1 : 0), k, 1);
    ctx.fillRect(cx - (sx > 0 ? 1 : 0), sy > 0 ? cy - 1 : cy - k + 1, 1, k);
  }
}

function render() {
  ctx.drawImage(bg, 0, 0);
  animated();
  const list: { base: number; draw: () => void }[] = sprites.map((s) => ({ base: s.base, draw: () => ctx.drawImage(s.cv, s.x, s.y) }));
  list.push({ base: player.y, draw: drawPlayer });
  list.sort((a, b) => a.base - b.base).forEach((d) => d.draw());
  animatedOnSprites();

  ctx.drawImage(darkness, 0, 0);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = reduced ? 1 : 0.92 + 0.08 * Math.sin(time * 7) * Math.sin(time * 3.1);
  ctx.drawImage(glow, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';

  if (hover && hover !== near) brackets(hover, 'rgba(255,255,255,.55)');
  if (near) brackets(near, '#ffc46b');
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
addEventListener('keydown', (e) => {
  if (dlg.open) return;
  const k = KEYMAP[e.key] || e.key;
  if (!intro.hidden && ['Enter', ' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd'].includes(k)) {
    hideIntro();
  }
  if ((e.target as HTMLElement).closest('input, textarea, select, button, a')) return;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd'].includes(k)) {
    keys.add(k);
    e.preventDefault();
  } else if ((k === 'e' || k === 'E' || k === 'Enter' || k === ' ') && near && !paused) {
    e.preventDefault();
    player.dir = near.face;
    openPanel(near);
  }
});
addEventListener('keyup', (e) => keys.delete(KEYMAP[e.key] || e.key));
addEventListener('blur', () => keys.clear());

function toBase(e: PointerEvent): [number, number] {
  const r = stage.getBoundingClientRect();
  return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H];
}
function thingAt(x: number, y: number) {
  const hits = THINGS.filter((t) => x >= t.hit.x && x <= t.hit.x + t.hit.w && y >= t.hit.y && y <= t.hit.y + t.hit.h);
  return hits.sort((a, b) => a.hit.w * a.hit.h - b.hit.w * b.hit.h)[0] || null;
}
stage.addEventListener('pointerdown', (e) => {
  if (!intro.hidden) hideIntro();
  if (paused) return;
  const [x, y] = toBase(e);
  const t = thingAt(x, y);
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
  hover = thingAt(x, y);
  stage.style.cursor = hover ? 'pointer' : 'default';
});
stage.addEventListener('pointerleave', () => { hover = null; });

prompt.addEventListener('click', () => { if (near) { player.dir = near.face; openPanel(near); } });

// ───────────── Intro ─────────────
function hideIntro() {
  if (intro.hidden) return;
  intro.hidden = true;
  paused = false;
  stage.focus();
}
$('#intro-start').addEventListener('click', hideIntro);

// ───────────── Room directory ─────────────
const dir = $<HTMLDivElement>('#directory');
const seen = new Set<string>();
dir.innerHTML = THINGS.map((t) => `<button type="button" data-id="${t.id}"><span class="dot"></span>${t.label}</button>`).join('');
dir.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-id]');
  if (!b) return;
  const t = THINGS.find((x) => x.id === b.dataset.id)!;
  hideIntro();
  $('#menu-toggle').setAttribute('aria-expanded', 'false');
  dir.classList.remove('open');
  if (reduced) { teleportTo(t); openPanel(t); } else walkTo(t);
});
$('#menu-toggle').addEventListener('click', (e) => {
  const open = dir.classList.toggle('open');
  (e.currentTarget as HTMLElement).setAttribute('aria-expanded', String(open));
});

// ───────────── Sound ─────────────
const soundBtn = $<HTMLButtonElement>('#sound');
function syncSound() {
  soundBtn.setAttribute('aria-pressed', String(soundOn));
  soundBtn.textContent = soundOn ? '🔊 Sound' : '🔈 Muted';
}
soundBtn.addEventListener('click', () => {
  soundOn = !soundOn;
  try { localStorage.setItem('vs-sound', soundOn ? 'on' : 'off'); } catch {}
  if (!soundOn) { music.stop(); syncMusic(); }
  syncSound();
});
syncSound();

function syncMusic() {
  const on = music.isPlaying();
  nowPlaying.hidden = !on;
  dlg.querySelectorAll<HTMLButtonElement>('[data-action="music"]').forEach((b) => (b.textContent = on ? '■ Stop the record' : '▶ Play the house loop'));
}
$('#np-stop').addEventListener('click', () => { music.stop(); syncMusic(); });

// ───────────── Panels ─────────────
const dlgBody = $<HTMLDivElement>('#panel-body');
const dlgTitle = $<HTMLHeadingElement>('#panel-title');
const dlgKicker = $<HTMLParagraphElement>('#panel-kicker');

function openPanel(t: Thing) {
  const p = panel(t.panel, profile);
  dlgKicker.textContent = p.kicker;
  dlgTitle.innerHTML = p.title;
  dlgBody.innerHTML = p.html;
  dlg.dataset.panel = t.panel;
  paused = true;
  keys.clear();
  if (soundOn) music.blip(740, 0.06);
  if (!dlg.open) dlg.showModal();
  dlgBody.scrollTop = 0;
  seen.add(t.id);
  dir.querySelector(`[data-id="${t.id}"]`)?.classList.add('seen');
  $('#seen-count').textContent = `${seen.size}/${THINGS.length}`;
  history.replaceState(null, '', `#${t.id}`);
  if (t.panel === 'bill') wireBill();
  if (t.panel === 'records') syncMusic();
}

function closePanel() {
  if (dlg.open) dlg.close();
}
dlg.addEventListener('close', () => {
  paused = false;
  history.replaceState(null, '', location.pathname);
  stage.focus();
});
$('#panel-close').addEventListener('click', closePanel);
dlg.addEventListener('click', (e) => {
  if (e.target === dlg) closePanel(); // backdrop
  const a = (e.target as HTMLElement).closest<HTMLElement>('[data-action="music"]');
  if (a) {
    if (!soundOn) { soundOn = true; syncSound(); }
    music.toggle();
    syncMusic();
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
      try { await navigator.clipboard.writeText(link); b.textContent = 'Copied ✓'; } catch { prompt_(link); }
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
function prompt_(text: string) { window.prompt('Copy this link:', text); }

init();
