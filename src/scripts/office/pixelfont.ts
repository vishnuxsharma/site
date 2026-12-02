// "Commons 3×5": a hand-drawn bitmap typeface for the Office. Every glyph is 3 px wide
// and 5 px tall, drawn straight onto the canvas. Lowercase maps to uppercase.
import type { Ctx } from './art';

// Each glyph: five rows, top to bottom, of three pixels ('#' on, '.' off), joined by '|'.
const SRC: Record<string, string> = {
  A: '.#.|#.#|###|#.#|#.#', B: '##.|#.#|##.|#.#|##.', C: '.##|#..|#..|#..|.##', D: '##.|#.#|#.#|#.#|##.',
  E: '###|#..|##.|#..|###', F: '###|#..|##.|#..|#..', G: '.##|#..|#.#|#.#|.##', H: '#.#|#.#|###|#.#|#.#',
  I: '###|.#.|.#.|.#.|###', J: '..#|..#|..#|#.#|.#.', K: '#.#|#.#|##.|#.#|#.#', L: '#..|#..|#..|#..|###',
  M: '#.#|###|###|#.#|#.#', N: '##.|#.#|#.#|#.#|#.#', O: '.#.|#.#|#.#|#.#|.#.', P: '##.|#.#|##.|#..|#..',
  Q: '.#.|#.#|#.#|##.|.##', R: '##.|#.#|##.|#.#|#.#', S: '.##|#..|.#.|..#|##.', T: '###|.#.|.#.|.#.|.#.',
  U: '#.#|#.#|#.#|#.#|###', V: '#.#|#.#|#.#|.#.|.#.', W: '#.#|#.#|###|###|#.#', X: '#.#|#.#|.#.|#.#|#.#',
  Y: '#.#|#.#|.#.|.#.|.#.', Z: '###|..#|.#.|#..|###',
  '0': '###|#.#|#.#|#.#|###', '1': '.#.|##.|.#.|.#.|###', '2': '##.|..#|.#.|#..|###', '3': '##.|..#|.#.|..#|##.',
  '4': '#.#|#.#|###|..#|..#', '5': '###|#..|##.|..#|##.', '6': '.##|#..|###|#.#|###', '7': '###|..#|.#.|.#.|.#.',
  '8': '###|#.#|###|#.#|###', '9': '###|#.#|###|..#|##.',
  '.': '...|...|...|...|.#.', ',': '...|...|...|.#.|#..', '!': '.#.|.#.|.#.|...|.#.', '?': '##.|..#|.#.|...|.#.',
  "'": '.#.|.#.|...|...|...', '-': '...|...|###|...|...', ':': '...|.#.|...|.#.|...', '/': '..#|..#|.#.|#..|#..',
  '&': '.#.|#.#|.#.|#.#|.##', '+': '...|.#.|###|.#.|...', '(': '.#.|#..|#..|#..|.#.', ')': '.#.|..#|..#|..#|.#.',
  '"': '#.#|#.#|...|...|...', '#': '#.#|###|#.#|###|#.#', '%': '#.#|..#|.#.|#..|#.#', '$': '.##|##.|.#.|.##|##.',
  '♥': '...|#.#|###|###|.#.', '→': '...|.#.|###|.#.|...', '*': '#.#|.#.|#.#|...|...', ' ': '...|...|...|...|...',
};
const GLYPHS: Record<string, boolean[][]> = {};
for (const [k, v] of Object.entries(SRC)) GLYPHS[k] = v.split('|').map((r) => [...r].map((p) => p === '#'));

export const LINE_H = 7;
export const measure = (text: string) => Math.max(0, [...text].length * 4 - 1);

export function drawText(c: Ctx, text: string, x: number, y: number, color: string, shadow?: string) {
  const t = [...text.toUpperCase()];
  const pass = (oy: number, col: string) => {
    c.fillStyle = col;
    t.forEach((ch, i) => {
      const g = GLYPHS[ch] ?? GLYPHS['?'];
      g.forEach((row, ry) => row.forEach((on, rx) => { if (on) c.fillRect(x + i * 4 + rx, y + oy + ry, 1, 1); }));
    });
  };
  if (shadow) pass(1, shadow);
  pass(0, color);
}

/** A rounded pixel label with a little tail, anchored at bottom-centre. */
export function label(c: Ctx, text: string, cx: number, bottom: number, opts: { bg?: string; fg?: string; border?: string; tail?: boolean } = {}) {
  const { bg = '#0c1424', fg = '#ffe6b0', border = '#ffc46b', tail = true } = opts;
  const w = measure(text) + 6, h = 9;
  const x = Math.round(cx - w / 2), y = Math.round(bottom - h - (tail ? 2 : 0));
  c.fillStyle = border;
  c.fillRect(x + 1, y, w - 2, h);
  c.fillRect(x, y + 1, w, h - 2);
  c.fillStyle = bg;
  c.fillRect(x + 1, y + 1, w - 2, h - 2);
  if (tail) {
    c.fillStyle = border;
    c.fillRect(Math.round(cx) - 1, y + h, 3, 1);
    c.fillRect(Math.round(cx), y + h + 1, 1, 1);
  }
  drawText(c, text, x + 3, y + 2, fg);
  return { x, y, w, h };
}
