# AGENTS.md

## What this is

Fully static, multi-page portfolio. No build step, package manager, dependencies, lint, typecheck, or tests; do not add tooling unless asked. HTML files are the source of truth; deploy is plain static hosting (Netlify).

- `index.html` — the gateway only: terminal boot sequence, five role buttons, link to the full profile, footer.
- Role pages — `ai-ml-engineer.html`, `ai-automation-engineer.html`, `founder.html`, `fullstack-developer.html`, `forward-deployed-engineer.html`. Each sets `<html data-role="...">` to swap its accent and loads `styles/base.css` then `styles/<page>.css`.
- `abdulhadi-junaid.html` — sixth full page (`data-role="profile"`), the editorial "record". Sections are `#work`, `#skills`, `#record`, `#contact` (no `#about` or `#education`). Canonical URL is clean `/abdulhadi-junaid` via Netlify `_redirects`; `/abdulhadi-junaid.html` 301s there. Internal links use `abdulhadi-junaid.html`. It is linked as "Profile" in every page nav and is not in `script.js` `TRACK_PAGES`, so `n`/`p` cycles only the five role pages.
- Art directions are intentionally separate; do not homogenize pages:
  - `ai-ml-engineer` — research instrument / lab paper: specimen label, compression ladder, ruler ticks, capability table.
  - `ai-automation-engineer` — pipeline control room: Hermes-loop schematic, telemetry, rail spine, LED pulses.
  - `founder` — Apple product page: oversized display type, `.cond` weight-300 moment, full-bleed panels, spec grid.
  - `fullstack-developer` — scroll-driven WebGL showcase. The only page allowed CDN Three.js r170 + GSAP 3.12.5 + Lenis 1.1.0, loaded via importmap and guarded with a no-CDN / reduced-motion fallback.
  - `forward-deployed-engineer` — enterprise integration dossier: DOM/CSS/SVG migration diagram, case studies, capability index.
  - `abdulhadi-junaid` — "the record": editorial index sheet, Instrument Serif masthead, warm parchment accent `#d9c7a3`, hairline ledger rows. Only page adding a third Google Font (`Instrument Serif`).

## Styles and JS ownership

- `styles/base.css` — shared by all 7 pages: tokens, reset, grain, nav/mobile menu, footer, reveal, skip link, keyboard overlay, bot overrides, reduced motion. Never put page-specific design here.
- `styles/gateway.css` — gateway/boot only. `styles/<page>.css` — that page's entire section design. Do not edit another page's stylesheet casually.
- `script.js` — vanilla, zero network calls, loaded at end of `<body>` on every page. Hosts bot detection, reveals, mobile menu, scroll-spy, proof count-up, tilt/click sound, boot, keyboard layer.
- `effects.js` — optional motion layer loaded after `script.js`, zero network calls/deps. Three layers on one rAF ticker: `field` (faint dot/link field behind content), `lens` (difference-blend cursor lens/trail), `magnet` (CTAs lean a few px via independent `translate`). Tune `CONFIG` at top; `window.FX.off()` / `FX.on()` toggle live. Bot-exits; all off under reduced motion; `lens`/`magnet` off on coarse pointers; `field` skipped on `fullstack` (it owns WebGL); DPR capped at 1.5; canvases `pointer-events:none`; deleting the file must leave the site unchanged. Page background is on `html`, not `body`, so the negative-z field shows through.

## Bot / no-JS contract (critical)

- Every HTML page carries the same inline `<head>` script: `navigator.webdriver === true` or a bot UA adds `.bot` and removes `.js`; human browsers get `.js`. `script.js` repeats detection (`window.__isBot`), `effects.js` exits for bots, and `base.css` has `html.bot` overrides.
- Crawlers, automation, and no-JS visitors must get full content immediately: no boot overlay, no hidden reveals/hero animation, no scroll lock, no fx canvases. Never hardcode `class="js"` in HTML and never add a page without that inline head script.
- Headless Chromium reports `navigator.webdriver=true`, so it always renders the `.bot` view: immediate gateway, no boot, no motion. That makes screenshots deterministic, but headless cannot verify the boot or motion layers.
- No-JS mobile nav: below 768px `html:not(.js)` hides `.menu-toggle` and shows `.mobile-menu` expanded. Preserve both.

## Preview and local-only files

```bash
python3 -m http.server 8000
chromium --headless=new --disable-gpu --no-sandbox --hide-scrollbars \
  --force-prefers-reduced-motion --virtual-time-budget=4000 \
  --window-size=1440,1150 --screenshot=OUT.png URL
```

- `--force-prefers-color-scheme` does not work here. Headless uses the `.bot` path above. If a server process is killed, `pkill -f "http.server PORT"` can SIGTERM the calling shell; restart with `setsid python3 -m http.server 8124 >/tmp/opencode/srv.log 2>&1 </dev/null & disown`.
- `server.py` — optional local-only RAG gateway on `PORT` (default 8000), reading `.env`. It refuses to serve `.env`, `bg.md`, and `server.py`, and hosts `/api/health`, `/api/latest-blog`, `/api/agent`. The static site makes no `/api/*` calls; keep it that way. Do not reintroduce a backend or AI assistant into the site.
- `bg.md` — gitignored private briefing (plans, job hunt, pricing). Never commit it or lift unpublished specifics into site copy. The Academy has no public evidence; never cite it as fact.
- `generate_pages.py` — legacy/stale generator for the five role pages. Do not run it; it would overwrite them with an outdated template. Delete only if the owner asks.

## SEO / AEO and routing

- Each page hand-maintains meta/OG/Twitter tags and JSON-LD; `sitemap.xml`, `robots.txt`, and `llms.txt` are hand-maintained and include the profile page. When adding/renaming a page, update these plus nav/cross-page links.
- Any new role-page sections must keep the canonical URLs and nav wiring consistent. The profile's canonical/share URLs and sitemap entry use `/abdulhadi-junaid`, never the `.html`.

## Keyboard navigation

- Every page starts with `<a class="skip-link" href="#main">Skip to content</a>` (gateway uses `href="#gateway"`). Keep it first in `<body>`.
- `?` toggles the shortcuts overlay. `.kbd-overlay` is injected by `script.js`; never hardcode it in HTML. Esc closes; Tab is trapped while open.
- Role pages: `g` then `w`/`s`/`e`/`a`/`c` jumps to Work/Skills/Education/About/Contact; profile resolves only `w`/`s`/`c`. `j`/`k` scroll; `0` returns to gateway; `n`/`p` cycle the five role tracks. `g` times out after 1.2s. On the gateway: arrows or `j`/`k` choose a track, `1`–`5` open directly, Home/End jump, Enter opens.
- Shortcuts are suppressed while focus is in an input/textarea/select/contenteditable and while Ctrl/Cmd/Alt is held.
- Load-bearing hooks: `.nav-shell > nav` with `.nav-links` / `.menu-toggle` / `#mobile-menu`; section ids for jumps; scroll-spy observes `section[id]` and toggles `.active` on nav links whose `href` is `#<id>`. A new section needs an `id` and entries in both desktop and mobile navs. Mobile menu state is three-way synced (`aria-expanded`, `aria-label`, `.open`); opening focuses first link, Escape closes and returns focus to `.menu-toggle`.
- New interactive elements need keyboard reach and visible `:focus-visible` (base ring: 2px `var(--accent)`).

## Design system ("Signal Terminal") locks

- Dark-only, semantic tokens in `base.css`: `--bg #08090b`, `--surface`, `--text`/`--text-2`/`--text-3`, `--plate #05060a`, soft shadow tokens. No theme toggle, `data-theme`, or light mode unless explicitly reintroducing one. All color through custom properties; text/surface pairs must clear WCAG AA.
- Accents via `html[data-role]`: `ai-ml` green `#4ade80`, `ai-automation` cyan `#22d3ee`, `founder` amber `#fbbf24`, `fullstack` blue `#60a5fa`, `fde` violet `#a78bfa`; profile overrides to parchment `#d9c7a3` in its own CSS. Accent is a signal, not decoration: primary buttons, live dots, bullets, one accent card/line, `/ROLE` label. Do not spray it on borders, arrows, or links.
- Type: `Space Grotesk` 300–700 + `DM Mono` from Google Fonts. Display contrast is weight, not width: `.cond` is weight 300. No `font-stretch` and no Archivo. Mono labels 10–12px must stay readable. Only profile adds `Instrument Serif`.
- Shape/elevation: rounded corners everywhere (buttons ~12px, tags ~7px, cards 16–24px, nav 18px); soft multi-stop shadows, never hard offset blocks; circles only for status dots and logo mark. Glass/`backdrop-filter` only on floating nav via `.nav-shell > nav` (a bare `nav {}` selector leaks header sizing onto the gateway's `<nav class="roles">` grid) and the keyboard-overlay scrim. Content cards use opaque `--surface` + shadow, never blur.
- Macro details: `.grain` is a fixed ~0.03 overlay (`pointer-events:none`), never inside a scrolling container; do not reintroduce the old dot-grid. `#boot` is client-side (8 lines, progress, `boot.done` + `gateway.show`, 4.5s safety timeout, skip via `#bootSkip` / Enter / Space; reduced motion skips). Terminal boot is index only.
- Copy rules: no em-dashes or en-dashes in body copy (only the existing profile `<title>`/social titles use `–`); no numbered eyebrows like `01 /`; middle dot `·` rare, no clusters; one label per CTA intent.
- Portrait: self-hosted `assets/portrait.png`; never reintroduce the old `https://github.com/Abdulhadi446.png` hotlink. `assets/` is ~1.3 MB (certificate PDF/PNG dominate); avoid adding large binaries. TriageDesk intentionally has no work screenshot.
- Reduced motion: base media query kills animations/transitions, forces `.reveal` visible and hides fx canvases; JS skips boot, count-up, tilt, click sounds, smooth scroll, and `effects.js` disables everything. Preserve for every new animation.

## Conventions that are easy to get wrong

- `.reveal` / `.on`: `IntersectionObserver` adds `.on`; new animated blocks need `reveal`. Reveals are scoped `.js .reveal` so content shows without JS (never hide `.reveal` unconditionally). Only stagger is `.work-list > .reveal:nth-child(2..N)`.
- Proof-strip numbers are real HTML content with `data-count`; JS only animates them on viewport entry and not under reduced motion. Never make the animation the sole source of the value.
- Hover/keyboard parity on work rows: keep `.work-item:hover, .work-item:focus-within` (accent edge/background). Focus ring is `:focus-visible { outline: 2px solid var(--accent) }` in `base.css`.
- External links: always `target="_blank" rel="noopener"`, plus `aria-label` when the text is not self-describing. Any Sodeom search box is a plain GET to `sodeom.com?q=`.
- New JS must stay client-side, dependency-free where possible, no network calls; no `fetch`/API wiring. Keep `effects.js` optional and additive.
