// "Three Rounds at SydFit": an original boxing mini-game for the Office TV.
// Vishnu (red gloves) spars three rounds against The Filibuster, who talks a lot
// with his hands. Read his wind-up, slip or guard, then counter while he's open.
import { canvas } from './art';
import { drawText, measure } from './pixelfont';

const GW = 192, GH = 120, G = 106;
const ROUNDS = 3, ROUND_T = 45, MAX_HP = 100;
const PX = 81, OX = 111; // where the two boxers stand

type Sound = { blip: (f: number, d: number) => void; on: () => boolean };
type PState = 'idle' | 'jab' | 'cross' | 'guard' | 'slip' | 'hit' | 'down';
type OState = 'idle' | 'windup' | 'strike' | 'recover' | 'stunned' | 'hit' | 'down';
type Blow = 'jab' | 'hook';
type Look = { skin: string; hair: string; top: string; trunks: string; stripe: string; glove: string; cuff: string };

const YOU: Look = { skin: '#c99b74', hair: '#1b1716', top: '#c99b74', trunks: '#18181c', stripe: '#c8312c', glove: '#c8312c', cuff: '#f2f0ea' };
const HIM: Look = { skin: '#e2b48f', hair: '#7a4a24', top: '#e2b48f', trunks: '#2f5fb3', stripe: '#e0a42a', glove: '#2f5fb3', cuff: '#f2f0ea' };

const TAUNTS = ['POINT OF ORDER!', 'I YIELD NOTHING.', 'NOW, AS I WAS SAYING...', 'SECOND READING!', 'THE MEMBER IS OUT OF ORDER.'];

export function mountBox(host: HTMLElement, sound: Sound) {
  const wrap = document.createElement('div');
  wrap.className = 'box-wrap';
  const [cv, c] = canvas(GW, GH);
  cv.className = 'box-canvas';
  cv.tabIndex = 0;
  cv.setAttribute('role', 'img');
  cv.setAttribute('aria-label', 'Three Rounds at SydFit, a boxing game. Arrow left slips, arrow down guards, arrow up jabs, arrow right throws a cross. Enter starts.');
  const pads = document.createElement('div');
  pads.className = 'box-pads';
  pads.innerHTML = [
    ['slip', 'Slip', '←'], ['guard', 'Guard', '↓'], ['jab', 'Jab', '↑'], ['cross', 'Cross', '→'],
  ].map(([a, t, k]) => `<button type="button" data-act="${a}"><kbd>${k}</kbd>${t}</button>`).join('');
  wrap.append(cv, pads);
  host.appendChild(wrap);

  let best = 0;
  try { best = +(localStorage.getItem('vs-box-best') || 0); } catch {}

  let state: 'title' | 'bell' | 'fight' | 'won' | 'lost' = 'title';
  let round = 1, clock = ROUND_T, total = 0, t = 0, raf = 0, last = performance.now(), bellT = 0;
  let result = '', endT = 0;
  const you = { hp: MAX_HP, st: 100, s: 'idle' as PState, t: 0, hitDone: false, cool: 0, guardHeld: false };
  const him = { hp: MAX_HP, s: 'idle' as OState, t: 0, wait: 1.2, blow: 'jab' as Blow, taunt: '', tauntT: 0 };
  let pop: { text: string; col: string; t: number; x: number } | null = null;
  let shake = 0;
  const keys = new Set<string>();

  const say = (text: string, col = '#ffe6b0', x = 96) => { pop = { text, col, t: 0.9, x }; };
  const snd = (f: number, d: number) => { if (sound.on()) sound.blip(f, d); };
  const ding = (n: number) => { for (let i = 0; i < n; i++) setTimeout(() => snd(1320, 0.22), i * 260); };

  function reset() {
    round = 1; clock = ROUND_T; total = 0;
    Object.assign(you, { hp: MAX_HP, st: 100, s: 'idle', t: 0, cool: 0 });
    Object.assign(him, { hp: MAX_HP, s: 'idle', t: 0, wait: 1.4, taunt: '', tauntT: 0 });
    pop = null;
  }
  function start() { reset(); state = 'bell'; bellT = 1.4; ding(1); cv.focus(); }

  // Harder each round: shorter gaps and quicker wind-ups.
  const speed = () => 1 + (round - 1) * 0.22;

  const canStart = () => state === 'title' || ((state === 'won' || state === 'lost') && t - endT > 1.2);
  function act(a: string, fromPad = false) {
    if (state !== 'fight' && state !== 'bell') { if (fromPad && canStart()) start(); return; }
    if (state !== 'fight') return;
    const busy = you.s === 'jab' || you.s === 'cross' || you.s === 'hit' || you.s === 'down' || (you.s === 'slip' && you.t < 0.45);
    if (busy) return;
    if (a === 'jab' && you.st >= 12) { you.s = 'jab'; you.t = 0; you.hitDone = false; you.st -= 12; snd(330, 0.03); }
    else if (a === 'cross' && you.st >= 34) { you.s = 'cross'; you.t = 0; you.hitDone = false; you.st -= 34; snd(260, 0.05); }
    else if ((a === 'jab' || a === 'cross')) say('GASSED. BREATHE.', '#9fb4e8', 60);
    else if (a === 'slip' && you.cool <= 0) { you.s = 'slip'; you.t = 0; you.cool = 0.9; snd(500, 0.02); }
  }

  // Your punch lands on him.
  function land(power: number, kind: string) {
    const open = him.s === 'recover' || him.s === 'stunned' || him.s === 'windup';
    let dmg = power, label = kind;
    if (him.s === 'stunned') { dmg *= 2; label = 'COUNTER!'; }
    else if (!open) {
      const blockChance = kind === 'JAB' ? 0.65 : 0.55;
      if (Math.random() < blockChance) { dmg = 1; label = 'BLOCKED'; }
    }
    him.hp = Math.max(0, him.hp - dmg);
    if (label !== 'BLOCKED') {
      // A jab doesn't stop him loading up; a cross or a counter does.
      if (him.hp <= 0 || him.s !== 'windup' || dmg >= 7) { him.s = him.hp <= 0 ? 'down' : 'hit'; him.t = 0; } shake = dmg > 8 ? 0.18 : 0.08;
      snd(dmg > 8 ? 90 : 130, 0.09);
      say(label, label === 'COUNTER!' ? '#8fe3a8' : '#ffe6b0', 112);
    } else { snd(200, 0.03); say('BLOCKED', '#9fb4e8', 112); }
    if (him.hp <= 0) finish(true, 'KO');
  }

  // His punch arrives at you.
  function strike() {
    const big = him.blow === 'hook';
    if (you.s === 'slip' && you.t < 0.6) {
      him.s = 'stunned'; him.t = 0; say('SLIPPED! HIT HIM!', '#8fe3a8', 70); snd(880, 0.05); return;
    }
    if (you.s === 'guard') {
      const d = big ? 5 : 0;
      you.hp = Math.max(0, you.hp - d); say(big ? 'GUARD HELD... MOSTLY' : 'GUARD UP', '#9fb4e8', 64); snd(180, 0.04);
    } else {
      const d = big ? 13 : 7;
      you.hp = Math.max(0, you.hp - d); you.s = 'hit'; you.t = 0; shake = big ? 0.22 : 0.1;
      say(big ? 'OOF. HOOK.' : 'TAGGED', '#ff8a7a', 64); snd(big ? 70 : 110, 0.12);
    }
    if (you.hp <= 0) { you.s = 'down'; finish(false, 'KO'); }
  }

  function finish(win: boolean, how: 'KO' | 'POINTS') {
    if (state !== 'fight') return;
    state = win ? 'won' : 'lost'; endT = t;
    ding(3);
    if (win && how === 'KO') {
      result = `WINS BY KO IN ROUND ${round}`;
      const time = Math.round(total * 10) / 10;
      if (!best || time < best) { best = time; try { localStorage.setItem('vs-box-best', String(best)); } catch {} }
    } else if (how === 'POINTS') result = win ? 'WINS ON POINTS' : 'LOSES ON POINTS';
    else result = `DOWN IN ROUND ${round}`;
    if (win) { him.s = him.hp <= 0 ? 'down' : him.s; }
  }

  function update(dt: number) {
    t += dt;
    if (pop) { pop.t -= dt; if (pop.t <= 0) pop = null; }
    shake = Math.max(0, shake - dt);
    you.t += dt; him.t += dt;
    if (him.tauntT > 0) him.tauntT -= dt;
    if (state === 'bell') { bellT -= dt; if (bellT <= 0) state = 'fight'; return; }
    if (state !== 'fight') return;

    clock -= dt; total += dt;
    you.cool = Math.max(0, you.cool - dt);
    you.st = Math.min(100, you.st + (you.s === 'guard' ? 10 : 15) * dt);

    // You
    const holding = keys.has('ArrowDown') || keys.has('s') || you.guardHeld;
    if (you.s === 'idle' && holding) you.s = 'guard';
    if (you.s === 'guard' && !holding) you.s = 'idle';
    if (you.s === 'jab') { if (!you.hitDone && you.t > 0.08) { you.hitDone = true; land(3, 'JAB'); } if (you.t > 0.22) you.s = 'idle'; }
    if (you.s === 'cross') { if (!you.hitDone && you.t > 0.18) { you.hitDone = true; land(7, 'CROSS!'); } if (you.t > 0.42) you.s = 'idle'; }
    if (you.s === 'slip' && you.t > 0.7) you.s = 'idle';
    if (you.s === 'hit' && you.t > 0.35) you.s = 'idle';
    if (state !== 'fight') return;

    // Him
    const sp = speed();
    switch (him.s) {
      case 'idle':
        him.wait -= dt;
        if (him.wait <= 0) {
          him.blow = Math.random() < 0.42 + round * 0.06 ? 'hook' : 'jab';
          him.s = 'windup'; him.t = 0;
          if (Math.random() < 0.25) { him.taunt = TAUNTS[Math.floor(Math.random() * TAUNTS.length)]; him.tauntT = 1.2; }
        }
        break;
      case 'windup':
        if (him.t > (him.blow === 'hook' ? 0.8 : 0.48) / sp) { him.s = 'strike'; him.t = 0; strike(); }
        break;
      case 'strike': if (him.t > 0.14) { him.s = 'recover'; him.t = 0; } break;
      case 'recover': if (him.t > 0.38) { him.s = 'idle'; him.wait = (0.8 + Math.random() * 1.3) / sp; } break;
      case 'stunned': if (him.t > 0.95) { him.s = 'idle'; him.wait = 0.5 / sp; } break;
      case 'hit': if (him.t > 0.26) { him.s = 'idle'; him.wait = Math.max(him.wait, 0.35 / sp); } break;
    }

    if (clock <= 0) {
      if (round < ROUNDS) {
        round++; clock = ROUND_T; state = 'bell'; bellT = 1.6; ding(2);
        you.hp = Math.min(MAX_HP, you.hp + 15); him.hp = Math.min(MAX_HP, him.hp + 10);
        you.s = 'idle'; him.s = 'idle'; him.wait = 1;
      } else finish(you.hp >= him.hp, 'POINTS');
    }
  }

  // ───── drawing ─────
  function boxer(cx: number, f: 1 | -1, look: Look, pose: string, pt: number, glow = '') {
    const r = (dx: number, dy: number, w: number, h: number, col: string) => {
      c.fillStyle = col; c.fillRect(f > 0 ? cx + dx : cx - dx - w, G + dy, w, h);
    };
    if (pose === 'down') {
      r(-14, -3, 30, 1, 'rgba(0,0,0,.3)');
      r(-14, -7, 10, 4, look.trunks); r(-4, -8, 12, 5, look.top); r(8, -9, 7, 6, look.skin); r(13, -9, 2, 6, look.hair);
      r(-22, -6, 8, 3, look.skin); r(2, -12, 5, 4, look.glove); r(-2, -4, 5, 4, look.glove);
      return;
    }
    const bob = pose === 'idle' || pose === 'guard' ? Math.round(Math.sin(t * 6 + cx) * 0.7) : 0;
    const lean = pose === 'slip' ? -5 : pose === 'hit' ? -3 : pose === 'jab' || pose === 'cross' ? 2 : pose === 'windup' ? -2 : 0;
    const crouch = pose === 'slip' ? 3 : 0;
    // shadow + legs
    r(-9, -1, 20, 1, 'rgba(0,0,0,.3)');
    const stance = pose === 'jab' || pose === 'cross' ? 2 : 0;
    r(-7 - stance, -16, 3, 15, look.skin); r(3 + stance, -16, 3, 15, look.skin);
    r(-8 - stance, -3, 5, 3, '#f2f0ea'); r(3 + stance, -3, 5, 3, '#f2f0ea'); // boots
    // trunks
    r(-6, -23 + crouch, 12, 8, look.trunks); r(-6, -23 + crouch, 12, 1, look.stripe); r(-6, -17 + crouch, 1, 2, look.stripe); r(5, -17 + crouch, 1, 2, look.stripe);
    // torso
    const ty = -37 + crouch + bob;
    r(-5 + Math.round(lean / 2), ty, 11, 14, look.top);
    r(-3 + Math.round(lean / 2), ty + 4, 6, 1, 'rgba(0,0,0,.12)');
    // head
    const hx = -3 + lean, hy = ty - 10;
    r(hx, hy, 8, 9, look.skin); r(hx, hy, 8, 2, look.hair); r(hx - 1, hy + 1, 2, 4, look.hair);
    r(hx + 6, hy + 4, 1, 1, '#141218'); // eye
    if (pose === 'hit') r(hx + 5, hy + 6, 3, 1, '#7a1d1a');
    // arms + gloves
    const glove = (gx: number, gy: number, armFrom: number) => {
      const lo = Math.min(armFrom, gx), w = Math.abs(gx - armFrom);
      if (w > 0) r(lo, gy + 2, w, 2, look.skin);
      r(gx, gy, 6, 6, look.glove); r(gx, gy + 5, 6, 1, 'rgba(0,0,0,.25)');
      r(f > 0 ? gx : gx + 5, gy + 1, 1, 4, look.cuff);
      if (glow) { r(gx - 1, gy - 1, 8, 1, glow); r(gx - 1, gy + 6, 8, 1, glow); r(gx - 1, gy, 1, 6, glow); r(gx + 6, gy, 1, 6, glow); }
    };
    const sx = 2 + Math.round(lean / 2);
    if (pose === 'jab') { glove(sx + 13 + Math.min(4, Math.round(pt * 50)), ty - 4, sx + 4); glove(sx + 3, ty - 2, sx); }
    else if (pose === 'cross') { glove(sx + 4, ty - 6, sx); glove(sx + 15 + Math.min(3, Math.round(pt * 30)), ty - 3, sx + 2); }
    else if (pose === 'guard') { glove(hx + 6, hy + 1, sx); glove(hx + 5, hy + 7, sx); }
    else if (pose === 'windup') { glove(sx - 6, ty - 1, sx); glove(sx + 5, ty - 6, sx); }
    else if (pose === 'strike') { glove(sx + 16, ty - 4, sx + 3); glove(sx + 3, ty - 1, sx); }
    else if (pose === 'hit') { glove(sx + 2, ty + 2, sx); glove(sx + 6, ty - 1, sx); }
    else { glove(sx + 8, ty - 7 + bob, sx); glove(sx + 3, ty - 1, sx); }
  }

  function bar(x: number, y: number, w: number, v: number, col: string, right = false) {
    c.fillStyle = '#000'; c.fillRect(x - 1, y - 1, w + 2, 6);
    c.fillStyle = '#3a1d1d'; c.fillRect(x, y, w, 4);
    const fw = Math.round((w * v) / 100);
    c.fillStyle = col; c.fillRect(right ? x + w - fw : x, y, fw, 4);
  }

  const center = (text: string, y: number, col: string) => drawText(c, text, Math.round((GW - measure(text)) / 2), y, col, '#000');

  function scene() {
    // the gym: brick wall, banner, ring
    c.fillStyle = '#2a1f1d'; c.fillRect(0, 0, GW, GH);
    c.fillStyle = '#33251f';
    for (let y = 14; y < 62; y += 6) for (let x = (y / 6) % 2 ? 0 : 6; x < GW; x += 12) c.fillRect(x, y, 11, 5);
    c.fillStyle = '#141014'; c.fillRect(30, 15, 46, 16);
    c.fillStyle = '#c8312c'; c.fillRect(31, 16, 44, 14);
    drawText(c, 'SYDFIT', 53 - Math.round(measure('SYDFIT') / 2), 17, '#f2f0ea');
    drawText(c, 'BOXING', 53 - Math.round(measure('BOXING') / 2), 24, '#ffd5c9');
    c.fillStyle = '#141014'; c.fillRect(118, 16, 40, 14); c.fillStyle = '#e9e3d6'; c.fillRect(119, 17, 38, 12);
    drawText(c, 'HANDS UP', 138 - Math.round(measure('HANDS UP') / 2), 18, '#2b2622');
    drawText(c, 'CHIN DOWN', 138 - Math.round(measure('CHIN DOWN') / 2), 24, '#8e1c17');
    // heavy bags in the background
    for (const bx of [18, 168]) { c.fillStyle = '#555'; c.fillRect(bx + 3, 12, 1, 14); c.fillStyle = '#6b1e1c'; c.fillRect(bx, 26, 7, 22); c.fillStyle = '#4e1514'; c.fillRect(bx, 44, 7, 4); }
    // canvas floor + apron
    c.fillStyle = '#c9c0ad'; c.fillRect(0, 70, GW, 40);
    c.fillStyle = '#b9b09c'; for (let y = 74; y < 110; y += 6) c.fillRect(0, y, GW, 1);
    c.fillStyle = '#7b1e1c'; c.fillRect(0, 108, GW, 12);
    // posts and ropes (back)
    c.fillStyle = '#1e1e24'; c.fillRect(8, 44, 4, 66); c.fillRect(180, 44, 4, 66);
    c.fillStyle = '#e9e3d6'; c.fillRect(10, 50, 172, 2); c.fillRect(10, 59, 172, 2); c.fillRect(10, 68, 172, 2);
  }

  function draw() {
    c.save();
    if (shake > 0) c.translate(Math.round((Math.random() - 0.5) * 3), Math.round((Math.random() - 0.5) * 2));
    scene();

    const pp = state === 'lost' && you.hp <= 0 ? 'down' : you.s;
    const hp = him.s === 'down' || (state === 'won' && him.hp <= 0) ? 'down' : him.s === 'stunned' ? 'hit' : him.s === 'recover' ? 'idle' : him.s;
    boxer(OX, -1, HIM, hp, him.t, him.s === 'windup' ? (him.blow === 'hook' ? '#ff7a3a' : '#ffe6b0') : '');
    boxer(PX, 1, YOU, pp, you.t);
    // front rope
    c.fillStyle = 'rgba(233,227,214,.85)'; c.fillRect(0, 88, GW, 2);
    c.restore();

    // HUD
    c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(0, 0, GW, 12);
    drawText(c, 'VISHNU', 9, 1, '#ffe6b0');
    bar(9, 7, 66, you.hp, '#e2463b');
    c.fillStyle = '#7fb3ff'; c.fillRect(9, 11, Math.round(66 * you.st / 100), 1);
    const nm = 'THE FILIBUSTER';
    drawText(c, nm, GW - measure(nm) - 9, 1, '#ffe6b0');
    bar(GW - 75, 7, 66, him.hp, '#e2463b', true);
    const rd = `R${round}`, tm = `${Math.max(0, Math.ceil(clock))}`;
    drawText(c, rd, 96 - Math.round(measure(rd) / 2), 1, '#ffc46b');
    c.fillStyle = '#000'; c.fillRect(84, 14, 24, 9);
    drawText(c, tm, 96 - Math.round(measure(tm) / 2), 16, clock < 10 ? '#ff8a7a' : '#f2f0ea');

    if (him.tauntT > 0 && state === 'fight') {
      const w = measure(him.taunt) + 6, x = Math.min(GW - w - 2, OX - Math.round(w / 2) + 6);
      c.fillStyle = '#f2f0ea'; c.fillRect(x, 46, w, 9); c.fillStyle = '#000'; c.fillRect(x, 55, w, 1);
      drawText(c, him.taunt, x + 3, 48, '#2b2622');
    }
    if (pop && state === 'fight') drawText(c, pop.text, Math.max(2, Math.min(GW - measure(pop.text) - 2, pop.x - Math.round(measure(pop.text) / 2))), 44 - Math.round((0.9 - pop.t) * 8), pop.col, '#000');

    if (state === 'bell') {
      c.fillStyle = 'rgba(8,10,20,.55)'; c.fillRect(0, 46, GW, 22);
      center(`ROUND ${round}`, 50, '#ffc46b'); center(round === ROUNDS ? 'FINAL ROUND' : 'TOUCH GLOVES', 58, '#f2f0ea');
    }
    if (state === 'title' || state === 'won' || state === 'lost') {
      c.fillStyle = 'rgba(8,10,20,.78)'; c.fillRect(0, 12, GW, GH - 12);
      if (state === 'title') {
        center('THREE ROUNDS AT SYDFIT', 20, '#ffc46b');
        center('VISHNU VS. THE FILIBUSTER', 30, '#f2f0ea');
        center('YELLOW GLOVES: QUICK JAB. ORANGE: BIG HOOK.', 44, '#9fb4e8');
        center('SLIP IT AND HE IS WIDE OPEN.', 52, '#9fb4e8');
        center('LEFT  SLIP      DOWN  GUARD', 66, '#f2f0ea');
        center('UP    JAB       RIGHT CROSS', 74, '#f2f0ea');
        if (best) center(`FASTEST KO: ${best.toFixed(1)}S`, 88, '#8fe3a8');
        if (Math.floor(t * 2) % 2) center('PRESS ENTER OR TAP TO GLOVE UP', 102, '#ffc46b');
      } else {
        center(state === 'won' ? 'WINNER' : 'NOT TONIGHT', 26, state === 'won' ? '#8fe3a8' : '#ff8a7a');
        center(`VISHNU ${result}`, 40, '#f2f0ea');
        if (state === 'won' && result.includes("KO")) center(`TIME ${total.toFixed(1)}S`, 50, '#f2f0ea');
        if (state === 'lost') center('COACH SAYS: HANDS UP. AGAIN.', 50, '#f2f0ea');
        if (best) center(`FASTEST KO: ${best.toFixed(1)}S`, 66, '#ffc46b');
        if (Math.floor(t * 2) % 2) center('ENTER OR TAP FOR A REMATCH', 90, '#ffc46b');
      }
    }
  }

  function loop(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    update(dt); draw();
    raf = requestAnimationFrame(loop);
  }
  raf = requestAnimationFrame(loop);

  const MAP: Record<string, string> = {
    ArrowLeft: 'slip', a: 'slip', ArrowUp: 'jab', w: 'jab', j: 'jab', ' ': 'jab', ArrowRight: 'cross', d: 'cross', k: 'cross',
  };
  const inGame = () => document.activeElement === cv || wrap.contains(document.activeElement);
  const kd = (e: KeyboardEvent) => {
    if (!inGame()) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (k === 'Enter') { e.preventDefault(); if (canStart()) start(); return; }
    if (k === 'ArrowDown' || k === 's') { keys.add(k); e.preventDefault(); return; }
    if (MAP[k]) { e.preventDefault(); if (!e.repeat) act(MAP[k]); }
  };
  const ku = (e: KeyboardEvent) => keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
  addEventListener('keydown', kd);
  addEventListener('keyup', ku);
  cv.addEventListener('pointerdown', () => { cv.focus(); if (canStart()) start(); });
  pads.addEventListener('pointerdown', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-act]');
    if (!b) return;
    e.preventDefault();
    if (b.dataset.act === 'guard') { you.guardHeld = true; if (canStart()) start(); }
    else act(b.dataset.act!, true);
  });
  const release = () => { you.guardHeld = false; };
  pads.addEventListener('pointerup', release);
  pads.addEventListener('pointerleave', release);
  pads.addEventListener('pointercancel', release);
  // Keyboard users on the buttons: Enter/Space on a button triggers click.
  pads.addEventListener('click', (e) => {
    if ((e as PointerEvent).pointerType) return; // handled by pointerdown
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-act]');
    if (b && b.dataset.act !== 'guard') act(b.dataset.act!, true);
  });

  return () => { cancelAnimationFrame(raf); removeEventListener('keydown', kd); removeEventListener('keyup', ku); wrap.remove(); };
}
