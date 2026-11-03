/**
 * LitterMap — Deduplication Logic
 *
 * Removes near-duplicate observations caused by a camera photographing the
 * same piece of litter on consecutive video frames.
 *
 * Strategy:
 *   For each route, cluster observations that are within DEDUP_RADIUS_KM of
 *   each other.  Within each cluster keep only the observation with the highest
 *   confidence score.
 *
 * This module has no SvelteKit dependencies and is unit-testable in isolation.
 */

import type { Observation } from '$lib/types';
import { haversineKm } from './haversine';

/** Two observations within this distance (km) on the same route are duplicates. */
const DEDUP_RADIUS_KM = 0.015; // 15 m

/**
 * Returns a deduplicated copy of the observations array.
 * Original array is not mutated.
 */
export function deduplicate(observations: Observation[]): Observation[] {
  // Group by route first — observations on different routes can't be duplicates.
  const byRoute = new Map<string, Observation[]>();
  for (const obs of observations) {
    const group = byRoute.get(obs.routeId) ?? [];
    group.push(obs);
    byRoute.set(obs.routeId, group);
  }

  const kept: Observation[] = [];

  for (const group of byRoute.values()) {
    const remaining = [...group];
    const taken: boolean[] = new Array(remaining.length).fill(false);

    for (let i = 0; i < remaining.length; i++) {
      if (taken[i]) continue;

      // Seed cluster with this observation
      let best = remaining[i];
      taken[i] = true;

      // Find every other observation within radius and pick the best
      for (let j = i + 1; j < remaining.length; j++) {
        if (taken[j]) continue;
        const dist = haversineKm(
          best.lat, best.lng,
          remaining[j].lat, remaining[j].lng
        );
        if (dist <= DEDUP_RADIUS_KM) {
          taken[j] = true;
          if (remaining[j].confidence > best.confidence) {
            best = remaining[j];
          }
        }
      }

      kept.push(best);
    }
  }

  return kept;
}
