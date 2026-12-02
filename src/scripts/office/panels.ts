// Content for each object in the office, rendered as HTML into the dossier panel.
import { esc } from '../certificate';
import { url } from '../url';
import { ACT_TITLES } from '../certificate';

type L = { en: string; fr: string };
export interface Profile {
  name: string; email: string; linkedin: string; photo: string; location: string;
  status: { en: string; fr: string; now: L };
  experience: { id: string; org: string; role: L; place: string; dates: L; points: L[] }[];
  ventures: { id: string; org: string; role: L; place: string; dates: L; points: L[]; logo?: string }[];
  education: { id: string; school: string; credential: L; dates: string }[];
  languages: { en: string; level: L; hello: string }[];
  redacted?: { num: string; en: string; fr: string };
  personal: {
    records: { artist: string; track: string; color: string; spotify: string }[];
    books: { title: string; by: string; note: string }[];
    shows: { title: string; note: string }[];
    games: { title: string; note: string }[];
    spidey: string;
    cooking: { dish: string; note: string }[];
    restaurants: string[];
  };
}

export interface Panel { kicker: string; title: string; html: string }

const photo = (file: string, alt: string, credit: string) =>
  `<figure class="pphoto"><img src="${url(`/media/commons/${file}.webp`)}" alt="${esc(alt)}" loading="lazy"/><figcaption>${credit} · <a href="${url('/credits/')}">credits</a></figcaption></figure>`;

export function panel(id: string, p: Profile): Panel {
  switch (id) {
    case 'files':
      return {
        kicker: 'Filing cabinet · Drawer 2: Professional Service',
        title: 'Employment records',
        html: p.experience.map((x) => `
          <section class="file">
            <header><span class="tab">${esc(x.org)}</span><span class="when">${esc(x.dates.en)}</span></header>
            <h3>${esc(x.role.en)}</h3>
            <p class="where">${esc(x.place)}</p>
            <ul>${x.points.map((pt) => `<li>${esc(cap(pt.en))}</li>`).join('')}</ul>
          </section>`).join('') + (p.redacted ? `
          <section class="file annex">
            <header><span class="tab">Bottom drawer · Classified</span><span class="when">Clause ${esc(p.redacted.num)}, unredacted</span></header>
            <p>${esc(p.redacted.en)}</p>
          </section>` : '') + `<p class="more"><a href="${url('/')}#${p.experience[0].id}">Read the full Act</a></p>`,
      };

    case 'frames': {
      const refill = p.ventures.find((v) => v.id === 'refill')!;
      const flow = p.ventures.find((v) => v.id === 'flowboat')!;
      return {
        kicker: 'Wall of frames',
        title: 'Things worth hanging up',
        html: `
          <div class="frames">
            <figure class="photo"><img src="${url('/media/mirror.webp')}" alt="Vishnu in a vintage shop mirror: black cap, brown work jacket, silver chain" loading="lazy" width="300" height="400"/><figcaption>Field research, vintage division.</figcaption></figure>
            <div>
              ${p.education.map((e) => `<section class="file"><header><span class="tab">${esc(e.school)}</span>${e.dates ? `<span class="when">${esc(e.dates)}</span>` : ''}</header><p>${esc(e.credential.en)}</p></section>`).join('')}
              <section class="file refill">
                <header><span class="tab">${esc(refill.org)}</span><span class="when">${esc(refill.dates.en)}</span></header>
                <div class="refill-row">${refill.logo ? `<img src="${url(refill.logo)}" alt="Re-Fill logo" width="56" height="57"/>` : ''}<p><strong>${esc(refill.role.en)}.</strong> A customizable snack-subscription service, started at 15. Fifty-plus customer interviews, a business plan, and a <strong>$1,000 pitch-competition grant</strong> framed on this wall. Development is paused. The logo is not.</p></div>
              </section>
              <section class="file">
                <header><span class="tab">${esc(flow.org)}</span><span class="when">${esc(flow.dates.en)}</span></header>
                <p><strong>${esc(flow.role.en)}.</strong> ${flow.points.map((x) => esc(cap(x.en))).join(' ')}</p>
              </section>
            </div>
          </div>`,
      };
    }

    case 'window':
      return {
        kicker: 'The window · Wellington Street',
        title: 'Ottawa, after hours',
        html: `
          ${photo('peace-tower-twilight', 'The Peace Tower on Parliament Hill at twilight', 'Peace Tower at twilight. Photo: Leafsfan67, CC BY-SA 3.0')}
          <p class="lede">The Peace Tower clock says it’s late. The lights in here say someone’s still working.</p>
          <dl class="kv">
            <div><dt>Status</dt><dd>${esc(p.status.en)}</dd></div>
            <div><dt>Currently</dt><dd>${esc(p.status.now.en)}</dd></div>
            <div><dt>Based in</dt><dd>${esc(p.location)}</dd></div>
          </dl>
          <p class="actions"><a class="btn primary" href="mailto:${esc(p.email)}">Email Vishnu</a> <a class="btn" href="${esc(p.linkedin)}" rel="noopener">LinkedIn</a></p>`,
      };

    case 'poster':
      return {
        kicker: 'A poster by the window',
        title: 'BIG BROTHER IS WATCHING',
        html: `<p class="lede">…your application. And honestly, it looks good.</p>
          <p>Orwell’s <em>1984</em> is on the shelf for a reason: anyone studying political science should read what happens when institutions stop answering to people. Also, a strong argument for checking your privacy settings.</p>`,
      };

    case 'spidey':
      return {
        kicker: 'Framed above the shelf · and a web nobody will clean',
        title: '“With great power comes great responsibility.”',
        html: `<p class="lede">Arguably the best summary of public office ever written, and it came from a comic book.</p>
          <p>${esc(p.personal.spidey)} The red-and-blue mug on the desk is not a coincidence. Neither is the spider plant by the door, or the web in the corner, which is staying.</p>`,
      };

    case 'books':
      return {
        kicker: 'Bookshelf',
        title: 'On the shelf',
        html: `${photo('library-interior', 'The reading room of the Library of Parliament', 'Library of Parliament. Photo: DavidWEnstrom, CC BY-SA 4.0')}
          <p class="lede">The good stuff is down the hall in the Library. These are the ones that stay on the desk.</p>
          <div class="shelf">${p.personal.books.map((b) => `
          <section class="book"><h3>${esc(b.title)}</h3><p class="by">${esc(b.by)}</p><p>${esc(b.note)}</p></section>`).join('')}
          <section class="book comic"><h3>Spider-Man</h3><p class="by">Anything, any era</p><p>Filed under “required reading.”</p></section></div>`,
      };

    case 'screen':
      return {
        kicker: 'TV & console',
        title: 'Off-duty viewing',
        html: `
          <h4>Watching</h4>
          <ul class="list">${p.personal.shows.map((s) => `<li><strong>${esc(s.title)}</strong>: ${esc(s.note)}</li>`).join('')}</ul>
          <h4>Playing</h4>
          <ul class="list">${p.personal.games.map((g) => `<li><strong>${esc(g.title)}</strong>: ${esc(g.note)}</li>`).join('')}</ul>`,
      };

    case 'records':
      return {
        kicker: 'Record player',
        title: 'The late-night crate',
        html: `
          <p class="lede">Nine records that get played in here. Press play on any of them.</p>
          <ol class="crate covers">${p.personal.records.map((r) => `
            <li><iframe title="${esc(r.track)} by ${esc(r.artist)} on Spotify" src="https://open.spotify.com/embed/track/${esc(r.spotify)}?utm_source=generator&theme=0" width="100%" height="80" frameborder="0" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe></li>`).join('')}</ol>
          <p class="fine">Players are Spotify’s official embeds (Spotify sets its own cookies). Prefer silence with ambience? <button class="textbtn" type="button" data-action="music">Play the house loop</button>, an original instrumental made for this office.</p>`,
      };

    case 'kitchen':
      return {
        kicker: 'Kitchenette',
        title: 'State dinner menu',
        html: `
          <p class="lede">Taste: a little of everything. Cooking: two dishes done properly.</p>
          <ul class="menu">${p.personal.cooking.map((c) => `<li><strong>${esc(c.dish)}</strong><span>${esc(c.note)}</span></li>`).join('')}</ul>
          <h4>When nobody’s cooking</h4>
          <p>${p.personal.restaurants.map(esc).join(' · ')}</p>`,
      };

    case 'door':
      return {
        kicker: 'The door · plaque reads',
        title: p.languages.map((l) => esc(l.hello)).join(' · '),
        html: `
          <p class="lede">Welcome in. You can address the occupant in any of the following:</p>
          <ul class="langs">${p.languages.map((l) => `<li><span class="hello">${esc(l.hello)}</span>${esc(l.en)} (${esc(l.level.en)})</li>`).join('')}</ul>
          <p class="actions"><a class="btn" href="${url('/')}">← Back to the Act</a> <a class="btn primary" href="mailto:${esc(p.email)}">Email Vishnu</a></p>`,
      };

    case 'dog':
      return {
        kicker: 'Office dog · head of security',
        title: 'Rambo',
        html: `
          <figure class="pphoto"><img src="${url('/media/rambo.webp')}" alt="Rambo, a tri-coloured Australian Shepherd, lying on the floor in a black bow tie" loading="lazy"/><figcaption>The real Rambo, dressed for a formal sitting.</figcaption></figure>
          <p class="lede">A tri-coloured Australian Shepherd. Owns one bow tie and wears it to every sitting of the House.</p>
          <dl class="kv">
            <div><dt>Breed</dt><dd>Australian Shepherd, black tri</dd></div>
            <div><dt>Committees</dt><dd>Couch (chair), Snacks (vice-chair)</dd></div>
            <div><dt>Duties</dt><dd>Herds visitors toward the desk; the bill will not sign itself</dd></div>
          </dl>
          <p class="actions"><button class="btn primary" type="button" data-action="pet">Pet again ♥</button></p>`,
      };

    case 'bill':
      return {
        kicker: 'The desk · a blank bill and a fountain pen',
        title: 'Sign the Bill',
        html: `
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
            <button class="btn primary" type="submit">Grant Royal Assent ✒</button>
          </form>
          <div class="assent" hidden></div>`,
      };
  }
  return { kicker: '', title: id, html: '' };
}

function cap(s: string) {
  let t = s.trim().replace(/;\s*(and)?\s*$/, '').replace(/\s+and$/, '');
  if (!/[.!?]["”’»]?$/.test(t)) t += '.';
  return t.charAt(0).toUpperCase() + t.slice(1);
}
