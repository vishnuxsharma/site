// Hansard, the office cat: a tuxedo who wanders, naps, follows you around, and can be petted.
import { T, findPath, type Dir } from './world';
import { canvas } from './art';

const PAL: Record<string, string> = { k: '#2b2a31', K: '#3d3c45', w: '#ecebe6', e: '#9be36b', p: '#f1a7b5' };

const WALK_A = [
  '........k..k',
  'k.......kKKk',
  '.k......kekw',
  '..kKKKKkkkww',
  '..kkkkkkkww.',
  '..k..k..k.k.',
  '..w..w..w.w.',
];
const WALK_B = [
  '........k..k',
  '.k......kKKk',
  'k.......kekw',
  '..kKKKKkkkww',
  '..kkkkkkkww.',
  '.k..k..k..k.',
  '.w..w..w..w.',
];
const SIT = [
  '.....k..k...',
  '.....kKKk...',
  '.....kekw...',
  '.....kkww...',
  'k...kkkkw...',
  '.k.kkkkkk...',
  '..kkwkkwk...',
];
const SLEEP = [
  '............',
  '............',
  '............',
  '...k..k.....',
  '..kkkkkkkk..',
  '.kKKKkkkkkk.',
  'kkkwkkkkkkk.',
];

function paint(rows: string[], flip: boolean) {
  const [cv, c] = canvas(12, rows.length);
  rows.forEach((r, y) => [...r].forEach((ch, x) => {
    const col = PAL[ch];
    if (!col) return;
    c.fillStyle = col;
    c.fillRect(flip ? 11 - x : x, y, 1, 1);
  }));
  return cv;
}

const SPR = {
  right: [paint(WALK_A, false), paint(WALK_B, false)],
  left: [paint(WALK_A, true), paint(WALK_B, true)],
  sitR: paint(SIT, false), sitL: paint(SIT, true),
  sleepR: paint(SLEEP, false), sleepL: paint(SLEEP, true),
};

type State = 'walk' | 'sit' | 'sleep' | 'happy';

export class Cat {
  x = 15 * T + 8;
  y = 12 * T + 12;
  face: 'left' | 'right' = 'left';
  state: State = 'sleep';
  timer = 6;
  path: [number, number][] = [];
  anim = 0;
  hearts: { x: number; y: number; t: number }[] = [];

  constructor(private solid: boolean[][], private rand = Math.random) {}

  get tile(): [number, number] { return [Math.floor(this.x / T), Math.floor(this.y / T)]; }

  pet() {
    this.state = 'happy';
    this.timer = 2.4;
    this.path = [];
    for (let i = 0; i < 4; i++) this.hearts.push({ x: this.x - 4 + this.rand() * 8, y: this.y - 10, t: -i * 0.18 });
  }

  private goTo(tile: [number, number]) {
    const p = findPath(this.solid, this.tile, tile);
    if (p && p.length) { this.path = p; this.state = 'walk'; }
  }

  private randomTile(near: [number, number], r: number): [number, number] | null {
    for (let i = 0; i < 20; i++) {
      const x = near[0] + Math.round((this.rand() - 0.5) * 2 * r), y = near[1] + Math.round((this.rand() - 0.5) * 2 * r);
      if (this.solid[y]?.[x] === false) return [x, y];
    }
    return null;
  }

  update(dt: number, player: { x: number; y: number }, reduced: boolean) {
    this.anim += dt;
    this.hearts.forEach((h) => (h.t += dt));
    this.hearts = this.hearts.filter((h) => h.t < 1.4);
    if (reduced && this.state === 'walk') { this.state = 'sit'; this.path = []; }

    if (this.state === 'walk' && this.path.length) {
      const [tx, ty] = this.path[0];
      const gx = tx * T + 8, gy = ty * T + 12;
      const dx = gx - this.x, dy = gy - this.y, d = Math.hypot(dx, dy), step = 38 * dt;
      if (Math.abs(dx) > 0.5) this.face = dx < 0 ? 'left' : 'right';
      if (d <= step) { this.x = gx; this.y = gy; this.path.shift(); if (!this.path.length) { this.state = 'sit'; this.timer = 2 + this.rand() * 4; } }
      else { this.x += (dx / d) * step; this.y += (dy / d) * step; }
      return;
    }

    this.timer -= dt;
    if (this.timer > 0) return;
    const r = this.rand();
    const pt: [number, number] = [Math.floor(player.x / T), Math.floor(player.y / T)];
    if (reduced) { this.state = r < 0.5 ? 'sit' : 'sleep'; this.timer = 8; return; }
    if (r < 0.3) { const t = this.randomTile(pt, 1); if (t) this.goTo(t); else this.timer = 1; }
    else if (r < 0.7) { const t = this.randomTile(this.tile, 5); if (t) this.goTo(t); else this.timer = 1; }
    else if (r < 0.85) { this.state = 'sit'; this.timer = 3 + this.rand() * 3; }
    else { this.state = 'sleep'; this.timer = 8 + this.rand() * 8; }
  }

  get base() { return this.y; }

  draw(c: CanvasRenderingContext2D, time: number, drawText: (t: string, x: number, y: number, col: string) => void) {
    const x = Math.round(this.x - 6), y = Math.round(this.y - 7);
    c.fillStyle = 'rgba(0,0,0,.3)';
    c.fillRect(x + 2, y + 6, 8, 2);
    let img: HTMLCanvasElement;
    if (this.state === 'walk') img = SPR[this.face][Math.floor(this.anim * 7) % 2];
    else if (this.state === 'sleep') img = this.face === 'left' ? SPR.sleepL : SPR.sleepR;
    else img = this.face === 'left' ? SPR.sitL : SPR.sitR;
    // tail flick while sitting / happy
    c.drawImage(img, x, y + (this.state === 'happy' ? -Math.abs(Math.round(Math.sin(time * 14))) : 0));
    if (this.state === 'sleep') {
      const k = (time * 0.6) % 1;
      drawText('z', x + 8 + Math.round(k * 4), y - 2 - Math.round(k * 8), `rgba(220,230,255,${(1 - k).toFixed(2)})`);
    }
    for (const h of this.hearts) {
      if (h.t < 0) continue;
      drawText('♥', Math.round(h.x + Math.sin(h.t * 6) * 2), Math.round(h.y - h.t * 16), `rgba(255,120,150,${Math.max(0, 1 - h.t / 1.4).toFixed(2)})`);
    }
  }
}

export type { Dir };
