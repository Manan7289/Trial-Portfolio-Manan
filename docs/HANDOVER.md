# Handover for an independent review

Written 2026-12-10 for a reviewer who has not seen this project (for example an OpenAI Codex session). Read
`AGENTS.md` first: its rules bind any agent working here.

For the V4.3 homepage work (branch `portfolio-v4.3-cinematic`, 2026-12-12), start with `docs/v4-3/README.md`: what
changed, the evidence, the measurements, the known weaknesses and step-by-step review instructions.

## What this is

Manan Garg's portfolio for robotics and autonomy software roles. Next 16.5.1 (App Router, webpack build), React
19.2, TypeScript, Tailwind 4, framer-motion 14 (nav menu only), three 0.187 (Depth Wizard 3D view only, loaded on
demand). Every route is static or SSG; there is no server code, no API route, no environment variable and no
database.

Repository `github.com/Manan7289/Trial-Portfolio-Manan`. As of 2026-12-10: `main` has V2 up to `81e137c` (merged as
PR #2), which is what `resume-one-woad-61.vercel.app` serves; `portfolio-v2` adds pass 3 and 4 (`cf90946`, pushed);
`portfolio-v2.1` (local, not pushed) is the creative and motion refinement in `docs/REVIEW_LOG.md`, pass 5.
**Do not push, merge or deploy without Manan's approval.**

## How to run and check

```bash
npm install
npx tsc --noEmit
npx eslint .
npm run test:data        # node --test scripts/tests/data.test.mjs
npm run build
npx next start -p 3100
```

Results on 2026-12-10, at the audit commit: tsc clean; eslint clean; data tests 8/8; build 21 routes; `npm audit`
0 vulnerabilities. See `docs/REVIEW_LOG.md`, pass 4, for browser results.

## Map

| Area | Where | Notes |
|---|---|---|
| Routes | `app/` | `/`, four case studies under `/work/`, `/notes`, `/notes/[slug]`, OG images, icon, sitemap, robots |
| Case-study frame | `components/case/` | `CaseShell` (header, summary, chapters, figures, prev/next), `ChapterNav` (scroll-tracked) |
| Home sections | `components/home/` | `Hero` builds one mission profile from the "pad blocked" ArduCopter record at build time |
| Visualisations | `components/viz/` | `MissionViewer` (one rAF loop, writes to the DOM, pauses off screen), `CompareSlider`, `SegmentationLab`, `HeightExplorer`, `HeightSurface3D`, charts |
| Facts | `data/facts.ts`, `docs/PROJECT_FACTS.md` | Must agree; the data tests check the overlap with extracted data |
| Derived data | `public/data/` | Produced by `scripts/extract/*.py` from the source repositories (not in this repo) |
| Tokens and motion | `app/globals.css`, `lib/motion.ts` | Documented in `docs/DESIGN_SYSTEM.md` and `docs/ANIMATION_SPEC.md` |

## Invariants a reviewer should test

1. **No claim above SITL.** Tiers are model (dronecore's own twin), dataset and sitl. Nothing has run on hardware.
   `scripts/tests/data.test.mjs` fails if an extracted record claims a higher tier; copy is checked by hand.
   Search the rendered text for "flight-proven", "validated", "real-world", "flown" and read each hit in context.
2. **Every number has a source** in `docs/PROJECT_FACTS.md`. Superseded figures are listed there so they do not
   return (1,782 or 2,612 tests; 1.41 m MAE; 0.795 IoU; 1.4–1.6 % drift).
3. **Credit.** CadastraAI's roof and parcel models are teammates' work; Manan built the workbench frontend and
   worked on backend integration. The course study was with Panav Gupta. Depth Wizard was a two-person project.
4. **Motion.** Text never animates. Under `prefers-reduced-motion: reduce` all CSS animation is 0.01 ms and the
   mission viewer opens at the end of its recording without autoplay.
5. **Idle cost.** At rest the homepage requests no animation frames. The mission viewer runs only while visible
   and playing; the 3D view renders on interaction only, and its WebGL context is released on close.

## What was measured (2026-12-10, `next start`, Chrome)

- Lighthouse accessibility, best practices and SEO: 100 on `/`, all four case studies, `/notes` and a note page.
- Homepage at 4× CPU and Slow 4G (412 px): LCP 2.4 s, CLS 0.00.
- No horizontal overflow at 320, 375 and 768 px on any route.
- 51 internal URLs and assets return 200; all 82 in-page anchors resolve; unknown routes return 404; GitHub and
  LinkedIn links return 200; `mailto:` uses the public address.
- Mission viewer: 60 frames/s while playing in view, 0 when scrolled away (clock held), resumes on return.
- three.js (141 kB transferred) loads only when the 3D view is opened; 0 frames/s while open and idle.

## Known limits and open items

- Not done: a real screen-reader pass, a Safari or iOS check, Firefox. Tailwind 4 targets Safari 16.4+, Chrome
  111+, Firefox 128+; older browsers are unsupported.
- The mission viewer's event text is verbatim from the records and sometimes reads awkwardly.
- dronecore imagery in the header and gallery comes from the twin, labelled as such; there is no SITL rendering.
- Inria comparison crops are 366 px, cut from the report figure.
- Next's default targets ship about 14 kB of legacy polyfills (Lighthouse note); not changed.
- The resume PDF (`public/Manan_Garg_Resume.pdf`) is built outside this repo from
  `D:\internship\01_candidate_profile_and_cvs\resume_v14\resume.md` with that folder's `build.py --size 10`. Its one untraced claim
  ("held 20 m squares within 0.85 m") was removed on 2026-12-10 at Manan's request.
- `public/depth_wizard/slide_*.png` are served but not linked, by Manan's decision.
  `public/dronecore/demo-1-flight.mp4` (2 MB) is also unlinked; left in place pending his call.

## Suggested review focus

- `components/viz/MissionViewer.tsx` (largest component; DOM writes from rAF, reduced-motion store, scrub logic).
- `components/home/Hero.tsx` (pad letters and annotation text are parsed from the record's events; check them against the JSON).
- `app/work/*/page.tsx` copy against `docs/PROJECT_FACTS.md`.
- Keyboard paths: skip link, nav menu, scenario and autopilot buttons, scrub range, compare slider, 3D dialog.
