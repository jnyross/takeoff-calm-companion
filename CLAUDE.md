# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

An offline-first mobile web app (PWA) for nervous flyers: a timed ten-minute reassurance sequence during takeoff, augmented with optional phone sensors (device orientation, GPS) and internet fallbacks (live ADS-B flight data, turbulence outlook). It is deliberately framed as a reassurance aid, **not** a flight instrument — that framing is enforced by tests (see below).

## Commands

```bash
npm run dev      # local dev server (vinext + Cloudflare workerd via miniflare)
npm run build    # production build to dist/
npm run lint     # eslint (next core-web-vitals + typescript config)
npm run test     # runs a full build first, then node --test tests/app.test.mjs
```

Run a single test without the build step:

```bash
node --test --test-name-pattern "turbulence" tests/app.test.mjs
```

Requires Node >= 22.13.0.

## Build/deploy architecture (non-obvious)

This looks like a Next.js app but is **not** built with the Next.js toolchain. It uses **vinext** (Next.js App Router on Vite) plus `@cloudflare/vite-plugin`, targeting Cloudflare Workers:

- `vite.config.ts` is the real build config; `next.config.ts` is an empty stub.
- `worker/index.ts` is the Worker entry point. It wires vinext's app-router handler and handles `/_vinext/image` image optimization via the Cloudflare Images binding.
- `.openai/hosting.json` holds hosting config (project id, optional D1/R2 binding names). `vite.config.ts` reads it to configure Worker bindings, and `build/sites-vite-plugin.ts` copies it into `dist/.openai/` after each build.
- RSC/SSR run in the Vite `rsc` environment with an `ssr` child environment (configured in `vite.config.ts`).

## Application architecture

- `app/page.tsx` — the entire UI is this one client component. It layers three data sources with a consistent fallback pattern: phone sensors first (DeviceOrientation for pitch/bank, `geolocation.watchPosition` for speed/altitude), live ADS-B second, timed-sequence text always. Each metric is a `SensorValue` (`value`/`quality`/`updatedAt`), and the `best*` values pick phone data over ADS-B estimates, labeling the source in the UI.
- `app/api/flight/route.ts` — proxies `api.adsb.lol` by callsign; returns normalized flight data. The client derives path angle (from vertical rate ÷ ground speed) and bank estimate (from turn rate between polls, assuming a coordinated turn).
- `app/api/turbulence/route.ts` — synthesizes a comfort signal (`lower`/`some`/`elevated`) from three independent sources fetched with `Promise.allSettled`: AWC international SIGMETs, AWC PIREPs, and Open-Meteo upper-air data (computes wind shear between the two pressure levels nearest the aircraft's altitude). Each source degrades independently and the response reports per-source availability. Every source also reports `changesAt`, the next moment the same data would give a different answer, even when it is not usable yet; `expiresAt` and the cache lifetime never pass the earliest one. Unknown altitude stays unknown: no upper-air wind is requested or scored without it.
- `app/Library.tsx` + `app/library-content.ts` — the "Read while you wait" education library: article/explainer/film-link data lives in `library-content.ts` (shipped in the client bundle so it works offline with no extra caching); `app/Diagrams.tsx` holds SVG figures embedded in articles; `app/Explainers.tsx` holds CSS-animated offline "watch" scenes. `Library.tsx` renders a compact featured grid on the main screen plus full-screen overlays (hub, article reader, explainer player). It is deliberately not a separate route — a new route would need its own service-worker caching to work offline. External film links must stay clearly labeled as needing an internet connection.
- `app/FlightMap.tsx` — Leaflet map, loaded with `next/dynamic` `ssr: false` only.
- `public/sw.js` — service worker for offline support. It caches the home page, parses its HTML to discover Vinext `/assets/` paths (and `/_next/` paths for compatibility), and cache-first serves same-origin GETs. `/api/*` routes are intentionally never cached. When changing cached assets or SW behavior, bump the `CACHE` version string (`takeoff-calm-vN`) so old caches are purged on activate.

## Tests are content assertions

`tests/app.test.mjs` does not run the app — it regex-matches source files to guarantee that safety-critical copy and features remain present (e.g. "Reassurance aid—not a flight instrument", "GPS and ADS-B speed are ground speed", the API endpoints used, `does not invent an EDR value`). If you reword user-facing safety text or swap a data provider, update these tests deliberately — they are guarding product commitments, not implementation details.

## Tone and safety constraints

User-facing copy is calm, honest about limitations, and never overstates data quality ("No reports" never means "no turbulence"). Derived values are always labeled as estimates with their source. Keep this stance in any new copy or features: this app must not present itself as an operational aviation tool, and the turbulence signal is a transparent heuristic, not an EDR/safety rating.
