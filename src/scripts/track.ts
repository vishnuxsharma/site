// Anonymous event counting through GoatCounter, when it is configured. No-op otherwise.
export function track(name: string) {
  try {
    const gc = (window as any).goatcounter;
    if (gc && typeof gc.count === 'function') gc.count({ path: name, title: name, event: true });
  } catch {}
}

/** Count clicks on any element with data-track="event-name". */
export function wireTracking(root: ParentNode = document) {
  root.addEventListener('click', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-track]');
    if (el) track(el.dataset.track!);
  });
}
