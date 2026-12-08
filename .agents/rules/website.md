---
description: Rules for the Next.js website that hosts the web build and the leaderboards
globs: "apps/website/**,packages/brand/**"
alwaysApply: false
paths:
  - "apps/website/**"
  - "packages/brand/**"
---

# Website

`apps/website` is Next.js on Vercel: the landing page, the web build of the game at `/play`,
leaderboards and account pages. It follows Kensai's website setup (App Router, Tailwind CSS v4,
shadcn/ui components) with BlockBro's own look.

## One look, shared with the game

- Colours, fonts, radii and spacing come from `packages/brand` (design tokens). The website
  reads them as CSS variables; the game reads the same tokens through its Godot `Theme`. A new
  colour is a new token, never a raw hex value in a component.
- The look is BlockBro's: chunky, friendly, bright, readable. Match the in-game menus, not a
  generic SaaS page.
- Pixel-art images render with `image-rendering: pixelated` and are never scaled by fractions.

## The game page

- `/play` serves the Godot web export copied into `public/play/` at build time (never committed).
- The export is single-threaded, so no COOP/COEP headers are needed. If threads are ever turned
  on, the headers are set in `next.config.ts` for `/play` only.
- Exported file names do not change between builds, so `/play` assets are served with
  `Cache-Control: no-cache` (revalidate) or from a versioned path. Players must never be stuck on
  an old build.
- The page shows a "Click to play" gate before the game starts, which also unlocks audio.
- API calls from the game go to the same origin (`/api/*` rewritten to the server project), so
  no CORS setup is needed for the website's own build.

## Leaderboards and player pages

- Server components read the server through `lib/api.ts` only, at `BLOCKBRO_API_URL`, and check
  every answer with the packages/contracts schema. The browser never calls the server for them.
- An answer the contracts refuse, a missing server and a 404 each have their own state; a page
  never breaks on what the server sends.
- Leaderboard answers may be cached for a minute (`REVALIDATE_SECONDS`); nothing personal is
  cached, because nothing personal is shown.

## UI rules

- Every async view has loading, empty, error and success states; none shifts the layout.
- Keyboard and gamepad-friendly focus order; visible focus rings.
- No developer words in player-facing text.
