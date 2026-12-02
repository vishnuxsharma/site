// Behaviour for the Act. Deliberately small: language switch, copy-email, and a few
// things that stay out of sight until someone goes looking (⌘K palette, shortcuts).
import { mountPalette, type Action } from './palette';
import { url } from './url';
import { applyPrivateBill } from './forbill';
import { wireTracking } from './track';

applyPrivateBill();
wireTracking();

const $ = <E extends Element = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<E>(s);
const $$ = <E extends Element = HTMLElement>(s: string, r: ParentNode = document) => [...r.querySelectorAll<E>(s)];
const store = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch {} },
};
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const doc = $('[data-email]')!;
const EMAIL = doc.dataset.email!;
const LINKEDIN = doc.dataset.linkedin!;
const REPO = doc.dataset.repo!;

// ───────────── note (toast) ─────────────
const toastEl = $('#toast');
let toastT = 0;
function toast(msg: string) {
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.classList.add('on');
  clearTimeout(toastT);
  toastT = window.setTimeout(() => toastEl.classList.remove('on'), 2200);
}

// ───────────── language ─────────────
function setLang(lang: string, save = true) {
  document.body.dataset.lang = lang;
  document.documentElement.lang = lang;
  $$<HTMLAnchorElement>('[data-lang]').forEach((a) => a.toggleAttribute('aria-current', a.dataset.lang === lang));
  if (save) store.set('vs-lang', lang);
}
$$<HTMLAnchorElement>('[data-lang]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); setLang(a.dataset.lang!); }));
const saved = store.get('vs-lang');
setLang(saved === 'fr' ? 'fr' : 'en', false);

// ───────────── copy email ─────────────
async function copyEmail() {
  try { await navigator.clipboard.writeText(EMAIL); toast(`Copied ${EMAIL}`); }
  catch { location.href = `mailto:${EMAIL}`; }
}
$$('[data-copy-email]').forEach((b) => b.addEventListener('click', copyEmail));

// ───────────── hidden: palette + standing orders ─────────────
const sections = $$<HTMLElement>('.prov[id]');
const go = (el: Element | null) => el?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
const palette = mountPalette(() => {
  const a: Action[] = [
    ...sections.map((s) => ({ id: s.id, group: 'Sections', label: `${s.dataset.num}. ${s.dataset.title}`, keywords: s.dataset.title, run: () => go(s) })),
    { id: 'sched', group: 'Sections', label: 'Schedule: amendments', keywords: 'career history timeline', run: () => go($('#schedule')) },
    { id: 'office', group: 'Go', label: 'Enter the Office', keywords: 'game pixel cat', run: () => { location.href = url('/office/'); } },
    { id: 'bill', group: 'Go', label: 'The bill as tabled (print edition)', keywords: 'faithful pdf print', run: () => { location.href = url('/bill/'); } },
    { id: 'en', group: 'Language', label: 'English', run: () => setLang('en') },
    { id: 'fr', group: 'Language', label: 'Français', keywords: 'french', run: () => setLang('fr') },
    { id: 'copy', group: 'Contact', label: `Copy email (${EMAIL})`, run: copyEmail },
    { id: 'li', group: 'Contact', label: 'LinkedIn', run: () => window.open(LINKEDIN, '_blank', 'noopener') },
    { id: 'print', group: 'Other', label: 'Print this page', run: () => print() },
    { id: 'json', group: 'Other', label: 'Machine-readable edition (act.json)', run: () => window.open(url('/act.json'), '_blank') },
    { id: 'src', group: 'Other', label: 'Source code', run: () => window.open(REPO, '_blank', 'noopener') },
  ];
  return a;
});

const help = $<HTMLDialogElement>('#keys');
help?.addEventListener('click', (e) => { if (e.target === help) help.close(); });
function jump(dir: 1 | -1) {
  const y = 120;
  const idx = sections.findIndex((s) => s.getBoundingClientRect().top > y + 4);
  const cur = idx < 0 ? sections.length : idx;
  go(sections[Math.max(0, Math.min(sections.length - 1, dir > 0 ? cur : cur - 2))]);
}
addEventListener('keydown', (e) => {
  const typing = (e.target as HTMLElement).closest('input, textarea, select, [contenteditable]');
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); palette.isOpen() ? palette.close() : palette.open(); return; }
  if (typing || palette.isOpen() || e.metaKey || e.ctrlKey || e.altKey) return;
  switch (e.key) {
    case '/': e.preventDefault(); palette.open(); break;
    case '?': help && (help.open ? help.close() : help.showModal()); break;
    case 'j': jump(1); break;
    case 'k': jump(-1); break;
    case 'l': setLang(document.body.dataset.lang === 'en' ? 'fr' : 'en'); break;
    case 'o': location.href = url('/office/'); break;
  }
});
