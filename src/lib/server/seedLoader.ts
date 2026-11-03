/**
 * LitterMap — Seed Loader
 *
 * Reads cincinnati.json (or another city's seed file) once at module load time
 * and exposes typed accessor functions.  No runtime file I/O is needed — Vite
 * bundles static JSON imports at build time.
 *
 * Adding a new city:
 *   1. Create src/lib/data/seed/<city>.json matching the SeedFile shape.
 *   2. Import it here and export a matching pair of getters.
 */

import type { Observation, SurveyRoute, SeedFile } from '$lib/types';
import rawData from '$lib/data/seed/cincinnati.json';

// ---- runtime validation -------------------------------------------------- //

const seed = rawData as unknown as SeedFile;

if (!seed._meta || seed._meta.simulated !== true) {
  throw new Error('Seed file is missing a valid _meta.simulated:true block.');
}
if (!Array.isArray(seed.routes) || seed.routes.length === 0) {
  throw new Error('Seed file contains no routes.');
}
if (!Array.isArray(seed.observations) || seed.observations.length === 0) {
  throw new Error('Seed file contains no observations.');
}

// ---- public accessors ---------------------------------------------------- //

/** Returns a fresh copy of all survey routes from the seed file. */
export function getRoutes(): SurveyRoute[] {
  return seed.routes as SurveyRoute[];
}

/** Returns a fresh copy of all raw observations from the seed file. */
export function getObservations(): Observation[] {
  return seed.observations as Observation[];
}

/** Returns the disclaimer text embedded in the seed file. */
export function getDisclaimer(): string {
  return seed._meta.disclaimer;
}
