# vishnusharr.ca — Design Plan

A personal site with two ways in, both fed by one content file (`content/profile.json`).

## 1. The Act (landing page)

**"An Act respecting Vishnu Sharma"** (*Loi concernant Vishnu Sharma*), styled as an official Canadian bill.

- Bilingual layout: English and French columns side by side, like real federal statutes.
- Bill front matter: a custom crest, bill number, "First Reading" and so on, plus a progress bar from First Reading to Royal Assent for the UW degree (2024–2029).
- **Short Title**, **Interpretation** (definitions written with wit, e.g. *"closer"*), and **Purpose**.
- Numbered sections with marginal notes for Education, Experience, Ventures (Re-Fill) and Skills.
- **Amendments** schedule: the career timeline written as amending statutes, e.g. *S.C. 2026, c. 1: HubHead*.
- **Coming into Force**: availability, "Seeking Fall 2026 co-op (Term 3A)".
- A "Read as:" lens filter (Recruiter / Founder / Policy) that highlights the relevant sections.
- A prominent **"Enter the Office →"** button.
- Tone: recruiter-ready, with wit.

## 2. The Office (the game)

The **Prime Minister's Office** on Parliament Hill, late at night and lit by lamps.

- **Top-down 3/4 pixel art** (Stardew-like), drawn in code, crisp integer scaling.
- Walk around with arrow keys/WASD, click-to-walk, or tap on mobile. Walking up to an object and interacting opens its panel.
- Palette: deep navy night, a warm amber desk lamp, the Peace Tower glowing through the window.

### Objects in the room

| Object | Content |
|---|---|
| **The desk** | The **Sign the Bill** mini-game (see below) |
| Filing cabinet / drawers | Experience: HubHead, RONA, Affinity, Re-Fill |
| Wall of frames | UW, IB, the Re-Fill $1K pitch cheque, Flowboat VP |
| Bookshelf | *1984*, *The Odyssey*; the Suits / Night Agent / On My Block box sets |
| TV / console corner | *GTA 6*, *Detroit: Become Human* |
| Record crate + turntable | Frank Ocean, Drake, Daniel Caesar, Clairo, Men I Trust. Plays an original soft synth loop; records link to Spotify |
| Kitchenette / dinner cart | "Mix of everything" home cooking + favourite spots |
| Window | Peace Tower at night + current status ("Now: HubHead co-op") |
| Door plaque | Greetings in EN / FR / ਪੰਜਾਬੀ / हिन्दी |

### Spider-Man nods (original, no Marvel art)
A web in the ceiling corner, a red-and-blue mug on the desk, and *"With great power comes great responsibility"* framed above the door.

### Other Easter eggs
- A *1984* poster in the hallway: "BIG BROTHER IS WATCHING… your application."

### Mini-game: Sign the Bill
The visitor drafts a bill at the desk (e.g. *"An Act to Hire Vishnu for Fall 2026"*), picks a clause or two, and signs it. The result is a shareable **Royal Assent** certificate. It doubles as a contact form or mailto.

## 3. Languages
- The Act is officially bilingual (EN/FR).
- Punjabi and Hindi appear as personal Easter eggs in the office.

## 4. Tech
- **Astro**, static output, deployed by **GitHub Pages** to `vishnuxsharma.github.io/site` (free).
- `content/profile.json` is the single source of truth for both modes.
- The Act ships with minimal JS; the office engine is lazy-loaded only when someone enters.
- Settings: sound on/off, reduced motion.
- Tests check that every office object points at real content.

## Status
- [x] The Act: bilingual bill, lens filter, degree tracker, amendments schedule
- [x] The Office: room, sprite, lighting, 12 interactive objects, room directory
- [x] Sign the Bill → Royal Assent certificate (share link, mailto, PNG)
- [x] Record crate with Spotify links + original synth loop
- [x] Tests + GitHub Pages workflow

## Open items
- Review the French text in the Act (written neutrally; adjust as you prefer)
- Confirm status: the site still says "Seeking Fall 2026 co-op" and HubHead "to present"
- Switch GitHub Pages source to GitHub Actions (free address: vishnuxsharma.github.io/site; custom domain later, optional)
