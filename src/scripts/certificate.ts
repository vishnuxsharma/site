// Royal Assent certificates for bills signed at the desk. Shared by /office and /assent.

export interface Assent {
  t: string; // title of the Act
  n: string; // sponsor (visitor) name
  o?: string; // organization
  m?: string; // optional clause / message
  d: string; // ISO date
  b: string; // bill number
}

export const ACT_TITLES = [
  'An Act to hire Vishnu Sharma for a co-op term',
  'An Act to bring Vishnu Sharma in for an interview',
  'An Act to get coffee with Vishnu Sharma',
  'An Act to collaborate with Vishnu Sharma on a project',
];

export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!);

export function encode(a: Assent): string {
  const bytes = new TextEncoder().encode(JSON.stringify(a));
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decode(s: string): Assent | null {
  try {
    const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b64 + '==='.slice((b64.length + 3) % 4));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const a = JSON.parse(new TextDecoder().decode(bytes));
    if (typeof a.t !== 'string' || typeof a.n !== 'string') return null;
    return {
      t: a.t.slice(0, 120), n: a.n.slice(0, 60), o: (a.o || '').slice(0, 80), m: (a.m || '').slice(0, 280),
      d: String(a.d || new Date().toISOString()).slice(0, 30), b: String(a.b || 'C-1').slice(0, 8),
    };
  } catch {
    return null;
  }
}

export function newBillNumber() {
  return `C-${100 + Math.floor(Math.random() * 900)}`;
}

function ordinal(n: number) {
  const s = ['th', 'st', 'nd', 'rd'], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export function assentDate(iso: string) {
  const d = new Date(iso);
  if (isNaN(+d)) return '';
  return `this ${ordinal(d.getDate())} day of ${d.toLocaleString('en-CA', { month: 'long' })}, ${d.getFullYear()}`;
}

export function certificateHTML(a: Assent): string {
  return `
  <article class="cert">
    <div class="cert-inner">
      <p class="cert-k">House of Commons of Canada · Chambre des communes du Canada</p>
      <p class="cert-bill">BILL ${esc(a.b)}</p>
      <h3 class="cert-title">${esc(a.t)}</h3>
      <p class="cert-by">Introduced by <strong>${esc(a.n)}</strong>${a.o ? ` of <strong>${esc(a.o)}</strong>` : ''}</p>
      ${a.m ? `<blockquote class="cert-clause"><span>1</span> ${esc(a.m)}</blockquote>` : ''}
      <div class="cert-row">
        <div class="cert-sig">
          <div class="cert-script">${esc(a.n)}</div>
          <div class="cert-line">Sponsor</div>
        </div>
        <div class="cert-seal" aria-hidden="true"><span>ROYAL<br/>ASSENT</span></div>
        <div class="cert-sig">
          <div class="cert-script">Vishnu Sharma</div>
          <div class="cert-line">Assented to</div>
        </div>
      </div>
      <p class="cert-date">Given at the Office, ${esc(assentDate(a.d))}.</p>
    </div>
  </article>`;
}

/** Draw the certificate onto a canvas for download as PNG. */
export async function certificatePNG(a: Assent): Promise<Blob | null> {
  const W = 1200, H = 800;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d')!;
  try { await document.fonts.ready; } catch {}
  c.fillStyle = '#f6eedb'; c.fillRect(0, 0, W, H);
  c.strokeStyle = '#a7812f'; c.lineWidth = 6; c.strokeRect(30, 30, W - 60, H - 60);
  c.lineWidth = 1.5; c.strokeRect(44, 44, W - 88, H - 88);
  c.fillStyle = '#4a4843'; c.textAlign = 'center';
  c.font = '600 20px "IBM Plex Sans Condensed", sans-serif';
  c.fillText('HOUSE OF COMMONS OF CANADA · CHAMBRE DES COMMUNES DU CANADA', W / 2, 110);
  c.fillStyle = '#0e5c3c'; c.font = '700 30px "IBM Plex Sans Condensed", sans-serif';
  c.fillText(`BILL ${a.b}`, W / 2, 160);
  c.fillStyle = '#1b1b1a';
  const title = a.t;
  let size = 52;
  c.font = `700 ${size}px "Source Serif 4", Georgia, serif`;
  while (c.measureText(title).width > W - 160 && size > 28) { size -= 2; c.font = `700 ${size}px "Source Serif 4", Georgia, serif`; }
  c.fillText(title, W / 2, 240);
  c.font = '400 26px "Source Serif 4", Georgia, serif'; c.fillStyle = '#4a4843';
  c.fillText(`Introduced by ${a.n}${a.o ? ` of ${a.o}` : ''}`, W / 2, 295);
  if (a.m) {
    c.font = 'italic 24px "Source Serif 4", Georgia, serif';
    const words = a.m.split(' '); let line = '', y = 350;
    for (const w of words) {
      if (c.measureText(line + w).width > W - 300) { c.fillText(line.trim(), W / 2, y); line = ''; y += 34; if (y > 430) break; }
      line += w + ' ';
    }
    if (y <= 430) c.fillText(line.trim(), W / 2, y);
  }
  // signatures
  c.fillStyle = '#1b1b1a'; c.font = '56px "Pinyon Script", cursive';
  c.fillText(a.n, 300, 590); c.fillText('Vishnu Sharma', 900, 590);
  c.strokeStyle = '#7d7a72'; c.lineWidth = 1.5;
  c.beginPath(); c.moveTo(150, 610); c.lineTo(450, 610); c.moveTo(750, 610); c.lineTo(1050, 610); c.stroke();
  c.font = '600 16px "IBM Plex Sans Condensed", sans-serif'; c.fillStyle = '#7d7a72';
  c.fillText('SPONSOR', 300, 636); c.fillText('ASSENTED TO', 900, 636);
  // seal
  c.fillStyle = '#a3242c'; c.beginPath(); c.arc(W / 2, 590, 72, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#7b151c'; c.lineWidth = 4; c.beginPath(); c.arc(W / 2, 590, 58, 0, Math.PI * 2); c.stroke();
  c.fillStyle = '#fbe9d6'; c.font = '700 18px "IBM Plex Sans Condensed", sans-serif';
  c.fillText('ROYAL', W / 2, 586); c.fillText('ASSENT', W / 2, 608);
  c.fillStyle = '#4a4843'; c.font = 'italic 22px "Source Serif 4", Georgia, serif';
  c.fillText(`Given at the Office, ${assentDate(a.d)}.`, W / 2, 712);
  c.font = '600 15px "IBM Plex Sans Condensed", sans-serif'; c.fillStyle = '#7d7a72';
  c.fillText(location.host + (import.meta.env.BASE_URL || '/').replace(/\/$/, ''), W / 2, 744);
  return new Promise((res) => cv.toBlob((b) => res(b), 'image/png'));
}
