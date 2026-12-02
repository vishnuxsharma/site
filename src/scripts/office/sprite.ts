// Vishnu, in pixels: black cap, beard, washed brown work jacket, silver chain, grey jeans.
import type { Dir } from './world';
import { canvas } from './art';

const PAL: Record<string, string> = {
  k: '#1c1b1f', K: '#34323a', s: '#b07a53', S: '#8f5f3f', h: '#17120f', e: '#0d0d0d',
  j: '#4d4236', J: '#665a4b', d: '#3a3129', t: '#9b8f7c', c: '#e6e6e6',
  p: '#4a5566', P: '#39424f', b: '#26262a',
};

const DOWN_TOP = [
  '...kkkkkk...',
  '..kKKKKKKk..',
  '..kkkkkkkk..',
  '.kkkkkkkkkk.',
  '..hssssssh..',
  '..sesssses..',
  '..ssssssss..',
  '..hhsSSshh..',
  '...hhhhhh...',
  '..jJjccjJj..',
  '.jJjjtcjjJj.',
  '.jJjjttjjJj.',
  '.jJjjdjjjJj.',
  '.sJjjdjjjJs.',
  '..dddddddd..',
  '..pppPPppp..',
];
const UP_TOP = [
  '...kkkkkk...',
  '..kKKKKKKk..',
  '..kkkkkkkk..',
  '..kkkkkkkk..',
  '..hhhhhhhh..',
  '..hhhhhhhh..',
  '..shhhhhhs..',
  '...ssssss...',
  '...JJJJJJ...',
  '..jJJJJJJj..',
  '.jjjjjjjjjj.',
  '.jjjjjjjjjj.',
  '.jjjjdjjjjj.',
  '.sjjjjjjjjs.',
  '..dddddddd..',
  '..pppppppp..',
];
const SIDE_TOP = [
  '....kkkkk...',
  '...kKKKKKk..',
  '...kkkkkkk..',
  'kkkkkkkkkk..',
  '...sssshhh..',
  '..sesssshh..',
  '..sssssshh..',
  '..hhSsssh...',
  '...hhhhhh...',
  '....jcjjj...',
  '...jjJjjjj..',
  '...jjJjjjj..',
  '...jjJjjjj..',
  '...jjsjjjj..',
  '...dddddd...',
  '....pppp....',
];
const LEGS_FRONT = [
  ['..ppp..ppp..', '..ppp..ppp..', '..PPP..PPP..', '..bbb..bbb..'],
  ['..ppp..ppp..', '..ppp..PPP..', '..PPP..bbb..', '..bbb.......'],
  ['..ppp..ppp..', '..PPP..ppp..', '..bbb..PPP..', '.......bbb..'],
];
const LEGS_SIDE = [
  ['....pppp....', '....pPPp....', '....pPPp....', '....bbbbb...'],
  ['...pp..pp...', '..pp....pp..', '..PP....PP..', '.bbb....bbb.'],
  ['....pppp....', '....pPPp....', '....pPPp....', '....bbbbb...'],
];

function paint(rows: string[], flip = false): HTMLCanvasElement {
  const [cv, c] = canvas(12, rows.length);
  rows.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      const col = PAL[ch];
      if (!col) return;
      c.fillStyle = col;
      c.fillRect(flip ? 11 - x : x, y, 1, 1);
    });
  });
  return cv;
}

export type Frames = Record<Dir, HTMLCanvasElement[]>;

export function buildPlayer(): Frames {
  const mk = (top: string[], legs: string[][], flip = false, armSwing = false) =>
    legs.map((l, i) => {
      const t = top.slice();
      if (armSwing && i > 0) {
        // swing the hands a pixel
        t[13] = i === 1 ? '.jJjjdjjjJs.' : '.sJjjdjjjJj.';
      }
      return paint([...t, ...l], flip);
    });
  return {
    down: mk(DOWN_TOP, LEGS_FRONT, false, true),
    up: mk(UP_TOP, LEGS_FRONT, false, true),
    left: mk(SIDE_TOP, LEGS_SIDE),
    right: mk(SIDE_TOP, LEGS_SIDE, true),
  };
}
