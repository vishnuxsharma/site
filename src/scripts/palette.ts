// ⌘K command palette: fuzzy search over actions, arrow keys, Enter to run.
// No dependencies; ~4 KB. Used on the Act page.

export interface Action {
  id: string;
  label: string;
  group: string;
  hint?: string; // shortcut or extra text shown on the right
  keywords?: string;
  run: () => void;
}

function fuzzy(q: string, t: string): number {
  // tight subsequence: letters in order, with a cap on how spread out they can be
  let ti = 0, first = -1, s = 0, run = 0;
  for (const ch of q) {
    const at = t.indexOf(ch, ti);
    if (at < 0) return 0;
    if (first < 0) first = at;
    run = at === ti ? run + 1 : 0;
    s += 1 + run * 2 + (at === 0 || /[\s·§(]/.test(t[at - 1]) ? 3 : 0);
    ti = at + 1;
  }
  return ti - first > q.length * 3 ? 0 : s;
}

function score(q: string, a: { label: string; group: string; keywords?: string }): number {
  if (!q) return 1;
  q = q.toLowerCase();
  const label = a.label.toLowerCase();
  const at = label.indexOf(q);
  if (at >= 0) return 200 - at + (at === 0 || /[\s·§(]/.test(label[at - 1]) ? 60 : 0);
  const kw = `${a.group} ${a.keywords || ''}`.toLowerCase();
  if (kw.includes(q)) return 80;
  return fuzzy(q, label);
}

export function mountPalette(actions: () => Action[]) {
  const root = document.createElement('div');
  root.className = 'pal';
  root.hidden = true;
  root.innerHTML = `
    <div class="pal-scrim" data-close></div>
    <div class="pal-box" role="dialog" aria-modal="true" aria-label="Command palette">
      <div class="pal-in">
        <span class="pal-prompt" aria-hidden="true">§</span>
        <input type="text" placeholder="Jump to a section, switch language, enter the Office…" aria-label="Search commands" autocomplete="off" spellcheck="false" />
        <kbd>esc</kbd>
      </div>
      <ul class="pal-list" role="listbox"></ul>
      <div class="pal-foot"><span><kbd>↑</kbd><kbd>↓</kbd> navigate</span><span><kbd>↵</kbd> run</span><span><kbd>?</kbd> shortcuts</span></div>
    </div>`;
  document.body.appendChild(root);
  const input = root.querySelector('input')!;
  const list = root.querySelector<HTMLUListElement>('.pal-list')!;
  let items: Action[] = [];
  let sel = 0;
  let lastFocus: Element | null = null;

  function render() {
    const q = input.value.trim();
    items = actions()
      .map((a) => ({ a, s: score(q, a) }))
      .filter((x) => x.s > 0)
      .sort((x, y) => (q ? y.s - x.s : 0))
      .map((x) => x.a)
      .slice(0, 40);
    sel = Math.min(sel, Math.max(0, items.length - 1));
    let group = '';
    list.innerHTML = items.length
      ? items.map((a, i) => {
          const g = !q && a.group !== group ? `<li class="pal-g" role="presentation">${(group = a.group)}</li>` : '';
          return `${g}<li role="option" id="pal-${i}" data-i="${i}" aria-selected="${i === sel}"><span>${a.label}</span>${a.hint ? `<em>${a.hint}</em>` : ''}</li>`;
        }).join('')
      : `<li class="pal-empty">No matching clause. Try “office”, “French” or “Armodilo”.</li>`;
    input.setAttribute('aria-activedescendant', `pal-${sel}`);
    list.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }

  function open() {
    lastFocus = document.activeElement;
    root.hidden = false;
    input.value = '';
    sel = 0;
    render();
    requestAnimationFrame(() => input.focus());
  }
  function close() {
    root.hidden = true;
    (lastFocus as HTMLElement | null)?.focus?.();
  }
  function run(i: number) {
    const a = items[i];
    if (!a) return;
    close();
    a.run();
  }

  input.addEventListener('input', () => { sel = 0; render(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { sel = (sel + 1) % Math.max(1, items.length); render(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { sel = (sel - 1 + items.length) % Math.max(1, items.length); render(); e.preventDefault(); }
    else if (e.key === 'Enter') { run(sel); e.preventDefault(); }
    else if (e.key === 'Escape') { close(); e.preventDefault(); }
  });
  list.addEventListener('pointermove', (e) => {
    const li = (e.target as HTMLElement).closest<HTMLElement>('[data-i]');
    if (li && +li.dataset.i! !== sel) { sel = +li.dataset.i!; list.querySelectorAll('[aria-selected]').forEach((n) => n.setAttribute('aria-selected', String(n === li))); }
  });
  list.addEventListener('click', (e) => {
    const li = (e.target as HTMLElement).closest<HTMLElement>('[data-i]');
    if (li) run(+li.dataset.i!);
  });
  root.addEventListener('click', (e) => { if ((e.target as HTMLElement).dataset.close !== undefined) close(); });

  return { open, close, isOpen: () => !root.hidden };
}
