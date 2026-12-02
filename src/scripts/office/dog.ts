// Rambo, the office dog: a tri-coloured Australian Shepherd in a black bow tie.
// Wanders, naps, herds the visitor (follows them around), and can be petted.
import { T, findPath } from './world';
import { canvas } from './art';

const PAL: Record<string, string> = {
  k: '#1d1b1f', // black coat
  K: '#3a3740', // coat highlight
  w: '#f2f0ea', // white blaze, chest, paws
  t: '#c98a4b', // tan points
  e: '#3a2412', // brown eye
  n: '#0e0e0e', // nose
  b: '#0b0b0b', // bow tie
  B: '#4a4a4a', // bow tie knot
};

// 16 × 12. Body in profile, face turned to the viewer (as in the photo).
const WALK_A = [
  '..........k...k.',
  '..........kkwkk.',
  '..........ktwtk.',
  '..........kewek.',
  '..........twwwt.',
  '...........wnw..',
  '.kk......wbBbw..',
  '..kkkkkkkkwww...',
  '..kKkkkkkkwww...',
  '..tkkkkkkwww....',
  '..tt.t....w.w...',
  '..ww.w....w.w...',
];
const WALK_B = [
  '..........k...k.',
  '..........kkwkk.',
  '..........ktwtk.',
  '..........kewek.',
  '..........twwwt.',
  '...........wnw..',
  '.kk......wbBbw..',
  '..kkkkkkkkwww...',
  '..kKkkkkkkwww...',
  '..tkkkkkkwww....',
  '...t.tt...ww....',
  '...w.ww...w..w..',
];
const SIT = [
  '......k...k.....',
  '......kkwkk.....',
  '......ktwtk.....',
  '......kewek.....',
  '......twwwt.....',
  '.......wnw......',
  '.....wbBbw......',
  '....kwwwwwk.....',
  '...kkwwwwwkk....',
  '...kkwwwwwkk....',
  '..tkkw.w.wkkt...',
  '..ttww.w.wwtt...',
];
const SLEEP = [
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '...........k...k',
  '.kk........kkwkk',
  'kkkkkkkkkkktwtk.',
  'tkkkkkkkkkkwwwn.',
  'ttwwwwwwwwwwbBb.',
];

function paint(rows: string[], flip: boolean) {
  const [cv, c] = canvas(16, rows.length);
  rows.forEach((r, y) => [...r].forEach((ch, x) => {
    const col = PAL[ch];
    if (!col) return;
    c.fillStyle = col;
    c.fillRect(flip ? 15 - x : x, y, 1, 1);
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

export class Dog {
  x = 15 * T + 8;
  y = 12 * T + 12;
  face: 'left' | 'right' = 'left';
  state: State = 'sleep';
  timer = 5;
  path: [number, number][] = [];
  anim = 0;
  hearts: { x: number; y: number; t: number }[] = [];

  constructor(private solid: boolean[][], private rand = Math.random) {}

  get tile(): [number, number] { return [Math.floor(this.x / T), Math.floor(this.y / T)]; }

  pet() {
    this.state = 'happy';
    this.timer = 2.4;
    this.path = [];
    for (let i = 0; i < 4; i++) this.hearts.push({ x: this.x - 4 + this.rand() * 8, y: this.y - 12, t: -i * 0.18 });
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
      const dx = gx - this.x, dy = gy - this.y, d = Math.hypot(dx, dy), step = 46 * dt;
      if (Math.abs(dx) > 0.5) this.face = dx < 0 ? 'left' : 'right';
      if (d <= step) { this.x = gx; this.y = gy; this.path.shift(); if (!this.path.length) { this.state = 'sit'; this.timer = 2 + this.rand() * 3; } }
      else { this.x += (dx / d) * step; this.y += (dy / d) * step; }
      return;
    }

    this.timer -= dt;
    if (this.timer > 0) return;
    const r = this.rand();
    const pt: [number, number] = [Math.floor(player.x / T), Math.floor(player.y / T)];
    if (reduced) { this.state = r < 0.5 ? 'sit' : 'sleep'; this.timer = 8; return; }
    // herding dog: mostly stays near the visitor
    if (r < 0.5) { const t = this.randomTile(pt, 1); if (t) this.goTo(t); else this.timer = 1; }
    else if (r < 0.75) { const t = this.randomTile(this.tile, 5); if (t) this.goTo(t); else this.timer = 1; }
    else if (r < 0.9) { this.state = 'sit'; this.timer = 3 + this.rand() * 3; }
    else { this.state = 'sleep'; this.timer = 7 + this.rand() * 7; }
  }

  get base() { return this.y; }

  draw(c: CanvasRenderingContext2D, time: number, drawText: (t: string, x: number, y: number, col: string) => void) {
    const x = Math.round(this.x - 8), y = Math.round(this.y - 11);
    c.fillStyle = 'rgba(0,0,0,.3)';
    c.fillRect(x + 2, y + 11, 12, 2);
    let img: HTMLCanvasElement;
    if (this.state === 'walk') img = SPR[this.face][Math.floor(this.anim * 8) % 2];
    else if (this.state === 'sleep') img = this.face === 'left' ? SPR.sleepL : SPR.sleepR;
    else img = this.face === 'left' ? SPR.sitL : SPR.sitR;
    const hop = this.state === 'happy' ? -Math.abs(Math.round(Math.sin(time * 14))) : 0;
    c.drawImage(img, x, y + hop);
    if (this.state === 'sleep') {
      const k = (time * 0.6) % 1;
      drawText('z', x + 12 + Math.round(k * 4), y + 4 - Math.round(k * 8), `rgba(220,230,255,${(1 - k).toFixed(2)})`);
    }
    for (const h of this.hearts) {
      if (h.t < 0) continue;
      drawText('♥', Math.round(h.x + Math.sin(h.t * 6) * 2), Math.round(h.y - h.t * 16), `rgba(255,120,150,${Math.max(0, 1 - h.t / 1.4).toFixed(2)})`);
    }
  }
}
