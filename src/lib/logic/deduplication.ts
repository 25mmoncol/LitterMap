/**
 * Deduplicate repeated video detections only when the detector supplies a
 * stable object tracking ID. GPS proximity alone is NOT object identity:
 * two bottles just a few meters apart are separate pieces of litter.
 *
 * For a route, trackId must identify one object uniquely across recordings.
 * Observations without a trackId are preserved because there is not enough
 * information to prove that they refer to the same object.
 *
 * This prevents silent undercounts but untracked observations may still
 * include repeated frames; do not interpret detection count as unique items.
 */
import type { Observation } from '$lib/types';

export function deduplicate(observations: Observation[]): Observation[] {
  const kept: Observation[] = [];
  const indexByTrack = new Map<string, number>();

  for (const obs of observations) {
    if (!obs.trackId) {
      kept.push(obs);
      continue;
    }

    // JSON tuple avoids ambiguous string-concatenation collisions.
    const key = JSON.stringify([obs.routeId, obs.trackId]);
    const existingIndex = indexByTrack.get(key);
    if (existingIndex === undefined) {
      indexByTrack.set(key, kept.length);
      kept.push(obs);
    } else if (obs.confidence > kept[existingIndex].confidence) {
      kept[existingIndex] = obs;
    }
  }

  return kept;
}
