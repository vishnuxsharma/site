// Content for each object in the office, rendered as HTML into the dossier panel.
import { esc } from '../certificate';
import { url } from '../url';
import { ACT_TITLES } from '../certificate';

type L = { en: string; fr: string };
export interface Profile {
  name: string; email: string; linkedin: string; photo: string; location: string; resumePdf?: string;
  status: { en: string; fr: string; now: L };
  experience: { id: string; org: string; role: L; place: string; dates: L; points: L[] }[];
  ventures: { id: string; org: string; role: L; place: string; dates: L; points: L[]; logo?: string }[];
  research: { id: string; org: string; title: L; role: L; dates: L; points: L[]; pdf: string; paper: L }[];
  education: { id: string; school: string; credential: L; dates: string }[];
  languages: { en: string; level: L; hello: string }[];
  redacted?: { num: string; en: string; fr: string };
  personal: {
    records: { artist: string; track: string; color: string; spotify: string; cover?: string }[];
    books: { title: string; by: string; note: string }[];
    shows: { title: string; note: string }[];
    games: { title: string; note: string }[];
    spidey: string;
    cooking: { dish: string; note: string }[];
    restaurants: string[];
    boxing: { gym: string; note: string };
  };
}

export interface Panel { kicker: string; title: string; html: string }

const photo = (file: string, alt: string, credit: string) =>
  `<figure class="pphoto"><img src="${url(`/media/commons/${file}.webp`)}" alt="${esc(alt)}" loading="lazy"/><figcaption>${credit} · <a href="${url('/credits/')}">credits</a></figcaption></figure>`;

export function panel(id: string, p: Profile): Panel {
  switch (id) {
    case 'files':
      return {
        kicker: 'Filing cabinet · drawer 2',
        title: 'Professional Service',
        html: `${p.resumePdf ? `<p class="actions files-dl"><a class="ink-btn" href="${url(p.resumePdf)}" download data-track="resume-office">Download the résumé (PDF)</a></p>` : ''}<div class="folder"><div class="folder-tab">SHARMA, V. · EMPLOYMENT</div>
          ${p.experience.map((x) => `
          <section class="card">
            <p class="card-h"><span>${esc(x.org.toUpperCase())}</span><span>${esc(x.dates.en)}</span></p>
            <p class="card-role">${esc(x.role.en)} · ${esc(x.place)}</p>
            <ul>${x.points.map((pt) => `<li>${esc(cap(pt.en))}</li>`).join('')}</ul>
          </section>`).join('')}
          ${p.redacted ? `
          <section class="card annex">
            <p class="card-h"><span>BOTTOM DRAWER · CLASSIFIED</span><span>CL. ${esc(p.redacted.num)}</span></p>
            <p>${esc(p.redacted.en)}</p>
            <span class="stamp-mini" aria-hidden="true">DECLASSIFIED</span>
          </section>` : ''}
          <p class="more"><a href="${url('/')}#${p.experience[0].id}">Read it in the Act</a></p></div>`,
      };

    case 'frames': {
      const refill = p.ventures.find((v) => v.id === 'refill')!;
      const flow = p.ventures.find((v) => v.id === 'flowboat')!;
      return {
        kicker: 'The wall',
        title: 'Things worth hanging up',
        html: `<div class="wall">
          <figure class="fr fr-photo"><img src="${url('/media/mirror.webp')}" alt="Vishnu in a vintage shop mirror" loading="lazy"/><figcaption>Field research, vintage division</figcaption></figure>
          ${p.education.map((e) => `<figure class="fr fr-diploma"><div class="dip"><p class="dip-k">${esc(e.school)}</p><p class="dip-t">${esc(e.credential.en)}</p>${e.dates ? `<p class="dip-d">${esc(e.dates)}</p>` : ''}</div></figure>`).join('')}
          <figure class="fr fr-cheque"><div class="cheque"><p class="cq-k">PAY TO THE ORDER OF <b>RE-FILL</b></p><p class="cq-amt">$1,000.00</p><p class="cq-m">Grant · 50+ stakeholder interviews</p></div></figure>
          <figure class="fr fr-logo">${refill.logo ? `<img src="${url(refill.logo)}" alt="Re-Fill logo" loading="lazy"/>` : ''}<figcaption>${esc(refill.org)}: ${esc(refill.role.en)}. A snack-subscription service. Paused; the logo is not.</figcaption></figure>
          <figure class="fr fr-pennant"><div class="pennant">FLOWBOAT</div><figcaption>${esc(flow.role.en)}, ${esc(flow.dates.en)}</figcaption></figure>
        </div>`,
      };
    }

    case 'window':
      return {
        kicker: 'The window · Wellington Street',
        title: 'Ottawa, after hours',
        html: `<div class="pane">${photo('peace-tower-twilight', 'The Peace Tower on Parliament Hill at twilight', 'Peace Tower at twilight. Photo: Leafsfan67, CC BY-SA 3.0')}</div>
          <div class="note-card">
            <p>The Peace Tower clock says it’s late. The lights in here say someone’s still working.</p>
            <p><b>Status:</b> ${esc(p.status.en)}<br/><b>Latest co-op:</b> ${esc(p.status.now.en)}<br/><b>Based in:</b> ${esc(p.location)}</p>
            <p class="actions"><a class="ink-btn" href="mailto:${esc(p.email)}">Write to Vishnu</a> <a class="ink-btn ghost" href="${esc(p.linkedin)}" rel="noopener">LinkedIn</a></p>
          </div>`,
      };

    case 'poster':
      return {
        kicker: 'Poster by the window',
        title: 'Big Brother is watching',
        html: `<div class="poster"><div class="poster-eye" aria-hidden="true"></div><p class="poster-t">BIG BROTHER<br/>IS WATCHING</p><p class="poster-s">…your application. And honestly, it looks good.</p></div>
          <p class="aside-note">Orwell’s <i>1984</i> is on the shelf for a reason: anyone studying political science should read what happens when institutions stop answering to people.</p>`,
      };

    case 'spidey':
      return {
        kicker: 'Framed above the shelf · and a web nobody will clean',
        title: 'With great power…',
        html: `<blockquote class="framed-quote"><p>“With great power comes great responsibility.”</p></blockquote>
          <p class="aside-note">Arguably the best summary of public office ever written, and it came from a comic book. ${esc(p.personal.spidey)} The red-and-blue mug on the desk is not a coincidence, and the web in the corner is staying.</p>`,
      };

    case 'books':
      return {
        kicker: 'Bookshelf',
        title: 'On the shelf',
        html: `<div class="pane">${photo('library-interior', 'The reading room of the Library of Parliament', 'Library of Parliament. Photo: DavidWEnstrom, CC BY-SA 4.0')}</div>
          <div class="shelfrow">${p.personal.books.map((b, i) => `
            <div class="bk bk-${i}"><span class="bk-t">${esc(b.title)}</span><span class="bk-a">${esc(b.by)}</span><p>${esc(b.note)}</p></div>`).join('')}
            <div class="bk bk-spidey"><span class="bk-t">Spider-Man</span><span class="bk-a">any era</span><p>Filed under “required reading.”</p></div>
            ${p.research.map((r) => `<a class="bk bk-paper" href="${url(r.pdf)}" data-track="essay-office"><span class="bk-t">${esc(r.paper.en.split(':')[0])}</span><span class="bk-a">Vishnu Sharma · ${esc(r.org)}</span><p>${esc(r.paper.en.split(':').slice(1).join(':').trim())}. Read the paper (PDF) →</p></a>`).join('')}
          </div>`,
      };

    case 'screen':
      return {
        kicker: 'TV & console',
        title: 'Three Rounds at SydFit',
        html: `<div class="crt"><div class="crt-screen" data-game="box"></div><div class="crt-chin"><span>CH 3 · FIGHT NIGHT</span><span class="crt-led"></span></div></div>
          <p class="hint">Vishnu boxed as an amateur at ${esc(p.personal.boxing.gym)}. Click or tap the screen to start. When his gloves glow he is loading up: yellow for a quick jab, orange for a big hook. Slip it (←) and he is wide open for a jab (↑) or a cross (→). Hold ↓ to guard. Punches cost breath (the blue line). On a phone, use the buttons.</p>
          <div class="guide"><p class="guide-h">TV GUIDE · tonight</p>
            <ul>${p.personal.shows.map((s) => `<li><b>${esc(s.title)}</b> ${esc(s.note)}</li>`).join('')}${p.personal.games.map((g) => `<li><b>${esc(g.title)}</b> ${esc(g.note)}</li>`).join('')}</ul>
          </div>`,
      };

    case 'records':
      return {
        kicker: 'Milk crate · by the turntable',
        title: 'The late-night crate',
        html: `
          <div class="turntable">
            <div class="platter"><div class="disc"><div class="disc-label"></div></div><div class="tonearm"></div></div>
            <div class="deck" aria-live="polite"><p class="deck-idle">Pull a record from the crate.</p></div>
          </div>
          <div class="milkcrate">
            <div class="sleeves">${p.personal.records.map((r) => `
              <button type="button" class="sleeve" data-play="${esc(r.spotify)}" data-cover="${esc(r.cover || '')}" style="--c:${esc(r.color)}" aria-label="Play ${esc(r.track)} by ${esc(r.artist)}">
                ${r.cover ? `<img src="${esc(r.cover)}" alt="" loading="lazy" referrerpolicy="no-referrer"/>` : ''}
                <span class="sleeve-t"><b>${esc(r.track)}</b>${esc(r.artist)}</span>
              </button>`).join('')}
            </div>
            <div class="crate-front" aria-hidden="true"><span>DAIRY · LAITERIE · 16 QT</span></div>
          </div>
          <p class="fine">Cover art and players from Spotify. Spotify sets its own cookies when a player loads. Rather have quiet? <button class="textbtn" type="button" data-action="music">Play the house loop</button>, an original instrumental made for this office.</p>`,
      };

    case 'kitchen':
      return {
        kicker: 'Kitchenette',
        title: 'From the recipe box',
        html: `<div class="recipe">${p.personal.cooking.map((c) => `
          <div class="rcard"><p class="rc-h">${esc(c.dish)}</p><p class="rc-b">${esc(c.note)}</p><p class="rc-f">serves: whoever is still in the office</p></div>`).join('')}</div>
          <div class="takeout"><p class="to-h">Takeout menus on the fridge</p><p>${p.personal.restaurants.map(esc).join(' · ')}</p></div>`,
      };

    case 'door':
      return {
        kicker: 'Backstage pass · on a lanyard',
        title: 'All access',
        html: `<div class="pass"><div class="pass-clip" aria-hidden="true"></div>
            <p class="pass-top">THE LATE NIGHT TOUR</p>
            <p class="pass-aa">ALL ACCESS</p>
            <div class="pass-id"><img src="${url(p.photo)}" alt="Vishnu Sharma" loading="lazy"/>
              <div><p class="pass-name">${esc(p.name)}</p><p class="pass-role">Artist (in the making)</p>
              <p class="pass-hellos">${p.languages.map((l) => `<span>${esc(l.hello)}</span>`).join('')}</p></div></div>
            <p class="pass-note">Favourite place on earth: somewhere in the crowd at a show. Speaks ${p.languages.map((l) => `${esc(l.en)} (${esc(l.level.en)})`).join(', ')}.</p>
            <p class="pass-bar" aria-hidden="true"></p></div>
          <p class="actions"><a class="ink-btn" href="mailto:${esc(p.email)}">Book Vishnu (for a co-op)</a>${p.resumePdf ? ` <a class="ink-btn ghost" href="${url(p.resumePdf)}" download data-track="resume-pass">Résumé (PDF)</a>` : ''} <a class="ink-btn ghost" href="${url('/')}">Back to the Act</a></p>`,
      };

    case 'dog':
      return {
        kicker: 'Office dog · head of security',
        title: 'Rambo',
        html: `<div class="polaroid"><img src="${url('/media/rambo.webp')}" alt="Rambo, a tri-coloured Australian Shepherd, lying on the floor in a black bow tie" loading="lazy"/><p>Rambo, formal sitting</p></div>
          <div class="dogtag"><p class="dt-name">RAMBO</p><p>Australian Shepherd · black tri</p><p>Committees: Couch (chair), Snacks (vice-chair)</p><p>Duty: herds visitors toward the desk</p></div>
          <p class="actions"><button class="ink-btn" type="button" data-action="pet">Pet again ♥</button></p>`,
      };

    case 'bill':
      return {
        kicker: 'The desk · a blank bill and a fountain pen',
        title: 'Sign the Bill',
        html: `<div class="blank-bill">
          <p class="bb-h">BILL C-____</p>
          <p class="lede">Draft an Act, sign it, and Vishnu grants Royal Assent. You get a certificate to keep or send.</p>
          <form class="billform" autocomplete="off">
            <label><span>Title of the Act</span>
              <select name="t">${ACT_TITLES.map((t) => `<option>${esc(t)}</option>`).join('')}<option value="__custom">Write my own…</option></select>
            </label>
            <label class="custom" hidden><span>Your title</span> <input name="tc" maxlength="110" placeholder="An Act to …" /></label>
            <div class="two">
              <label><span>Your name</span> <input name="n" required maxlength="60" placeholder="Jane Doe" /></label>
              <label><span>Organization <span class="opt">(optional)</span></span> <input name="o" maxlength="80" placeholder="Company or school" /></label>
            </div>
            <label><span>Clause 1 <span class="opt">(optional)</span></span> <textarea name="m" maxlength="280" rows="2" placeholder="e.g. The interview shall take place on Thursday."></textarea></label>
            <button class="ink-btn" type="submit">Grant Royal Assent</button>
          </form>
          <div class="assent" hidden></div></div>`,
      };
  }
  return { kicker: '', title: id, html: '' };
}

function cap(s: string) {
  let t = s.trim().replace(/;\s*(and)?\s*$/, '').replace(/\s+and$/, '');
  if (!/[.!?]["”’»]?$/.test(t)) t += '.';
  return t.charAt(0).toUpperCase() + t.slice(1);
}
