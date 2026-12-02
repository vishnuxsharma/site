// Private bills: ?for=Company retitles the Act for one employer. Text only, escaped by
// construction (textContent), and limited to a conservative character set.
import { track } from './track';

export function employer(): string | null {
  const raw = new URLSearchParams(location.search).get('for');
  if (!raw) return null;
  const clean = raw.replace(/[^\p{L}\p{N} &.,'’()\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 60);
  return clean.length >= 2 ? clean : null;
}

export function applyPrivateBill() {
  const who = employer();
  if (!who) return null;
  document.querySelectorAll<HTMLElement>('[data-for-name]').forEach((el) => (el.textContent = who));
  document.querySelectorAll<HTMLElement>('[data-for-show]').forEach((el) => (el.hidden = false));
  document.querySelectorAll<HTMLElement>('[data-for-hide]').forEach((el) => (el.hidden = true));
  document.title = `An Act respecting a co-op placement with ${who} · Vishnu Sharma`;
  track(`for/${who.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`);
  // keep ?for= on internal links so the Office and print edition stay personalised
  document.querySelectorAll<HTMLAnchorElement>('a[data-keep-for]').forEach((a) => {
    const u = new URL(a.href, location.href);
    u.searchParams.set('for', who);
    a.href = u.toString();
  });
  return who;
}
