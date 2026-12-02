// Client behaviour for the Act: lenses, language, theme, live status bar, rail,
// count-ups, the press pass, the command palette and keyboard shortcuts.
import { mountPalette, type Action } from './palette';
import { url } from './url';

const $ = <E extends Element = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<E>(s);
const $$ = <E extends Element = HTMLElement>(s: string, r: ParentNode = document) => [...r.querySelectorAll<E>(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch {} },
};
const body = document.body;
const bill = $('.bill')!;
const EMAIL = bill.dataset.email!;
const LINKEDIN = bill.dataset.linkedin!;

// ───────────── toast ─────────────
const toastEl = $('#toast')!;
let toastT = 0;
function toast(msg: string) {
  toastEl.textContent = msg;
  toastEl.classList.add('on');
  clearTimeout(toastT);
  toastT = window.setTimeout(() => toastEl.classList.remove('on'), 2200);
}

// ───────────── segmented controls with a sliding thumb ─────────────
function syncThumb(group: HTMLElement) {
  const on = $<HTMLElement>('[aria-pressed="true"]', group);
  const thumb = $<HTMLElement>('.thumb', group);
  if (!on || !thumb || !on.offsetParent) return;
  thumb.style.width = `${on.offsetWidth}px`;
  thumb.style.transform = `translateX(${on.offsetLeft}px)`;
}
const segs = $$('.seg');
addEventListener('resize', () => segs.forEach(syncThumb));
document.fonts?.ready.then(() => segs.forEach(syncThumb));

// ───────────── lens ─────────────
const LENSES = ['all', 'recruiter', 'founder', 'policy'] as const;
function setLens(lens: string) {
  bill.dataset.lens = lens;
  $$<HTMLButtonElement>('[data-lens]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lens === lens)));
  $$('.row.clause, .chips li').forEach((el) => {
    const ls = (el.dataset.lenses || '').split(' ').filter(Boolean);
    el.classList.toggle('lit', lens !== 'all' && ls.includes(lens));
    el.classList.toggle('dim', lens !== 'all' && ls.length > 0 && !ls.includes(lens));
  });
  segs.forEach(syncThumb);
}
$$<HTMLButtonElement>('[data-lens]').forEach((b) => b.addEventListener('click', () => {
  setLens(b.dataset.lens!);
  if (b.dataset.lens !== 'all') $('.row.lit')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
}));

// ───────────── language ─────────────
const LANGS = ['en', 'both', 'fr'] as const;
function setLang(lang: string, save = true) {
  if (lang === 'both' && matchMedia('(max-width: 900px)').matches) lang = 'en';
  body.dataset.lang = lang;
  $$<HTMLButtonElement>('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
  document.documentElement.lang = lang === 'fr' ? 'fr' : 'en';
  if (save) store.set('vs-lang', lang);
  segs.forEach(syncThumb);
}
$$<HTMLButtonElement>('[data-lang]').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.lang!)));
setLang(store.get('vs-lang') || (matchMedia('(max-width: 900px)').matches ? 'en' : 'both'), false);

// ───────────── theme ─────────────
function currentTheme() {
  const t = document.documentElement.dataset.theme;
  if (t) return t;
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
function setTheme(t: 'light' | 'dark') {
  document.documentElement.dataset.theme = t;
  store.set('vs-theme', t);
  $('#theme')?.setAttribute('aria-pressed', String(t === 'dark'));
}
$('#theme')?.addEventListener('click', () => {
  const next = currentTheme() === 'dark' ? 'light' : 'dark';
  const go = () => setTheme(next);
  // circular reveal from the switch, where supported
  const d = document as any;
  if (d.startViewTransition && !reduced) {
    const r = $('#theme')!.getBoundingClientRect();
    document.documentElement.style.setProperty('--vt-x', `${r.left + r.width / 2}px`);
    document.documentElement.style.setProperty('--vt-y', `${r.top + r.height / 2}px`);
    document.documentElement.classList.add('theme-vt');
    d.startViewTransition(go).finished.finally(() => document.documentElement.classList.remove('theme-vt'));
  } else go();
});
$('#theme')?.setAttribute('aria-pressed', String(currentTheme() === 'dark'));

// ───────────── live status bar: Ottawa time + sitting ─────────────
const clock = $('#clock');
const sitting = $('#sitting');
function tick() {
  const now = new Date();
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Toronto', hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short', hour12: false,
  }).formatToParts(now).map((p) => [p.type, p.value]));
  if (clock) clock.textContent = `${parts.weekday} ${parts.hour}:${parts.minute}:${parts.second}`;
  const h = +parts.hour, wd = parts.weekday;
  const open = !['Sat', 'Sun'].includes(wd) && h >= 9 && h < 18;
  if (sitting) {
    sitting.textContent = open ? 'IN SESSION' : 'ADJOURNED';
    sitting.parentElement!.classList.toggle('open', open);
  }
}
tick();
setInterval(tick, 1000);

// ───────────── readings tracker ─────────────
const fill = $('.readings-fill');
if (fill) {
  const stages = $$('.readings li');
  const now = Date.now();
  let pos = 0;
  for (let i = 0; i < stages.length - 1; i++) {
    const a = +new Date(stages[i].dataset.date!), b = +new Date(stages[i + 1].dataset.date!);
    if (now >= b) { pos = i + 1; continue; }
    if (now >= a) pos = i + (now - a) / (b - a);
    break;
  }
  const pct = pos / (stages.length - 1);
  requestAnimationFrame(() => fill.style.setProperty('--p', String(pct)));
  stages.forEach((li, i) => li.classList.toggle('done', i <= Math.floor(pos)));
  const you = $('.readings-you');
  you?.style.setProperty('--p', String(pct));
}

// ───────────── reveal + count-up ─────────────
function countUp(el: HTMLElement) {
  const raw = el.dataset.count!;
  const m = raw.match(/^(\D*)([\d.]+)(.*)$/);
  if (!m || reduced) { el.textContent = raw; return; }
  const [, pre, num, post] = m;
  const target = parseFloat(num);
  const t0 = performance.now(), dur = 1100;
  const step = (t: number) => {
    const k = Math.min(1, (t - t0) / dur);
    const e = 1 - Math.pow(1 - k, 4);
    el.textContent = `${pre}${Math.round(target * e)}${post}`;
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
const io = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (!e.isIntersecting) return;
    const el = e.target as HTMLElement;
    el.classList.add('in');
    $$<HTMLElement>('[data-count]', el).forEach(countUp);
    io.unobserve(el);
  });
}, { rootMargin: '0px 0px -8% 0px' });
$$('.reveal').forEach((el) => io.observe(el));

// ───────────── section rail (scroll spy) ─────────────
const rows = $$<HTMLElement>('.row.clause[id]');
const railLinks = new Map($$<HTMLAnchorElement>('.rail a').map((a) => [a.getAttribute('href')!.slice(1), a]));
const railFill = $('.rail-fill');
let active = '';
function spy() {
  const y = innerHeight * 0.35;
  let cur = rows[0]?.id || '';
  for (const r of rows) if (r.getBoundingClientRect().top < y) cur = r.id;
  if (cur !== active) {
    railLinks.get(active)?.removeAttribute('aria-current');
    railLinks.get(cur)?.setAttribute('aria-current', 'true');
    active = cur;
  }
  const b = $('.body')!.getBoundingClientRect();
  const k = Math.min(1, Math.max(0, (y - b.top) / b.height));
  railFill?.style.setProperty('--k', k.toFixed(3));
  $('.progress')?.style.setProperty('--k', String(Math.min(1, scrollY / (document.documentElement.scrollHeight - innerHeight))));
}
addEventListener('scroll', spy, { passive: true });
spy();

function jump(dir: 1 | -1) {
  const idx = rows.findIndex((r) => r.id === active);
  const next = rows[Math.max(0, Math.min(rows.length - 1, idx + dir))];
  next?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  next?.classList.add('flash');
  setTimeout(() => next?.classList.remove('flash'), 900);
}

// ───────────── press pass tilt ─────────────
const pass = $('.pass');
if (pass && !reduced && matchMedia('(hover: hover)').matches) {
  pass.addEventListener('pointermove', (e) => {
    const r = pass.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    pass.style.setProperty('--ry', `${(x - 0.5) * 18}deg`);
    pass.style.setProperty('--rx', `${(0.5 - y) * 14}deg`);
    pass.style.setProperty('--gx', `${x * 100}%`);
    pass.style.setProperty('--gy', `${y * 100}%`);
  });
  pass.addEventListener('pointerleave', () => {
    pass.style.setProperty('--rx', '0deg');
    pass.style.setProperty('--ry', '0deg');
  });
}

// ───────────── copy email ─────────────
async function copyEmail() {
  try { await navigator.clipboard.writeText(EMAIL); toast(`Copied ${EMAIL}`); }
  catch { location.href = `mailto:${EMAIL}`; }
}
$$('[data-copy-email]').forEach((b) => b.addEventListener('click', copyEmail));

// ───────────── command palette ─────────────
const goOffice = (hash = '') => { location.href = url('/office/') + hash; };
const palette = mountPalette(() => {
  const a: Action[] = [
    { id: 'office', group: 'Go', label: 'Enter the Office', hint: 'O', keywords: 'game play pixel', run: () => goOffice() },
    { id: 'sign', group: 'Go', label: 'Sign a bill at the desk', keywords: 'contact certificate royal assent', run: () => goOffice('#desk') },
    { id: 'records', group: 'Go', label: 'Put a record on (Office)', keywords: 'music spotify frank ocean', run: () => goOffice('#records') },
    { id: 'top', group: 'Go', label: 'Back to the top', hint: 'G', run: () => scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }) },
    ...rows.map((r) => ({
      id: r.id, group: 'Sections', label: `§ ${r.dataset.num} · ${r.dataset.title}`,
      keywords: r.dataset.title || '',
      run: () => { r.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' }); r.classList.add('flash'); setTimeout(() => r.classList.remove('flash'), 900); },
    })),
    { id: 'sched', group: 'Sections', label: 'Schedule · career history as a commit graph', keywords: 'git log amendments timeline', run: () => $('#schedule')?.scrollIntoView({ behavior: 'smooth' }) },
    ...LENSES.map((l) => ({ id: `lens-${l}`, group: 'Read as', label: `Read as: ${l === 'all' ? 'Everything' : l[0].toUpperCase() + l.slice(1)}`, hint: l === 'all' ? '' : '', run: () => setLens(l) })),
    { id: 'en', group: 'Language', label: 'English only', hint: 'L', run: () => setLang('en') },
    { id: 'fr', group: 'Language', label: 'Français seulement', hint: 'L', keywords: 'french', run: () => setLang('fr') },
    { id: 'both', group: 'Language', label: 'Side by side (EN | FR)', keywords: 'bilingual', run: () => setLang('both') },
    { id: 'theme', group: 'Display', label: `Switch to ${currentTheme() === 'dark' ? 'light' : 'dark'} mode`, hint: 'T', run: () => $('#theme')?.dispatchEvent(new Event('click')) },
    { id: 'print', group: 'Display', label: 'Print / save as PDF résumé', hint: '⌘P', keywords: 'resume cv pdf', run: () => print() },
    { id: 'copy', group: 'Contact', label: `Copy email (${EMAIL})`, run: copyEmail },
    { id: 'mail', group: 'Contact', label: 'Write an email', run: () => { location.href = `mailto:${EMAIL}`; } },
    { id: 'li', group: 'Contact', label: 'Open LinkedIn', run: () => window.open(LINKEDIN, '_blank', 'noopener') },
    { id: 'json', group: 'Developer', label: 'View machine-readable edition (act.json)', keywords: 'api data', run: () => window.open(url('/act.json'), '_blank') },
    { id: 'src', group: 'Developer', label: 'View source on GitHub', keywords: 'code repo', run: () => window.open(bill.dataset.repo!, '_blank', 'noopener') },
    { id: 'keys', group: 'Developer', label: 'Keyboard shortcuts', hint: '?', run: () => toggleHelp(true) },
  ];
  return a;
});
$$('[data-palette]').forEach((b) => b.addEventListener('click', () => palette.open()));

// ───────────── keyboard ─────────────
const help = $<HTMLDialogElement>('#keys')!;
function toggleHelp(on?: boolean) {
  const show = on ?? !help.open;
  if (show && !help.open) help.showModal();
  else if (!show && help.open) help.close();
}
help.addEventListener('click', (e) => { if (e.target === help) help.close(); });
addEventListener('keydown', (e) => {
  const typing = (e.target as HTMLElement).closest('input, textarea, select, [contenteditable]');
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); palette.isOpen() ? palette.close() : palette.open(); return; }
  if (typing || palette.isOpen() || e.metaKey || e.ctrlKey || e.altKey) return;
  switch (e.key) {
    case '/': e.preventDefault(); palette.open(); break;
    case '?': toggleHelp(); break;
    case 'j': jump(1); break;
    case 'k': jump(-1); break;
    case 'g': scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }); break;
    case 'o': goOffice(); break;
    case 't': $('#theme')?.dispatchEvent(new Event('click')); break;
    case 'l': setLang(LANGS[(LANGS.indexOf(body.dataset.lang as any) + 1) % LANGS.length]); toast(`Language: ${body.dataset.lang === 'both' ? 'EN | FR' : body.dataset.lang!.toUpperCase()}`); break;
    case '1': case '2': case '3': case '4': setLens(LENSES[+e.key - 1]); toast(`Read as: ${$(`[data-lens="${LENSES[+e.key - 1]}"]`)?.textContent}`); break;
  }
});

segs.forEach(syncThumb);
