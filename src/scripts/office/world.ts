// The Prime Minister's Office: map, furniture and interaction spots.
// All coordinates are in tiles (16px) unless noted.

export const T = 16;
export const COLS = 22;
export const ROWS = 15;
export const W = COLS * T; // 352
export const H = ROWS * T; // 240
export const FLOOR_Y = 3 * T; // back wall occupies rows 0-2

export type Dir = 'up' | 'down' | 'left' | 'right';

export interface Rect { x: number; y: number; w: number; h: number }

export interface Thing {
  id: string;
  label: string;
  /** panel to open (see panels.ts) */
  panel: string;
  /** tiles that block walking */
  block: Rect[];
  /** pixel rect used for clicks/taps and the hover outline */
  hit: Rect;
  /** tile the player walks to, and the way they face when interacting */
  spot: [number, number];
  face: Dir;
  /** what Vishnu mutters on the way past */
  quip: string;
}

export const THINGS: Thing[] = [
  {
    id: 'desk', label: 'The desk', panel: 'bill',
    block: [{ x: 9, y: 5, w: 4, h: 2 }, { x: 10, y: 4, w: 2, h: 1 }],
    hit: { x: 144, y: 62, w: 64, h: 52 },
    spot: [10, 7], face: 'up', quip: "THE BILL AWAITS.",
  },
  {
    id: 'window', label: 'The window', panel: 'window',
    block: [],
    hit: { x: 144, y: 2, w: 64, h: 44 },
    spot: [9, 3], face: 'up', quip: "OTTAWA NEVER SLEEPS.",
  },
  {
    id: 'frames', label: 'Wall of frames', panel: 'frames',
    block: [],
    hit: { x: 30, y: 6, w: 82, h: 34 },
    spot: [4, 3], face: 'up', quip: "THE WALL OF FAME.",
  },
  {
    id: 'poster', label: 'A poster', panel: 'poster',
    block: [],
    hit: { x: 116, y: 6, w: 22, h: 32 },
    spot: [7, 3], face: 'up', quip: "HE'S WATCHING...",
  },
  {
    id: 'quote', label: 'Framed quote', panel: 'spidey',
    block: [],
    hit: { x: 214, y: 10, w: 36, h: 22 },
    spot: [14, 3], face: 'up', quip: "WISE WORDS.",
  },
  {
    id: 'bookshelf', label: 'Bookshelf', panel: 'books',
    block: [{ x: 16, y: 3, w: 5, h: 1 }],
    hit: { x: 256, y: 4, w: 80, h: 60 },
    spot: [17, 4], face: 'up', quip: "SO MANY BOOKS.",
  },
  {
    id: 'cabinet', label: 'Filing cabinet', panel: 'files',
    block: [{ x: 1, y: 5, w: 1, h: 2 }],
    hit: { x: 16, y: 70, w: 18, h: 42 },
    spot: [2, 6], face: 'left', quip: "ALL FILED. MOSTLY.",
  },
  {
    id: 'web', label: 'A cobweb?', panel: 'spidey',
    block: [],
    hit: { x: 14, y: 0, w: 22, h: 30 },
    spot: [2, 3], face: 'up', quip: "A SPIDER? ICONIC.",
  },
  {
    id: 'tv', label: 'TV & console', panel: 'screen',
    block: [{ x: 1, y: 9, w: 1, h: 3 }],
    hit: { x: 16, y: 140, w: 18, h: 52 },
    spot: [2, 10], face: 'left', quip: "ONE MORE EPISODE.",
  },
  {
    id: 'records', label: 'Record player', panel: 'records',
    block: [{ x: 20, y: 5, w: 1, h: 3 }],
    hit: { x: 316, y: 76, w: 22, h: 52 },
    spot: [19, 6], face: 'right', quip: "NEEDS MORE FRANK.",
  },
  {
    id: 'kitchen', label: 'Kitchenette', panel: 'kitchen',
    block: [{ x: 20, y: 10, w: 1, h: 4 }],
    hit: { x: 316, y: 156, w: 22, h: 68 },
    spot: [19, 11], face: 'right', quip: "CHILI'S ON.",
  },
  {
    id: 'door', label: 'Exit to the show', panel: 'door',
    block: [],
    hit: { x: 152, y: 214, w: 48, h: 26 },
    spot: [10, 13], face: 'down', quip: "IS THAT... MUSIC?",
  },
];

/** Decorative furniture that blocks movement but has no panel. */
export const DECOR_BLOCKS: Rect[] = [
  { x: 8, y: 4, w: 1, h: 1 },   // flag (left)
  { x: 13, y: 4, w: 1, h: 1 },  // flag (right)
  { x: 7, y: 9, w: 1, h: 3 },   // sofa (left)
  { x: 14, y: 9, w: 1, h: 3 },  // sofa (right)
  { x: 9, y: 10, w: 4, h: 1 },  // coffee table
  { x: 5, y: 9, w: 1, h: 1 },   // floor lamp
  { x: 1, y: 13, w: 1, h: 1 },  // spider plant
  { x: 1, y: 3, w: 1, h: 1 },   // plant under the web
];

export const START: [number, number] = [11, 12];

/** true = wall or furniture */
export function buildSolid(): boolean[][] {
  const g: boolean[][] = [];
  for (let y = 0; y < ROWS; y++) {
    g.push([]);
    for (let x = 0; x < COLS; x++) {
      const wall = y < 3 || x === 0 || x === COLS - 1 || y === ROWS - 1;
      g[y].push(wall);
    }
  }
  const fill = (r: Rect) => {
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) g[y][x] = true;
  };
  THINGS.forEach((t) => t.block.forEach(fill));
  DECOR_BLOCKS.forEach(fill);
  return g;
}

/** Breadth-first path on the tile grid (4-way). Returns list of tiles excluding start. */
export function findPath(solid: boolean[][], from: [number, number], to: [number, number]): [number, number][] | null {
  const key = (x: number, y: number) => y * COLS + x;
  const [tx, ty] = to;
  if (solid[ty]?.[tx] !== false) return null;
  const prev = new Map<number, number>();
  const q: [number, number][] = [from];
  prev.set(key(...from), -1);
  while (q.length) {
    const [x, y] = q.shift()!;
    if (x === tx && y === ty) {
      const out: [number, number][] = [];
      let k = key(x, y);
      while (k !== key(...from)) {
        out.unshift([k % COLS, Math.floor(k / COLS)]);
        k = prev.get(k)!;
      }
      return out;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      if (solid[ny][nx] || prev.has(key(nx, ny))) continue;
      prev.set(key(nx, ny), key(x, y));
      q.push([nx, ny]);
    }
  }
  return null;
}

/** Nearest open tile to a point (used when someone taps on furniture or a wall). */
export function nearestOpen(solid: boolean[][], tx: number, ty: number): [number, number] {
  let best: [number, number] = START, bd = Infinity;
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    if (solid[y][x]) continue;
    const d = (x - tx) ** 2 + (y - ty) ** 2;
    if (d < bd) { bd = d; best = [x, y]; }
  }
  return best;
}
