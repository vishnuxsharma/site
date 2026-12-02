// Pixel art for the office, drawn in code. Everything renders at 352x240 and is scaled up.
import { W, H, T, FLOOR_Y } from './world';

export type Ctx = CanvasRenderingContext2D;

export const C = {
  wallTop: '#211813',
  wallTopEdge: '#3a2a20',
  wallUpper: '#cdbf9f',
  wallUpperShade: '#b9aa89',
  wainscot: '#5b3b27',
  wainscotDark: '#462c1c',
  wainscotLight: '#74503a',
  molding: '#7a5539',
  floorA: '#3d2a1e',
  floorB: '#45301f',
  floorLine: '#2c1e15',
  rug: '#1d4b39',
  rugDark: '#173d2e',
  rugBorder: '#b18c3e',
  wood: '#6b4228',
  woodDark: '#4a2c1a',
  woodLight: '#8a5a37',
  leather: '#5a1e1c',
  leatherLight: '#7a2c27',
  brass: '#c9a24a',
  paper: '#efe6cf',
  red: '#c8312c',
  blue: '#2f5fb3',
  green: '#2f6b4f',
  steel: '#7a8590',
  steelDark: '#58626c',
  black: '#141414',
  skyTop: '#0a1330',
  skyBot: '#1f3266',
  stone: '#c8bda4',
  stoneDark: '#9b8f76',
  towerLit: '#e8c27a',
  copper: '#4f8a72',
};

export function rect(c: Ctx, x: number, y: number, w: number, h: number, col: string) {
  c.fillStyle = col;
  c.fillRect(x, y, w, h);
}

function px(c: Ctx, x: number, y: number, col: string) { rect(c, x, y, 1, 1, col); }

/** Seeded RNG so the room looks identical every visit. */
export function rng(seed: number) {
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
}

export function canvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const c = cv.getContext('2d')!;
  c.imageSmoothingEnabled = false;
  return [cv, c];
}

// ────────────────────────────── Room shell ──────────────────────────────

function floor(c: Ctx) {
  // herringbone-ish planks
  for (let y = FLOOR_Y; y < H; y += 4) {
    const off = ((y / 4) % 2) * 12;
    for (let x = -off; x < W; x += 24) {
      rect(c, x, y, 24, 4, ((x + y) / 4) % 3 === 0 ? C.floorB : C.floorA);
      rect(c, x, y + 3, 24, 1, C.floorLine);
      rect(c, x + 23, y, 1, 4, C.floorLine);
    }
  }
  // Rug under desk + seating
  const rx = 4 * T + 8, ry = 4 * T + 8, rw = 13 * T, rh = 9 * T - 8;
  rect(c, rx, ry, rw, rh, C.rugBorder);
  rect(c, rx + 2, ry + 2, rw - 4, rh - 4, C.rug);
  rect(c, rx + 5, ry + 5, rw - 10, rh - 10, C.rugBorder);
  rect(c, rx + 6, ry + 6, rw - 12, rh - 12, C.rug);
  const r = rng(7);
  for (let i = 0; i < 260; i++) px(c, rx + 6 + Math.floor(r() * (rw - 12)), ry + 6 + Math.floor(r() * (rh - 12)), C.rugDark);
  // maple leaf medallion in the centre of the rug
  leaf(c, rx + rw / 2 - 8, ry + rh / 2 - 6, C.rugBorder, 1);
  // doormat
  rect(c, 10 * T - 2, 13 * T + 2, 2 * T + 4, 12, '#6b5a3a');
  rect(c, 10 * T, 13 * T + 4, 2 * T, 8, '#7d6a45');
}

export function leaf(c: Ctx, x: number, y: number, col: string, s = 1) {
  const m = [
    '.......#.......',
    '......###......',
    '..#..#####..#..',
    '..###########..',
    '#.###########.#',
    '###############',
    '.#############.',
    '..###########..',
    '.....#####.....',
    '.......#.......',
    '.......#.......',
  ];
  m.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '#') rect(c, x + i * s, y + j * s, s, s, col); }));
}

function backWall(c: Ctx) {
  rect(c, 0, 0, W, FLOOR_Y, C.wallUpper);
  // subtle damask pattern
  for (let y = 6; y < 30; y += 8) for (let x = (y / 8) % 2 ? 4 : 0; x < W; x += 8) px(c, x, y, C.wallUpperShade);
  rect(c, 0, 0, W, 3, C.molding);
  rect(c, 0, 3, W, 1, C.wainscotDark);
  // wainscot panels
  rect(c, 0, 34, W, 14, C.wainscot);
  rect(c, 0, 34, W, 1, C.wainscotLight);
  rect(c, 0, 33, W, 1, C.molding);
  for (let x = 4; x < W; x += 22) {
    rect(c, x, 37, 18, 8, C.wainscotDark);
    rect(c, x + 1, 38, 16, 6, C.wainscot);
  }
  rect(c, 0, 46, W, 2, C.wainscotDark);
}

function sideWalls(c: Ctx) {
  // top-down thickness of the left/right/bottom walls
  rect(c, 0, 0, T, H, C.wallTop);
  rect(c, W - T, 0, T, H, C.wallTop);
  rect(c, T - 2, FLOOR_Y, 2, H - FLOOR_Y - T, C.wallTopEdge);
  rect(c, W - T, FLOOR_Y, 2, H - FLOOR_Y - T, C.wallTopEdge);
  rect(c, 0, H - T, W, T, C.wallTop);
  rect(c, T, H - T, W - 2 * T, 2, C.wallTopEdge);
  // doorway in the bottom wall
  rect(c, 10 * T, H - T, 2 * T, T, '#0c0a09');
  rect(c, 10 * T - 3, H - T, 3, T, C.woodLight);
  rect(c, 12 * T, H - T, 3, T, C.woodLight);
  // plaque by the door
  rect(c, 12 * T + 8, H - T + 4, 14, 8, C.brass);
  rect(c, 12 * T + 9, H - T + 5, 12, 6, '#a7812f');
  for (let i = 0; i < 4; i++) rect(c, 12 * T + 10 + i * 3, H - T + 7, 2, 1, '#6d5317');
  // the inner corner where back wall meets side walls
  rect(c, T, 0, 2, FLOOR_Y, C.wainscotDark);
  rect(c, W - T - 2, 0, 2, FLOOR_Y, C.wainscotDark);
}

// ────────────────────────────── Wall items ──────────────────────────────

function windowArt(c: Ctx) {
  const x = 146, y = 2, w = 60, h = 44;
  // stone frame with a gothic arch
  rect(c, x - 2, y + 6, w + 4, h - 6, C.stoneDark);
  rect(c, x + 6, y, w - 12, 8, C.stoneDark);
  rect(c, x + 2, y + 3, w - 4, 6, C.stoneDark);
  // glass: night gradient
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, C.skyTop);
  g.addColorStop(1, C.skyBot);
  c.fillStyle = g;
  c.fillRect(x + 2, y + 8, w - 4, h - 10);
  c.fillRect(x + 6, y + 4, w - 12, 6);
  c.fillRect(x + 10, y + 2, w - 20, 4);
  // stars (static ones; twinkle is animated in main)
  const r = rng(42);
  for (let i = 0; i < 26; i++) px(c, x + 4 + Math.floor(r() * (w - 8)), y + 5 + Math.floor(r() * 20), r() > .6 ? '#ffffff' : '#9fb4e8');
  // the Peace Tower, lit
  const tx = x + w / 2 - 6;
  rect(c, tx, y + 18, 12, h - 20, '#d9b36a');
  rect(c, tx + 1, y + 18, 3, h - 20, '#f0cf8a');
  rect(c, tx - 1, y + 16, 14, 3, '#b8914f');
  // clock face
  rect(c, tx + 3, y + 21, 6, 6, '#fff3cf');
  px(c, tx + 6, y + 23, '#3a2a15'); px(c, tx + 6, y + 24, '#3a2a15'); px(c, tx + 7, y + 24, '#3a2a15');
  // windows on tower
  for (let j = 0; j < 3; j++) { rect(c, tx + 3, y + 30 + j * 4, 2, 2, '#fff1b0'); rect(c, tx + 7, y + 30 + j * 4, 2, 2, '#fff1b0'); }
  // copper spire
  rect(c, tx + 1, y + 12, 10, 5, C.copper);
  rect(c, tx + 3, y + 8, 6, 4, C.copper);
  rect(c, tx + 5, y + 4, 2, 4, '#6fb096');
  // flag on top
  rect(c, tx + 6, y + 1, 1, 4, '#ddd');
  rect(c, tx + 7, y + 1, 4, 3, C.red);
  px(c, tx + 8, y + 2, '#fff');
  // Centre Block roofline silhouettes
  rect(c, x + 2, y + h - 10, w - 4, 8, '#1b2340');
  for (let i = 0; i < 5; i++) rect(c, x + 4 + i * 4, y + h - 14 + (i % 2) * 2, 3, 6, '#1b2340');
  for (let i = 0; i < 5; i++) rect(c, x + w - 22 + i * 4, y + h - 14 + (i % 2) * 2, 3, 6, '#1b2340');
  for (let i = 0; i < 9; i++) px(c, x + 5 + i * 6, y + h - 6, '#e9c27a');
  // mullions
  rect(c, x + w / 2 - 1, y + 4, 2, h - 4, C.stoneDark);
  rect(c, x + 2, y + 24, w - 4, 1, C.stoneDark);
  // sill
  rect(c, x - 4, y + h - 2, w + 8, 3, C.stone);
  // curtains
  for (const cx of [x - 9, x + w + 1]) {
    rect(c, cx, y, 8, h + 2, '#7a1f22');
    for (let i = 1; i < 8; i += 3) rect(c, cx + i, y, 1, h + 2, '#5c1619');
    rect(c, cx, y + 26, 8, 2, C.brass);
  }
  rect(c, x - 12, y - 1, w + 24, 2, C.brass);
}

function framesArt(c: Ctx, imgs: Imgs) {
  // 1. Diploma (UW)
  frame(c, 32, 10, 18, 14, C.woodDark, (fx, fy) => {
    rect(c, fx, fy, 14, 10, C.paper);
    rect(c, fx + 2, fy + 2, 10, 1, '#555');
    rect(c, fx + 3, fy + 4, 8, 1, '#999');
    rect(c, fx + 3, fy + 6, 6, 1, '#999');
    rect(c, fx + 10, fy + 6, 3, 3, '#e4b62c');
  });
  // 2. Photo (the mirror selfie, pixelated)
  frame(c, 54, 6, 16, 22, '#1d1d1d', (fx, fy, fw, fh) => {
    if (imgs.mirror) {
      c.imageSmoothingEnabled = true;
      c.drawImage(imgs.mirror, 260, 380, 1100, 1500, fx, fy, fw, fh);
      c.imageSmoothingEnabled = false;
    } else rect(c, fx, fy, fw, fh, '#555');
  });
  // 3. Re-Fill logo
  frame(c, 74, 10, 16, 16, C.wood, (fx, fy, fw, fh) => {
    rect(c, fx, fy, fw, fh, '#f4f1ea');
    if (imgs.logo) {
      c.imageSmoothingEnabled = true;
      c.drawImage(imgs.logo, fx + 1, fy + 1, fw - 2, fh - 2);
      c.imageSmoothingEnabled = false;
    }
  });
  // 4. Giant pitch-competition cheque
  frame(c, 94, 14, 18, 10, C.woodDark, (fx, fy) => {
    rect(c, fx, fy, 14, 6, '#dff0e2');
    rect(c, fx + 1, fy + 1, 5, 1, C.green);
    rect(c, fx + 8, fy + 3, 5, 2, '#fff');
    rect(c, fx + 8, fy + 3, 5, 1, C.green);
  });
  // small Flowboat pennant
  rect(c, 36, 28, 1, 4, C.brass);
  for (let i = 0; i < 10; i++) rect(c, 37, 28 + Math.floor(i / 3), 10 - i, 1, C.blue);
}

function frame(c: Ctx, x: number, y: number, w: number, h: number, col: string, inner: (fx: number, fy: number, fw: number, fh: number) => void) {
  rect(c, x + 1, y + 1, w, h, 'rgba(0,0,0,.25)');
  rect(c, x, y, w, h, col);
  rect(c, x, y, w, 1, 'rgba(255,255,255,.15)');
  inner(x + 2, y + 2, w - 4, h - 4);
}

function posterArt(c: Ctx) {
  const x = 118, y = 6;
  rect(c, x + 1, y + 1, 18, 28, 'rgba(0,0,0,.25)');
  rect(c, x, y, 18, 28, '#2a2a2a');
  rect(c, x + 1, y + 1, 16, 26, '#8d1f1f');
  // the eye
  rect(c, x + 4, y + 7, 10, 6, '#e8dcc0');
  rect(c, x + 7, y + 8, 4, 4, '#1a1a1a');
  px(c, x + 8, y + 9, '#fff');
  rect(c, x + 3, y + 6, 12, 1, '#1a1a1a');
  // text lines
  rect(c, x + 3, y + 17, 12, 2, '#e8dcc0');
  rect(c, x + 4, y + 21, 10, 1, '#e8dcc0');
  rect(c, x + 5, y + 23, 8, 1, '#e8dcc0');
}

function quoteArt(c: Ctx) {
  const x = 216, y = 12;
  rect(c, x + 1, y + 1, 32, 18, 'rgba(0,0,0,.25)');
  rect(c, x, y, 32, 18, C.woodDark);
  rect(c, x + 2, y + 2, 28, 14, C.paper);
  for (let i = 0; i < 4; i++) rect(c, x + 5, y + 5 + i * 3, 22 - (i % 2) * 6, 1, '#6b5f4b');
  // red & blue corner flourishes
  rect(c, x + 2, y + 2, 3, 1, C.red); rect(c, x + 2, y + 2, 1, 3, C.red);
  rect(c, x + 27, y + 15, 3, 1, C.blue); rect(c, x + 29, y + 13, 1, 3, C.blue);
}

function bookshelfArt(c: Ctx) {
  const x = 258, y = 4, w = 76, h = 58;
  rect(c, x - 1, y, w + 2, h, C.woodDark);
  rect(c, x + 2, y + 2, w - 4, h - 6, '#2a1a10');
  const r = rng(3);
  const spines = ['#7a1f22', '#2f5fb3', '#c8a24a', '#2f6b4f', '#d8cfb8', '#4a3a6b', '#b5562c', '#1f2a3a', '#a33a3a', '#3f7a8c'];
  for (let s = 0; s < 4; s++) {
    const sy = y + 3 + s * 13;
    let bx = x + 3;
    while (bx < x + w - 6) {
      const bw = 2 + Math.floor(r() * 3);
      const bh = 8 + Math.floor(r() * 3);
      if (r() < 0.08 && bx < x + w - 14) { // a little object instead of a book
        rect(c, bx + 1, sy + 7, 5, 4, r() > .5 ? C.brass : '#9aa7b0');
        bx += 8; continue;
      }
      const col = spines[Math.floor(r() * spines.length)];
      rect(c, bx, sy + 11 - bh, bw, bh, col);
      px(c, bx, sy + 13 - bh, 'rgba(255,255,255,.35)');
      bx += bw + (r() < .15 ? 1 : 0);
    }
    rect(c, x + 2, sy + 11, w - 4, 2, C.wood);
  }
  // 1984 (red & black) and The Odyssey (gold) at eye level, face-out
  rect(c, x + 46, y + 16, 7, 10, '#151515'); rect(c, x + 47, y + 18, 5, 2, C.red);
  rect(c, x + 55, y + 16, 7, 10, '#1f3a5c'); rect(c, x + 56, y + 19, 5, 1, C.brass);
  // Spider-Man comic: red & blue
  rect(c, x + 64, y + 29, 6, 9, C.red); rect(c, x + 64, y + 34, 6, 4, C.blue); px(c, x + 66, y + 31, '#fff'); px(c, x + 68, y + 31, '#fff');
  // base on the floor
  rect(c, x - 1, y + h - 4, w + 2, 4, C.wood);
  rect(c, x - 1, y + h, w + 2, 2, 'rgba(0,0,0,.35)');
}

function cobwebArt(c: Ctx) {
  const ox = T, oy = 4; // corner where the left wall meets the back wall
  c.strokeStyle = 'rgba(235,235,235,.55)';
  c.lineWidth = 1;
  c.beginPath();
  const pts = [[18, 0], [16, 8], [10, 15], [0, 18]];
  for (const [x, y] of pts) { c.moveTo(ox + .5, oy + .5); c.lineTo(ox + x + .5, oy + y + .5); }
  for (const k of [0.35, 0.65, 0.95]) {
    c.moveTo(ox + 18 * k + .5, oy + .5);
    pts.forEach(([x, y]) => c.lineTo(ox + x * k + .5, oy + y * k + .5));
  }
  c.stroke();
}

// ────────────────────────────── Floor furniture (sprites) ──────────────────────────────

export interface Sprite { cv: HTMLCanvasElement; x: number; y: number; base: number }

function sprite(x: number, y: number, w: number, h: number, base: number, draw: (c: Ctx) => void): Sprite {
  const [cv, c] = canvas(w, h);
  draw(c);
  return { cv, x, y, base };
}

function shadow(c: Ctx, x: number, y: number, w: number, h: number) { rect(c, x, y, w, h, 'rgba(0,0,0,.28)'); }

export function buildSprites(): Sprite[] {
  const s: Sprite[] = [];

  // Desk chair (behind desk)
  s.push(sprite(10 * T + 4, 3 * T + 6, 24, 26, 5 * T - 2, (c) => {
    shadow(c, 2, 22, 20, 4);
    rect(c, 2, 0, 20, 16, C.leather);
    rect(c, 4, 2, 16, 12, C.leatherLight);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) px(c, 7 + i * 5, 5 + j * 5, C.leather);
    rect(c, 0, 12, 24, 8, C.leather);
    rect(c, 2, 13, 20, 5, C.leatherLight);
    rect(c, 11, 20, 2, 4, C.black);
  }));

  // The desk: big walnut partner desk
  s.push(sprite(9 * T - 2, 5 * T - 14, 4 * T + 4, 2 * T + 16, 7 * T, (c) => {
    c.translate(0, 6);
    const w = 4 * T + 4;
    shadow(c, 2, 2 * T + 6, w - 2, 4);
    rect(c, 0, 4, w, 2 * T + 2, C.woodDark);
    rect(c, 0, 0, w, 14, C.wood);
    rect(c, 0, 0, w, 1, C.woodLight);
    rect(c, 2, 2, w - 4, 10, '#2c4a3a'); // green leather inlay
    rect(c, 3, 3, w - 6, 8, '#355a46');
    // front panels
    rect(c, 4, 16, 18, 18, C.wood); rect(c, w - 22, 16, 18, 18, C.wood);
    rect(c, 26, 16, w - 52, 12, C.wood);
    rect(c, 12, 24, 2, 2, C.brass); rect(c, w - 14, 24, 2, 2, C.brass); rect(c, w / 2 - 1, 21, 2, 2, C.brass);
    // maple leaf crest on the front
    leaf(c, w / 2 - 7, 29, '#8a5a37', 1);
    // banker's lamp (left)
    rect(c, 8, -1, 2, 6, C.brass);
    rect(c, 3, -4, 12, 4, '#2f7a4f');
    rect(c, 4, -4, 10, 1, '#5fb784');
    rect(c, 5, 5, 8, 2, C.brass);
    // the bill: papers with red ribbon
    rect(c, 26, 3, 14, 9, C.paper);
    rect(c, 27, 4, 14, 9, '#fbf4e2');
    for (let i = 0; i < 3; i++) rect(c, 29, 6 + i * 2, 9, 1, '#9b8f76');
    rect(c, 33, 4, 2, 9, C.red);
    // fountain pen
    rect(c, 42, 5, 6, 1, '#111'); px(c, 48, 5, C.brass);
    // red & blue mug (Spider-Man nod)
    rect(c, w - 14, 3, 6, 7, C.red);
    rect(c, w - 14, 7, 6, 3, C.blue);
    px(c, w - 12, 5, '#fff'); px(c, w - 10, 5, '#fff');
    rect(c, w - 8, 5, 2, 3, C.red);
    // nameplate
    rect(c, w / 2 - 10, 10, 20, 3, C.brass);
  }));

  // Flags (Canada) flanking the desk
  for (const fx of [8 * T + 6, 13 * T + 6]) {
    s.push(sprite(fx - 8, 3 * T - 14, 22, 32, 5 * T - 2, (c) => {
      shadow(c, 5, 29, 10, 3);
      rect(c, 8, 0, 2, 31, '#cfcfcf');
      px(c, 8, 0, C.brass); px(c, 9, 0, C.brass);
      rect(c, 6, 28, 6, 3, C.brass);
      // draped flag
      rect(c, 10, 2, 10, 14, '#fff');
      rect(c, 10, 2, 3, 14, C.red);
      rect(c, 17, 2, 3, 14, C.red);
      rect(c, 14, 7, 2, 4, C.red); px(c, 13, 8, C.red); px(c, 16, 8, C.red);
      for (let i = 0; i < 14; i += 4) rect(c, 10, 2 + i, 10, 1, 'rgba(0,0,0,.08)');
    }));
  }

  // Filing cabinet (left wall)
  s.push(sprite(T, 5 * T - 6, 18, 2 * T + 8, 7 * T, (c) => {
    shadow(c, 2, 2 * T + 4, 16, 4);
    rect(c, 0, 0, 16, 2 * T + 6, C.steelDark);
    rect(c, 0, 0, 16, 5, '#98a2ab');
    for (let i = 0; i < 3; i++) {
      rect(c, 1, 7 + i * 10, 14, 9, C.steel);
      rect(c, 5, 10 + i * 10, 6, 2, '#c6ccd1');
      rect(c, 6, 8 + i * 10, 4, 1, '#efe6cf');
    }
    // a folder sticking out
    rect(c, 15, 18, 3, 6, '#e0b04a');
  }));

  // TV + console (left wall), seen from above-ish
  s.push(sprite(T, 9 * T - 6, 22, 3 * T + 8, 12 * T, (c) => {
    shadow(c, 2, 3 * T + 4, 18, 4);
    rect(c, 0, 4, 14, 3 * T, C.woodDark);
    rect(c, 1, 5, 12, 3 * T - 2, C.wood);
    // TV panel mounted on the wall, facing right
    rect(c, 13, 0, 4, 3 * T + 2, '#0b0b0d');
    rect(c, 15, 2, 2, 3 * T - 2, '#22324e');
    // console + controller
    rect(c, 3, 14, 8, 10, '#ececec'); rect(c, 3, 18, 8, 1, '#bbb');
    rect(c, 3, 30, 8, 5, '#1c1c1c'); px(c, 5, 32, '#3a7bd5'); px(c, 8, 32, '#d53a3a');
    // game cases
    rect(c, 3, 38, 3, 5, '#7b3fbf'); rect(c, 7, 38, 3, 5, '#3f8fbf');
  }));

  // Record credenza with turntable + crate (right wall)
  s.push(sprite(20 * T - 4, 5 * T - 6, 20, 3 * T + 8, 8 * T, (c) => {
    shadow(c, 0, 3 * T + 4, 18, 4);
    rect(c, 4, 0, 16, 3 * T + 4, C.woodDark);
    rect(c, 5, 1, 14, 3 * T + 2, C.woodLight);
    // turntable
    rect(c, 5, 3, 14, 16, '#222');
    rect(c, 6, 4, 12, 14, '#2d2d2d');
    // speaker grilles
    rect(c, 7, 22, 10, 6, '#3b2a1f'); for (let i = 0; i < 3; i++) rect(c, 8, 23 + i * 2, 8, 1, '#2a1e16');
    // crate of records
    rect(c, 4, 31, 15, 14, '#b08850');
    rect(c, 5, 32, 13, 12, '#8e6a3a');
    const cols = ['#f2a65a', '#c9a26b', '#d4553f', '#8fb8de', '#e9c46a', '#7fa37a', '#b56576', '#e07a5f', '#9d8bc4'];
    cols.forEach((cl, i) => rect(c, 6 + (i % 3) * 4, 33 + Math.floor(i / 3) * 3, 3, 3, cl));
  }));

  // Kitchenette (right wall): counter, stove with pot, mini fridge
  s.push(sprite(20 * T - 4, 10 * T - 8, 20, 4 * T + 8, 14 * T, (c) => {
    shadow(c, 0, 4 * T + 4, 18, 4);
    rect(c, 4, 0, 16, 4 * T + 4, '#d7d2c6');
    rect(c, 5, 1, 14, 4 * T + 2, '#ebe6da');
    // stove
    rect(c, 6, 6, 12, 14, '#2a2a2a');
    rect(c, 7, 7, 4, 4, '#444'); rect(c, 13, 7, 4, 4, '#444');
    rect(c, 7, 14, 4, 4, '#444'); rect(c, 13, 14, 4, 4, '#444');
    // pot of chili
    rect(c, 6, 5, 7, 7, '#8a8f96'); rect(c, 7, 6, 5, 5, '#7c2b1c'); px(c, 8, 7, '#a8452e'); px(c, 10, 8, '#c25b3a');
    rect(c, 4, 7, 2, 2, '#555');
    // cutting board + tomato
    rect(c, 7, 26, 10, 7, '#c99a5b'); rect(c, 9, 28, 3, 3, C.red); px(c, 10, 28, '#3b7a3b');
    // sink
    rect(c, 7, 37, 10, 8, '#a9b1b8'); rect(c, 8, 38, 8, 6, '#c9d0d6'); rect(c, 5, 40, 3, 1, '#888');
    // mini fridge
    rect(c, 5, 50, 14, 18, '#cfd5da'); rect(c, 5, 58, 14, 1, '#9aa3aa'); rect(c, 16, 52, 1, 4, '#888');
    // menus from Cactus Club / JOEY / Earls pinned on fridge
    rect(c, 7, 51, 3, 4, '#fff'); rect(c, 11, 52, 3, 4, '#ffe08a'); rect(c, 7, 60, 3, 4, '#ffb0a0');
  }));

  // Sofas + coffee table
  for (const [sx, facingRight] of [[7 * T, true], [14 * T, false]] as const) {
    s.push(sprite(sx - 2, 9 * T - 6, 20, 3 * T + 8, 12 * T, (c) => {
      shadow(c, 2, 3 * T + 4, 18, 4);
      const back = facingRight ? 0 : 13;
      rect(c, 0, 2, 20, 3 * T + 2, '#2b3b5c');
      rect(c, back, 0, 7, 3 * T + 6, '#22304b');
      rect(c, facingRight ? 7 : 2, 4, 11, 3 * T - 2, '#3a4f78');
      rect(c, facingRight ? 7 : 2, 4 + T - 1, 11, 1, '#2b3b5c');
      rect(c, facingRight ? 7 : 2, 4 + 2 * T - 2, 11, 1, '#2b3b5c');
      rect(c, 0, 0, 20, 4, '#22304b'); rect(c, 0, 3 * T + 2, 20, 4, '#22304b');
      // cushion
      rect(c, facingRight ? 8 : 6, 8, 6, 6, facingRight ? C.red : '#c8a24a');
    }));
  }
  s.push(sprite(9 * T + 2, 10 * T - 2, 4 * T - 4, T + 4, 11 * T + 2, (c) => {
    shadow(c, 2, T + 0, 4 * T - 6, 4);
    rect(c, 0, 0, 4 * T - 4, T - 2, C.woodDark);
    rect(c, 1, 1, 4 * T - 6, T - 5, C.wood);
    // Hansard + coffee
    rect(c, 8, 3, 12, 8, '#f3efe4'); rect(c, 9, 4, 10, 1, '#2f6b4f'); for (let i = 0; i < 3; i++) rect(c, 9, 6 + i * 1.5, 9, 1, '#aaa');
    rect(c, 34, 4, 5, 5, '#e9e2d0'); rect(c, 35, 5, 3, 3, '#4a2c1a');
    // snack bowl (Re-Fill roots)
    rect(c, 24, 4, 7, 5, '#d9d2c6'); px(c, 25, 5, '#e9a23b'); px(c, 27, 5, '#c2412d'); px(c, 29, 5, '#e9c46a');
  }));

  // Floor lamp
  s.push(sprite(5 * T + 2, 7 * T + 2, 12, 2 * T + 14, 10 * T, (c) => {
    shadow(c, 1, 2 * T + 10, 10, 3);
    rect(c, 5, 6, 2, 2 * T + 6, C.brass);
    rect(c, 0, 0, 12, 8, '#efd9a6');
    rect(c, 1, 0, 10, 1, '#fff1cc');
    rect(c, 3, 2 * T + 10, 6, 2, C.brass);
  }));

  // Plants: spider plant (bottom-left) and a fern under the cobweb
  for (const [px0, py0, spider] of [[T, 13 * T - 6, true], [T, 3 * T - 8, false]] as const) {
    s.push(sprite(px0, py0, 16, 22, py0 + 20, (c) => {
      shadow(c, 3, 19, 10, 3);
      rect(c, 4, 13, 8, 7, '#8a4b2a'); rect(c, 4, 13, 8, 2, '#a35d36');
      const leafCol = spider ? '#9cc56a' : '#3f7a3f';
      const r = rng(spider ? 11 : 12);
      for (let i = 0; i < 14; i++) {
        const lx = 8 + Math.floor((r() - .5) * 14), ly = 2 + Math.floor(r() * 11);
        rect(c, lx, ly, 1, 13 - ly, leafCol);
        px(c, lx, ly, spider ? '#e6f2c4' : '#5c9e55');
      }
    }));
  }

  return s;
}

// ────────────────────────────── Static background ──────────────────────────────

export interface Imgs { mirror?: HTMLImageElement; logo?: HTMLImageElement }

export function buildBackground(imgs: Imgs): HTMLCanvasElement {
  const [cv, c] = canvas(W, H);
  floor(c);
  backWall(c);
  windowArt(c);
  framesArt(c, imgs);
  posterArt(c);
  quoteArt(c);
  bookshelfArt(c);
  sideWalls(c);
  cobwebArt(c);
  return cv;
}

// ────────────────────────────── Lighting ──────────────────────────────

export interface Light { x: number; y: number; r: number; color: string; strength: number }

export const LIGHTS: Light[] = [
  { x: 9 * T + 6, y: 5 * T - 6, r: 78, color: 'rgba(255,190,110,', strength: 1 },   // banker's lamp
  { x: 176, y: 34, r: 64, color: 'rgba(140,170,255,', strength: .6 },              // window moonlight
  { x: 5 * T + 8, y: 7 * T + 6, r: 70, color: 'rgba(255,200,130,', strength: .85 }, // floor lamp
  { x: 34, y: 10 * T + 4, r: 44, color: 'rgba(120,160,255,', strength: .55 },      // TV glow
  { x: 20 * T, y: 6 * T, r: 40, color: 'rgba(255,180,110,', strength: .55 },       // records
  { x: 20 * T, y: 11 * T, r: 40, color: 'rgba(255,230,180,', strength: .45 },      // under-cabinet
  { x: 11 * T, y: 14 * T, r: 34, color: 'rgba(255,220,160,', strength: .35 },      // hallway spill
];

/** A darkness layer with light pools cut out of it. Drawn on top of the world each frame. */
export function buildLighting(): HTMLCanvasElement {
  const [cv, c] = canvas(W, H);
  c.fillStyle = 'rgba(8,12,30,0.62)';
  c.fillRect(0, 0, W, H);
  c.globalCompositeOperation = 'destination-out';
  for (const l of LIGHTS) {
    const g = c.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r);
    g.addColorStop(0, `rgba(0,0,0,${0.95 * l.strength})`);
    g.addColorStop(0.55, `rgba(0,0,0,${0.5 * l.strength})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
  }
  c.globalCompositeOperation = 'source-over';
  return cv;
}

/** Warm/cool tint added on top of the darkness. */
export function buildGlow(): HTMLCanvasElement {
  const [cv, c] = canvas(W, H);
  for (const l of LIGHTS) {
    const g = c.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r);
    g.addColorStop(0, `${l.color}${0.22 * l.strength})`);
    g.addColorStop(1, `${l.color}0)`);
    c.fillStyle = g;
    c.fillRect(l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
  }
  return cv;
}
