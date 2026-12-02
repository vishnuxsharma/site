# Vishnu Sharma — personal site

Live (free GitHub Pages address): https://vishnuxsharma.github.io/site/

Vishnu Sharma's personal site. Two ways in:

- **The Act** (`/`): *An Act respecting Vishnu Sharma*, Bill C-519. A bilingual (EN/FR) Canadian bill with marginal notes, a "Read as" lens filter (Recruiter / Founder / Policy), a degree tracker from First Reading to Royal Assent, and an amendments schedule for the career history.
- **The Office** (`/office/`): a lamp-lit, pixel-art Prime Minister's Office you walk around in. Every object opens a panel: the filing cabinet (experience), wall of frames (education, Re-Fill), bookshelf, TV, record player (plays an original loop), kitchenette, window, door and the desk, where visitors **sign a bill** and get a shareable Royal Assent certificate (`/assent/#…`).

Both read from one file: [`content/profile.json`](content/profile.json).

**Engineering details:**
- **Status bar:** a live Ottawa clock, whether the House is sitting, and the build's commit hash.
- **Command palette:** ⌘K (or `/`) opens it, with fuzzy search over sections, lenses, language, theme, the Office and contact actions.
- **Keyboard shortcuts:** `j`/`k` move between sections, `1`–`4` switch lenses, `l` cycles the language, `t` changes the theme, `o` enters the Office, `?` lists them all.
- **Career history as a commit graph:** shown with `git log --graph` styling, with ventures on their own branch.
- **Page transitions:** cross-document view transitions, a circular reveal when switching themes, and scroll-driven variable-font animation on the title.
- **Print stylesheet:** printing the Act produces a one-column résumé.
- **`/act.json`:** a machine-readable edition of the Act.
- **The Office:**
  - a camera that follows you on small screens
  - "Commons 3×5", a hand-drawn bitmap font
  - speech bubbles, footstep dust and blinking
  - Rambo the dog, a tri-coloured Aussie in a bow tie who wanders, naps, herds you around and can be petted

## Run it locally

```bash
npm install
npm run dev        # http://localhost:4321
npm test           # content consistency checks
npm run build && npm run preview
```

## Edit content

Change `content/profile.json` and both the Act and the Office update.

- Every field with `en` needs a matching `fr` (the test enforces this).
- `lenses` on experience, ventures, education and skills drive the "Read as" filter.
- `amendments[].ref` and `highlights[].ref` must point at an `id` that exists.
- `personal` holds the Office-only details (records, books, shows, games, food).
- Photos live in `public/media/`.

Linking straight to an object in the Office works too: `/office/#records`, `/office/#desk`, `/office/#frames`…

## How it's built

| Piece | Where |
|---|---|
| The Act | `src/pages/index.astro`, `src/components/Clause.astro`, `src/components/Crest.astro` |
| Office page + HUD + panel styles | `src/pages/office/index.astro` |
| Engine (input, movement, rendering, panels) | `src/scripts/office/main.ts` |
| Room map, furniture, pathfinding | `src/scripts/office/world.ts` |
| Pixel art, drawn in code, and lighting | `src/scripts/office/art.ts` |
| Vishnu's sprite | `src/scripts/office/sprite.ts` |
| Panel content | `src/scripts/office/panels.ts` |
| Turntable loop (Web Audio) | `src/scripts/office/music.ts` |
| Royal Assent certificates | `src/scripts/certificate.ts`, `src/pages/assent/index.astro` |
| Act interactions (lenses, rail, palette, shortcuts) | `src/scripts/act.ts`, `src/scripts/palette.ts` |
| Press pass + rubber stamp | `src/components/PressPass.astro`, `src/components/Stamp.astro` |
| Pixel font | `src/scripts/office/pixelfont.ts` |
| Rambo the dog | `src/scripts/office/dog.ts` |
| Build metadata | `src/lib/build.ts` |
| JSON edition | `src/pages/act.json.ts` |

The Office renders at 352×240 and scales up in whole pixels. Static scenery and lighting are drawn once to offscreen canvases; each frame only blits them and draws the player and a few animated details.

## Deploy

`.github/workflows/deploy.yml` builds and publishes to GitHub Pages on every push to `main`. In the repo settings, set **Pages → Source** to **GitHub Actions**. The site is served at `https://vishnuxsharma.github.io/site/`, which is why `astro.config.mjs` sets `base: '/site'`; every internal link goes through `url()` in `src/scripts/url.ts`. To use a custom domain later, set `site` to it, remove `base`, and add the domain under Pages settings.
