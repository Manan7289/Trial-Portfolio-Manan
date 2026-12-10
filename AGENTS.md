<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Manan Garg portfolio

Robotics and autonomy software portfolio. Read these before changing anything:

- `docs/PROJECT_FACTS.md`: every published number, its source and its tier. `data/facts.ts` mirrors it; change both.
- `docs/DESIGN_SYSTEM.md`: tokens, type, layout, components.
- `docs/ANIMATION_SPEC.md`: motion tokens and rules (never start the LCP element at opacity 0).
- `docs/PORTFOLIO_V2_SPEC.md`: routes, data pipeline, checks.
- `docs/REVIEW_LOG.md`, `docs/TASKS.md`, `docs/ASSET_REQUIREMENTS.md`, `docs/HANDOVER.md` (start here for a review).

Rules:

- Never claim evidence above SITL. Tiers are model, dataset and sitl; there is no HITL, bench or flight evidence.
- Never invent telemetry, metrics or imagery. Data comes from `scripts/extract/` reading the source repositories.
- Credit teammates' work as theirs (see the credit table in PROJECT_FACTS).
- Do not push or deploy without Manan's explicit approval. Never force-push.
- Leave untracked files in `certifications/` alone.

Checks: `npx tsc --noEmit`, `npx eslint .`, `npm run test:data`, `npm run build`.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
