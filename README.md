# Manan Garg: portfolio

Personal portfolio for robotics and autonomy software roles. Next.js 16 (App Router, fully static), React 19,
TypeScript, Tailwind CSS 4, framer-motion (nav only) and three.js (one lazily loaded 3D height view).

## Run

```bash
npm install
npm run dev          # http://localhost:3000
npm run build        # production build (webpack)
npx next start -p 3100
```

Checks: `npx tsc --noEmit`, `npx eslint .`, `npm run test:data`, `npm run build`.

## Layout

| Path | What it is |
|---|---|
| `app/page.tsx` | home: hero mission profile, dronecore, selected work, currently building, notes, about, contact |
| `app/work/{dronecore,gnss-denied-navigation,cadastraai,depth-wizard}/` | case studies, all on `components/case/CaseShell.tsx` |
| `app/notes/` | notes rebuilt from dated dronecore records (`data/notes.ts`) |
| `components/viz/` | mission viewer, charts, compare slider, segmentation lab, height explorer, 3D view |
| `data/facts.ts` | every published number with its source; mirrors `docs/PROJECT_FACTS.md` |
| `public/data/` | derived JSON read at build time (missions, GNSS legs, test counts, vision manifest) |
| `scripts/extract/` | Python extractors that produce `public/data/` and image crops from the source repositories |
| `scripts/tests/data.test.mjs` | data-integrity tests (`npm run test:data`) |

## Where the content comes from

Every figure comes from a project's own records, through `scripts/extract/` and `docs/PROJECT_FACTS.md`. dronecore
evidence is labelled by tier: model, dataset, simulation (its own twin) or SITL (unmodified ArduPilot and PX4
firmware). Nothing has run on hardware: there is no HITL, bench or flight evidence, and the site says so.

## Docs

`AGENTS.md` (rules for agents), `docs/DESIGN_SYSTEM.md`, `docs/ANIMATION_SPEC.md`, `docs/PORTFOLIO_V2_SPEC.md`,
`docs/PROJECT_FACTS.md`, `docs/REVIEW_LOG.md`, `docs/TASKS.md`, `docs/ASSET_REQUIREMENTS.md`, and
`docs/HANDOVER.md` for an independent review.

Fonts: IBM Plex Sans and Plex Mono, SIL Open Font License (`app/fonts/OFL-IBM-Plex.txt`).
