# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Motorcycle riders across Bengaluru and Karnataka — both newcomers joining their first Sunday morning ride and experienced riders planning weekend routes, checking workshop recommendations, writing ride reports, and looking up bike maintenance manuals or group rules.

## Product Purpose

Community hub for `r/BangaloreBikes` (`bangalorebikes.com`): helps riders find where to ride from Bengaluru (filtered by distance, season/month, and place type across 800+ mapped places plus the 109-record 2010 destination worksheet), join confirmed group rides and the WhatsApp/Reddit community, read and publish Markdown ride reports and workshop notes, and consult maintenance garages and the rider handbook.

## Positioning

Maintained by an active multi-brand riding community rather than a dealership or tour operator — every route note, destination archive row, garage recommendation, and ride guideline reflects what local riders have actually ridden and documented.

## Operating Context

Most riders browse and coordinate from Bengaluru (dark/system theme or mobile on the roadside/home before early-morning departures), filter routes with distance/month tools, import WhatsApp ride announcements into Markdown drafts, and navigate directly to `/destinations`, `/rides`, `/posts`, `/wiki`, `/maintenance`, and `/join`.

## Capabilities and Constraints

- Static + database-backed Next.js 15 App Router web app with dark/light theme support (`charcoal` `#141414` + `dixie` amber `#fcbc04`), reduced-motion support, and strict WCAG AA contrast (`tests/e2e/layout-contrast.spec.ts`).
- Across routes (`/`, `/posts`, `/wiki`, `/destinations`, `/join`, `/maintenance`, `/rides`, `/contact`), the primary `<h1>` left edge aligns cleanly on the container gutter (`max-w-7xl px-4 sm:px-8`).
- Hero stats/counts and content figures must never be invented; destination counts, guide counts, and ride details come from live data/archive exports.
- Existing photography (`/hero-banner.webp` — real `r/BangaloreBikes` Sunday morning lineup of diverse bikes on red Karnataka dirt beneath hills) is an authentic brand asset to feature honestly rather than replacing with stock photography.

## Brand Commitments

- Name: Bangalore Bikes (`r/BangaloreBikes`)
- Every brand, every pace: genuinely inclusive of commuter singles, sportbikes, ADVs, retros, and tourers without club elitism or synthetic marketing hype.
- Honest community voice: plain verbs, factual caveats (e.g., 2010 archive figures noted clearly as historical reference), zero invented rider metrics.

## Evidence on Hand

- Real wide-format community lineup photograph: `public/hero-banner.webp`
- Logo asset: `public/logo-max-res.jpeg`
- Live place directory (`destinations` table in Turso, 800+ pins) and 109-record 2010 archive (`src/data/wiki-destinations.json`)
- Rider handbook (`src/data/wiki-guides.json`, 6 guides), confirmed rides (`src/data/rides.json`), maintenance garages/manuals, and moderated Markdown rider posts.

## Product Principles

1. Lead with real rides, roads, and the riders themselves — zero generic marketing slogans, eyebrow clutter, or synthetic metric chrome.
2. Keep controls direct and functional (`Plan a ride`, `Destinations`, `Join`) without decorative badge overlays or gratuitous motion.
3. Preserve full keyboard, reduced-motion, mobile (`390px`), and light/dark contrast quality across every viewport.
