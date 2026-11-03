# LitterMap — Implementation Plan

## Overview

**Goal:** Build the first functional milestone of LitterMap, an AI-powered environmental monitoring
and cleanup-planning platform for cities.

**Scope:** A SvelteKit + TypeScript + Tailwind CSS web application that:
- Loads simulated litter-observation data from a static JSON seed file
- Displays observations and survey routes on an interactive Leaflet/OpenStreetMap map
- Shows summary statistics (total detections, hotspot count, routes surveyed)
- Ranks cleanup zones by detection density (detections per surveyed kilometre of route)
- Is clearly labelled as using simulated data throughout the UI
- Is city-configurable; defaults to Cincinnati, Ohio

**Out of scope for this milestone:**
- Real camera input or computer-vision integration
- SQLite persistence
- Cleanup mission creation or volunteer tracking
- User authentication
- Paid APIs or cloud services

**Stack:**
- Runtime: Node.js (LTS)
- Framework: SvelteKit (with TypeScript)
- Styling: Tailwind CSS
- Map: Leaflet + OpenStreetMap tiles
- Database: none (milestone 1 uses seed JSON only)
- Tests: Vitest (unit) + Playwright (E2E smoke)

---

## Folder Structure

```
littermap/
├── src/
│   ├── lib/
│   │   ├── config/
│   │   │   └── city.ts          # Default city config (Cincinnati); exportable for other cities
│   │   ├── data/
│   │   │   └── seed/
│   │   │       └── cincinnati.json  # Simulated observations and routes
│   │   ├── server/
│   │   │   └── seedLoader.ts    # Reads and validates the seed file at startup
│   │   ├── logic/
│   │   │   ├── deduplication.ts # Removes near-duplicate observations
│   │   │   ├── hotspots.ts      # Groups observations into grid cells / zones
│   │   │   └── priority.ts      # Ranks zones by detection density
│   │   └── types.ts             # Shared TypeScript types
│   ├── routes/
│   │   ├── +layout.svelte       # App shell, nav bar, "SIMULATED DATA" banner
│   │   ├── +page.svelte         # Dashboard root (composes panels)
│   │   ├── api/
│   │   │   ├── observations/+server.ts
│   │   │   ├── routes/+server.ts
│   │   │   └── hotspots/+server.ts
│   │   └── map/
│   │       └── +page.svelte     # Full-screen map view (optional drill-down)
│   └── app.html                 # SvelteKit HTML template
├── tests/
│   ├── unit/
│   │   ├── deduplication.test.ts
│   │   ├── hotspots.test.ts
│   │   └── priority.test.ts
│   └── e2e/
│       └── dashboard.spec.ts    # Playwright smoke test
├── static/
│   └── favicon.png
├── .env.example                 # Documents env vars (city override, etc.)
├── package.json
├── svelte.config.js
├── vite.config.ts
├── tailwind.config.ts
├── postcss.config.js
├── playwright.config.ts
└── README.md
```

---

## Sub-Tasks

---

### Sub-Task 1 — Project Scaffold

**Status:** `[x] done`

**Intent:**
Initialise the SvelteKit + TypeScript + Tailwind CSS project with all tooling in place so every
subsequent sub-task starts from a compiling, linting baseline. No application logic yet.

**Expected Outcomes:**
- `npm run dev` starts a dev server without errors
- `npm run build` produces a static/SSR build without errors
- `npm run test:unit` runs (zero tests pass; zero tests fail)
- Tailwind utility classes render correctly on a placeholder page
- Git repository initialised with a `.gitignore` covering `node_modules`, `.svelte-kit`, `build`

**Todo List:**
1. Initialise a new SvelteKit project with TypeScript (`npx sv create`)
2. Install and configure Tailwind CSS (`npx svelte-add@latest tailwindcss`)
3. Install Vitest and configure it in `vite.config.ts`
4. Install Playwright and add `playwright.config.ts`
5. Install Leaflet and its TypeScript types (`leaflet`, `@types/leaflet`)
6. Add `npm` scripts: `dev`, `build`, `preview`, `test:unit`, `test:e2e`, `test`
7. Create `src/lib/types.ts` with empty placeholder exports
8. Create `.env.example` documenting expected environment variables
9. `git init` and create an initial commit

**Relevant Context:**
- Windows development environment; use PowerShell-safe commands
- SvelteKit adapter: `@sveltejs/adapter-auto` is fine for development; note in README that a
  production deployment would pin a specific adapter
- Leaflet requires a browser environment; components using it must be wrapped in
  `{#if browser}` or imported with `{ ssr: false }` to avoid SSR errors

---

### Sub-Task 2 — Shared Types and City Configuration

**Status:** `[x] done`

**Intent:**
Define the TypeScript types that all other modules depend on, and create the city-configuration
module so the default city (Cincinnati) is a named constant rather than scattered magic values.

**Expected Outcomes:**
- `src/lib/types.ts` exports `Observation`, `SurveyRoute`, `Hotspot`, `ZonePriority`, `CityConfig`
- `src/lib/config/city.ts` exports `CINCINNATI_CONFIG` and a `DEFAULT_CITY` re-export
- All types compile cleanly; no `any` types

**Todo List:**
1. Define `Observation` type:
   - `id: string`
   - `lat: number`, `lng: number`
   - `timestamp: string` (ISO-8601)
   - `routeId: string`
   - `itemType: 'bottle' | 'can' | 'mixed'`
   - `confidence: number` (0–1)
   - `simulated: true` (literal type — always true in milestone 1)
2. Define `SurveyRoute` type:
   - `id: string`
   - `name: string`
   - `vehicleType: string`
   - `waypoints: Array<{ lat: number; lng: number }>`
   - `surveyedAt: string` (ISO-8601)
   - `simulated: true`
3. Define `Hotspot` type:
   - `id: string`
   - `centerLat: number`, `centerLng: number`
   - `observationIds: string[]`
   - `count: number`
4. Define `ZonePriority` type:
   - `hotspotId: string`
   - `score: number` (detections per surveyed km)
   - `detectionCount: number` (raw observation count in the zone)
   - `surveyedKm: number` (total route length covering this zone)
   - `rank: number`
   - `label: 'High' | 'Medium' | 'Low'`
5. Define `CityConfig` type:
   - `name: string`
   - `defaultLat: number`, `defaultLng: number`
   - `defaultZoom: number`
   - `gridCellKm: number` (cell size for hotspot clustering)
   - `disclaimerText?: string` (optional override for the simulated-data banner)
6. Create `src/lib/config/city.ts` exporting `CINCINNATI_CONFIG` and `DEFAULT_CITY`
   - Cincinnati center: approximately 39.1031° N, 84.5120° W, zoom 13, gridCellKm 0.5

**Relevant Context:**
- `simulated: true` as a literal type makes it impossible to accidentally mix real and simulated
  data in a future union type
- `gridCellKm` controls hotspot resolution; 0.5 km is a reasonable starting point for a city

---

### Sub-Task 3 — Seed Data File

**Status:** `[ ] pending`

**Intent:**
Create `src/lib/data/seed/cincinnati.json` containing realistic but entirely simulated litter
observations and survey routes along actual Cincinnati streets. This is the sole data source for
milestone 1.

**Expected Outcomes:**
- JSON file is valid and passes TypeScript type-checking when imported
- Contains at least 5 survey routes covering recognisable Cincinnati corridors
- Contains at least 80 observations spread across those routes
- All records include `"simulated": true`
- Route waypoints follow actual street geometry (not random points)
- A `README` note or JSON comment block documents the fictional nature of the data

**Todo List:**
1. Research Cincinnati street corridors for plausible routes (e.g., Central Pkwy, Reading Rd,
   MLK Dr, Eastern Ave, Hamilton Ave)
2. Create `src/lib/data/seed/cincinnati.json` with top-level keys `routes` and `observations`
3. Add 5–7 `SurveyRoute` records with named corridors, realistic waypoints, and
   `vehicleType` values (`"city-bus"`, `"garbage-truck"`, `"maintenance-van"`)
4. Add 80–120 `Observation` records referencing the route IDs, spread non-uniformly
   (some corridors denser than others to make priority ranking meaningful)
5. Add a top-level `"_meta"` key:
   `{ "simulated": true, "city": "Cincinnati, OH", "generated": "<date>", "disclaimer": "All observations are entirely fictional and do not represent verified municipal pollution data." }`
6. Validate JSON structure against the types defined in Sub-Task 2

**Relevant Context:**
- Observations should cluster in 3–4 hotspot zones so the ranking panel shows clear tiers
- Use `itemType` distribution roughly: 50% bottle, 30% can, 20% mixed
- Confidence values should vary realistically (0.55–0.97 range)
- Timestamps should span a plausible recent 30-day window

---

### Sub-Task 4 — Server-Side Data Loading and API Routes

**Status:** `[ ] pending`

**Intent:**
Build the SvelteKit server layer that reads the seed file at startup, runs deduplication and
hotspot grouping, and exposes typed JSON endpoints consumed by the frontend.

**Expected Outcomes:**
- `GET /api/observations` returns the full deduplicated observation list as JSON
- `GET /api/routes` returns the survey-route list as JSON
- `GET /api/hotspots` returns hotspots with their priority scores as JSON
- All responses include `Content-Type: application/json`
- The seed file is read once (module-level) and reused across requests

**Todo List:**
1. Implement `src/lib/server/seedLoader.ts`:
   - Import the JSON file statically (`import seedData from '...'`)
   - Validate top-level shape; throw a descriptive error if malformed
   - Export `getObservations()`, `getRoutes()` returning typed arrays
2. Implement `src/lib/logic/deduplication.ts`:
   - Accept `Observation[]`; return deduplicated `Observation[]`
   - Strategy: cluster observations within 15 m of each other on the same route; keep the
     highest-confidence one
3. Implement `src/lib/logic/hotspots.ts`:
   - Accept `Observation[]` and `CityConfig`; return `Hotspot[]`
   - Strategy: divide the bounding box into a `gridCellKm × gridCellKm` grid; group observations
     by cell; cells with ≥ 2 observations become hotspots
4. Implement `src/lib/logic/priority.ts`:
   - Accept `Hotspot[]`, `SurveyRoute[]`, and `CityConfig`; return `ZonePriority[]` sorted descending by score
   - For each hotspot, identify routes whose polylines pass through the hotspot cell; sum their lengths
     to get `surveyedKm` (use haversine segment summation)
   - Score = `detectionCount / surveyedKm` (detections per surveyed km)
   - Zones with no overlapping surveyed route are omitted from ranking (treated as unknown, not clean)
   - Assign labels by tertile: top third "High", middle "Medium", bottom "Low"
5. Add `routeLengthKm(route: SurveyRoute): number` helper to `priority.ts` for reuse in tests
6. Create `src/routes/api/observations/+server.ts` — calls `getObservations()` after dedup
7. Create `src/routes/api/routes/+server.ts` — calls `getRoutes()`
8. Create `src/routes/api/hotspots/+server.ts` — calls full pipeline and returns `ZonePriority[]`
   merged with `Hotspot` centre coordinates

**Relevant Context:**
- SvelteKit server routes export a `GET` function returning a `Response` (use `json()` helper)
- Static JSON imports are bundled at build time; no `fs.readFile` needed
- Deduplication radius (15 m) is an approximation; the Haversine formula or a simple
  degree-based threshold is sufficient at city scale
- Keep logic modules free of SvelteKit imports so they are testable in isolation with Vitest

---

### Sub-Task 5 — Dashboard UI

**Status:** `[ ] pending`

**Intent:**
Build the main dashboard page that assembles the map, route list, stats panel, and priority ranking
into a cohesive, responsive layout. All panels must clearly surface the "SIMULATED DATA" label.

**Expected Outcomes:**
- Dashboard loads at `http://localhost:5173` without console errors
- "SIMULATED DATA" banner is visible on every page
- Stats panel shows total observations, hotspot count, and route count
- Route list shows all survey routes with vehicle type and surveyed date
- Priority panel lists top-ranked zones with: numeric density score (detections/km, 2 dp),
  raw detection count, High/Medium/Low badge, and a disclaimer that rankings are based on
  sample observations not verified municipal data
- Map panel shows Cincinnati centered at zoom 13 with observation markers and route polylines
- Clicking a marker shows a popup with observation detail (type, confidence, timestamp)
- Clicking a route in the sidebar highlights it on the map
- Layout is responsive (sidebar collapses on narrow screens)

**Todo List:**
1. Create `src/routes/+layout.svelte`:
   - App shell with top nav bar showing "LitterMap" title and city name from config
   - Persistent yellow "⚠ SIMULATED DATA — not real measurements" banner below nav
2. Create a `MapView` Svelte component (`src/lib/components/MapView.svelte`):
   - Import Leaflet only in the browser (`import { browser } from '$app/environment'`)
   - Initialise map on mount; destroy on unmount
   - Accept `observations`, `routes`, `hotspots` as props
   - Render observation markers (color-coded by item type)
   - Render route polylines (color-coded by vehicle type)
   - Render hotspot circle overlays
   - Expose a `highlightRoute(routeId)` method or reactive prop
3. Create a `StatsPanel` component — receives counts, renders summary cards
4. Create a `RouteList` component — renders a scrollable list; emits `selectRoute` event
5. Create a `PriorityPanel` component — renders ranked zones with:
   - Colored badge (red = High, amber = Medium, green = Low)
   - Numeric density score (e.g., "4.2 detections/km")
   - Raw detection count (e.g., "17 detections")
   - Small italic disclaimer: "Rankings based on sample observations — not verified municipal data"
6. Assemble `src/routes/+page.svelte`:
   - Use SvelteKit `load` function (or `+page.server.ts`) to fetch all three API endpoints
   - Compose the four components in a two-column layout (map left, panels right)
7. Apply Tailwind CSS for all styling; no custom CSS files except Tailwind config
8. Verify the layout at 1280 × 800 and 375 × 812 (mobile) viewport sizes

**Relevant Context:**
- Leaflet must not be imported at the module level in SSR-rendered code; use dynamic import or
  `{#if browser}` guard
- Marker icons: use Leaflet's default `L.circleMarker` for observations (lighter than PNG icons,
  no missing-icon issue)
- Route colours suggestion: city-bus = blue, garbage-truck = green, maintenance-van = orange
- Observation colours: bottle = teal, can = red, mixed = purple
- Hotspot overlays: semi-transparent orange circles scaled by count

---

### Sub-Task 6 — Unit Tests

**Status:** `[ ] pending`

**Intent:**
Cover the three pure-logic modules (deduplication, hotspot grouping, priority ranking) with Vitest
unit tests so regressions are caught early and the logic is independently verifiable.

**Expected Outcomes:**
- `npm run test:unit` passes with zero failures
- `deduplication.test.ts` covers: no observations, all unique, all duplicates, mixed
- `hotspots.test.ts` covers: empty input, single cell, multiple cells, cell threshold (< 2 → no hotspot)
- `priority.test.ts` covers: correct sort order, correct label assignment, score formula
  (detections/km), zones with no surveyed route are excluded

**Todo List:**
1. Write `tests/unit/deduplication.test.ts` with at least 4 test cases
2. Write `tests/unit/hotspots.test.ts` with at least 4 test cases
3. Write `tests/unit/priority.test.ts` with at least 5 test cases (including the
   "no surveyed route → excluded from ranking" case)
4. Confirm `vitest.config` (or `vite.config.ts`) resolves `$lib` alias so imports work in tests
5. Run `npm run test:unit` and fix any failures

**Relevant Context:**
- Logic modules must not import SvelteKit-specific modules (`$app/*`) to remain testable
- Use factory helper functions in tests to construct minimal `Observation` / `Hotspot` fixtures
- Vitest is configured inside `vite.config.ts`; the `$lib` alias must be listed under
  `resolve.alias` or `test.alias`

---

### Sub-Task 7 — Playwright E2E Smoke Test

**Status:** `[ ] pending`

**Intent:**
Add one Playwright end-to-end test that starts the built app and confirms the dashboard renders
correctly, proving the full stack — seed loading, API routes, and UI assembly — works together.

**Expected Outcomes:**
- `npm run test:e2e` passes against `npm run preview` (or `npm run dev`)
- Test confirms: page title contains "LitterMap", simulated-data banner is visible,
  stats panel shows non-zero counts, map container is present in the DOM

**Todo List:**
1. Configure `playwright.config.ts` to use the `dev` server (`webServer` option pointing to
   `npm run dev` on port 5173)
2. Write `tests/e2e/dashboard.spec.ts`:
   - Navigate to `/`
   - Assert page title includes "LitterMap"
   - Assert the simulated-data banner is visible
   - Assert stats panel shows at least one non-zero count
   - Assert the map container element is present
3. Run `npm run test:e2e` and confirm green

**Relevant Context:**
- Playwright's `webServer.reuseExistingServer` should be `true` in development to avoid
  double-starting the dev server
- The Leaflet map canvas is not easily asserted via DOM; asserting the map container `div` exists
  is sufficient for a smoke test
- Playwright installs Chromium by default; no additional browser setup needed on Windows

---

### Sub-Task 8 — README and Final Validation

**Status:** `[ ] pending`

**Intent:**
Document how to install, run, and test LitterMap so any reviewer can reproduce the demo without
prior knowledge. Validate the complete project passes all checks.

**Expected Outcomes:**
- `README.md` covers: project description, prerequisites, install steps, dev/build/test commands,
  city configuration instructions, and a note on the IBM AI Builders Challenge context
- `npm run dev`, `npm run build`, `npm run test:unit`, `npm run test:e2e` all pass cleanly
- No TypeScript errors (`npx tsc --noEmit`)
- Linter passes (`npx eslint src`)

**Todo List:**
1. Write `README.md` with sections: Overview, Prerequisites, Getting Started, Configuration,
   Running Tests, Project Structure, Roadmap, Disclaimer (simulated data)
2. Document the `CityConfig` override pattern (how to point LitterMap at another city)
3. Run `npx tsc --noEmit` and fix any type errors
4. Run the linter and fix any warnings
5. Run the full test suite (`npm run test`) and confirm all pass
6. Create a final git commit: "feat: milestone 1 — LitterMap dashboard"

**Relevant Context:**
- The IBM AI Builders Challenge submission will likely link to this repository; the README is the
  first thing judges read
- Emphasise the "no paid APIs, no cloud services, offline-capable" properties in the README
- Note the Raspberry Pi + computer-vision integration as a planned future milestone

---

## Technical Risks

| Risk | Likelihood | Mitigation |
|---|---|---|
| Leaflet SSR crash (imports `window` at module level) | High | Dynamic import or `browser` guard in every component that uses Leaflet |
| `$lib` alias not resolved in Vitest | Medium | Explicitly add alias in `vite.config.ts` under `test.alias` |
| Playwright flakiness on map canvas assertions | Low | Only assert DOM container presence, not canvas pixel content |
| Seed JSON growing stale if types change | Low | Keep a `_meta.schema` version field; validate in `seedLoader.ts` |
| Windows path separators in imports | Low | Use forward-slash paths throughout; SvelteKit handles this correctly |
| Route-length calculation skewed by sparse waypoints | Medium | Use haversine between consecutive waypoints; document minimum waypoint density in seed data guide |
| Unsurveyed hotspot zones silently dropped from UI | Low | Priority panel includes an "unsurveyed areas not shown" footnote |

---

## City Configuration Pattern

`src/lib/config/city.ts` exports:

```ts
export const CINCINNATI_CONFIG: CityConfig = { ... };
export const DEFAULT_CITY = CINCINNATI_CONFIG;
```

To target a different city, an implementer imports `CityConfig`, defines their own constant, and
passes it wherever `DEFAULT_CITY` is consumed. No env-var plumbing is needed for milestone 1, but
the pattern is in place for later.

---

## Dependency List (milestone 1)

| Package | Purpose |
|---|---|
| `@sveltejs/kit` | Framework |
| `svelte` | UI library |
| `typescript` | Type safety |
| `tailwindcss`, `postcss`, `autoprefixer` | Styling |
| `leaflet`, `@types/leaflet` | Interactive map |
| `vitest` | Unit test runner |
| `@vitest/ui` | Optional Vitest UI |
| `@playwright/test` | E2E test runner |
| `vite` | Build tool (bundled with SvelteKit) |

No paid services. No cloud APIs. All tiles served by OpenStreetMap (free, attribution required).
