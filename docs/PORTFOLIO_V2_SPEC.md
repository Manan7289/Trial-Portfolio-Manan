# Portfolio v2 spec

Branch `portfolio-v2` (from `main` at `d8216e1`), pushed to GitHub with Manan's approval; not merged or deployed.
Nothing further is pushed or deployed without his approval.

## Positioning

Manan Garg, robotics and autonomy systems software. The site should leave a reader with three things: dronecore is
real, substantial software tested against real autopilot firmware; its limits are stated as plainly as its results;
and the other projects show range (navigation research, geospatial vision, monocular height).

## Stack

Next 16.5.1 (App Router, webpack build), React 19.2, Tailwind 4, framer-motion 14, three 0.187 (Depth Wizard 3D view
only, dynamically imported). Fonts through `next/font/local`. All routes are static or SSG.

## Routes

| Route | Content |
|---|---|
| `/` | Hero (name, positioning, one recorded SITL mission as an annotated altitude profile), dronecore flagship plate (six-stage pipeline, ownership, ledger, mission viewer), selected work (GNSS, CadastraAI, Depth Wizard, each with its own treatment), currently building, about, contact |
| `/work/dronecore` | Preflight refusal, architecture, mission viewer over 16 SITL records, fault table, decision record, evidence matrix, findings, limits |
| `/work/gnss-denied-navigation` | Approach, EuRoC table, drift chart, conditions matrix, 1 km SITL leg chart, limits |
| `/work/cadastraai` | Hackathon context, the team workbench, E0–E6 Inria and E0–E3 UAVid tables, Inria layer comparison, UAVid class explorer, limits |
| `/work/depth-wizard` | Problem, approach, results against baselines, height explorer with 3D view, holdout and 3DEP checks, limits |
| `/notes`, `/notes/[slug]` | Four notes rebuilt from dated dronecore records, each citing its source |
| `/opengraph-image` and one per case study, `/icon`, `/sitemap.xml`, `/robots.txt` | Metadata |

There is no archive page: no source material exists in the repo for the older projects (see ASSET_REQUIREMENTS).

## Data

- `scripts/extract/extract_dronecore.py` and `extract_vision.py` read the source repositories and write slim JSON and
  images to `public/data/` and `public/work/`. No source code is copied.
- `data/facts.ts` holds every published number; `docs/PROJECT_FACTS.md` is its human-readable twin with sources.
- `scripts/tests/data.test.mjs` (`npm run test:data`) checks the extracted data: 16 mission records with SITL
  provenance and time-ordered samples, no tier above SITL, the 48/48 summary, 9 of 12 conditions, chart fields, every
  image the manifest names, the height grids, and that `facts.ts` matches the extracted EuRoC and test-count values.

## Quality bar and how it is checked

| Check | Command or method |
|---|---|
| Types | `npx tsc --noEmit` |
| Lint | `npx eslint .` |
| Data | `npm run test:data` |
| Build | `npm run build` (21 routes) |
| Overflow | script in the browser pane: every route at 320, 375, 768, 1024, 1440 and 1920 px |
| Accessibility, SEO, best practices | Lighthouse (chrome-devtools MCP), mobile |
| Performance | performance trace at 4× CPU and Slow 4G (the Lighthouse tool here excludes performance) |
| Dependencies | `npm audit` |

Measured results are in `docs/REVIEW_LOG.md`.
