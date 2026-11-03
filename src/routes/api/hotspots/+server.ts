/**
 * GET /api/hotspots
 *
 * Returns priority-ranked hotspot zones derived from deduplicated observations.
 *
 * Pipeline:
 *   raw observations → deduplicate → group hotspots → rank by detections/km
 *
 * Hotspot zones with no surveyed route coverage are excluded (unknown, not clean).
 *
 * Response: ZonePriority[]  (sorted descending by score, rank 1 = highest priority)
 *
 * Each record includes:
 *   hotspotId, centerLat, centerLng, score (det/km), detectionCount,
 *   surveyedKm, rank, label ('High' | 'Medium' | 'Low')
 */

import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getObservations, getRoutes } from '$lib/server/seedLoader';
import { deduplicate } from '$lib/logic/deduplication';
import { groupHotspots } from '$lib/logic/hotspots';
import { rankZones } from '$lib/logic/priority';
import { DEFAULT_CITY } from '$lib/config/city';

export const GET: RequestHandler = () => {
  const observations = deduplicate(getObservations());
  const routes = getRoutes();
  const hotspots = groupHotspots(observations, DEFAULT_CITY);
  const priorities = rankZones(hotspots, routes, DEFAULT_CITY);
  return json(priorities);
};
