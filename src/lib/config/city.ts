/**
 * LitterMap — City Configuration
 *
 * Define a CityConfig constant for each city you want to support.
 * Set DEFAULT_CITY to the config you want active at runtime.
 *
 * To add a new city:
 *   1. Import CityConfig from '$lib/types'
 *   2. Define a new constant (e.g. CHICAGO_CONFIG)
 *   3. Change DEFAULT_CITY to point at it
 *   4. Add a matching seed file in src/lib/data/seed/
 *
 * No environment variables or build flags are needed — the city is a
 * plain TypeScript constant, making it easy to swap and type-check.
 */

import type { CityConfig } from '$lib/types';

// ---------------------------------------------------------------------------
// Cincinnati, OH — Default city for LitterMap Milestone 1
//
// Geographic centre: approximate centroid of downtown Cincinnati
// Coordinates verified against OpenStreetMap tile coverage at zoom 13
// ---------------------------------------------------------------------------
export const CINCINNATI_CONFIG: CityConfig = {
  name: 'Cincinnati, OH',
  defaultLat: 39.1031,
  defaultLng: -84.512,
  defaultZoom: 13,
  gridCellKm: 0.5,
  disclaimerText:
    '⚠ SIMULATED DATA — All litter detections and survey activity shown here are ' +
    'entirely fictional and do not represent verified municipal pollution data.'
};

// ---------------------------------------------------------------------------
// Placeholder configs for future expansion (not yet active)
// Uncomment and add a seed file to enable.
// ---------------------------------------------------------------------------

// export const CHICAGO_CONFIG: CityConfig = {
//   name: 'Chicago, IL',
//   defaultLat: 41.8781,
//   defaultLng: -87.6298,
//   defaultZoom: 13,
//   gridCellKm: 0.5,
// };

// export const TORONTO_CONFIG: CityConfig = {
//   name: 'Toronto, ON',
//   defaultLat: 43.6532,
//   defaultLng: -79.3832,
//   defaultZoom: 13,
//   gridCellKm: 0.5,
// };

// ---------------------------------------------------------------------------
// Active city — change this export to switch cities
// ---------------------------------------------------------------------------
export const DEFAULT_CITY: CityConfig = CINCINNATI_CONFIG;
