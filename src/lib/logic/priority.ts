/**
 * LitterMap — Priority Ranking Logic
 *
 * Assigns a priority score to each hotspot zone using the formula:
 *
 *   score = detectionCount / surveyedKm
 *
 * where surveyedKm is the total length (in km) of survey-route segments
 * that pass through the hotspot's grid cell.
 *
 * Zones that have NO surveyed route passing through them are excluded from
 * the ranking entirely — they are treated as UNKNOWN, not clean.
 *
 * Zones are divided into three equal tertiles and labelled:
 *   top third    → "High"
 *   middle third → "Medium"
 *   bottom third → "Low"
 *
 * This module has no SvelteKit dependencies and is unit-testable in isolation.
 */

import type { Hotspot, SurveyRoute, ZonePriority, CityConfig } from '$lib/types';
import { haversineKm } from './haversine';

/** Degrees of latitude per km (constant). */
const DEG_LAT_PER_KM = 1 / 111;

// ---------------------------------------------------------------------------
// Public helper — exported so unit tests can verify route-length calculations
// ---------------------------------------------------------------------------

/**
 * Returns the total length in km of a SurveyRoute by summing the haversine
 * distances between consecutive waypoints.
 */
export function routeLengthKm(route: SurveyRoute): number {
  let total = 0;
  for (let i = 1; i < route.waypoints.length; i++) {
    const a = route.waypoints[i - 1];
    const b = route.waypoints[i];
    total += haversineKm(a.lat, a.lng, b.lat, b.lng);
  }
  return total;
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/** Returns the grid cell key for a lat/lng pair given the cell sizes. */
function cellKey(lat: number, lng: number, cellDegLat: number, cellDegLng: number): string {
  return `${Math.floor(lat / cellDegLat)}_${Math.floor(lng / cellDegLng)}`;
}

/**
 * Returns the total km of route segments whose BOTH endpoints fall in the
 * given cell key.  A segment is counted if either endpoint maps to the cell,
 * which approximates "the route passes through this zone".
 */
function surveyedKmForCell(
  routes: SurveyRoute[],
  targetKey: string,
  cellDegLat: number,
  cellDegLng: number
): number {
  let total = 0;
  for (const route of routes) {
    for (let i = 1; i < route.waypoints.length; i++) {
      const a = route.waypoints[i - 1];
      const b = route.waypoints[i];
      const keyA = cellKey(a.lat, a.lng, cellDegLat, cellDegLng);
      const keyB = cellKey(b.lat, b.lng, cellDegLat, cellDegLng);
      if (keyA === targetKey || keyB === targetKey) {
        total += haversineKm(a.lat, a.lng, b.lat, b.lng);
      }
    }
  }
  return total;
}

/** Assigns a 'High' | 'Medium' | 'Low' label by splitting into three tertiles. */
function assignLabel(rank: number, total: number): 'High' | 'Medium' | 'Low' {
  const third = total / 3;
  if (rank <= Math.ceil(third)) return 'High';
  if (rank <= Math.ceil(2 * third)) return 'Medium';
  return 'Low';
}

// ---------------------------------------------------------------------------
// Main export
// ---------------------------------------------------------------------------

/**
 * Computes ZonePriority records for all hotspots that have at least one
 * surveyed route passing through them.  Hotspots with no surveyed route are
 * silently excluded (unknown, not clean).
 *
 * Returned array is sorted descending by score (highest priority first).
 */
export function rankZones(
  hotspots: Hotspot[],
  routes: SurveyRoute[],
  config: CityConfig
): ZonePriority[] {
  const cellDegLat = config.gridCellKm * DEG_LAT_PER_KM;
  const cosLat = Math.cos((config.defaultLat * Math.PI) / 180);
  const cellDegLng = cellDegLat / (cosLat === 0 ? 1 : cosLat);

  // Compute score for every hotspot that has surveyed coverage
  const scored: Array<{ hotspot: Hotspot; score: number; surveyedKm: number }> = [];

  for (const hotspot of hotspots) {
    // Derive this hotspot's cell key from its centre coordinates
    const key = cellKey(hotspot.centerLat, hotspot.centerLng, cellDegLat, cellDegLng);
    const surveyedKm = surveyedKmForCell(routes, key, cellDegLat, cellDegLng);

    // Exclude zones with no surveyed route — treat as unknown
    if (surveyedKm === 0) continue;

    scored.push({
      hotspot,
      score: hotspot.count / surveyedKm,
      surveyedKm
    });
  }

  // Sort descending by score
  scored.sort((a, b) => b.score - a.score);

  return scored.map(({ hotspot, score, surveyedKm }, idx) => ({
    hotspotId: hotspot.id,
    centerLat: hotspot.centerLat,
    centerLng: hotspot.centerLng,
    score: Math.round(score * 100) / 100, // 2 dp
    detectionCount: hotspot.count,
    surveyedKm: Math.round(surveyedKm * 1000) / 1000, // 3 dp
    rank: idx + 1,
    label: assignLabel(idx + 1, scored.length)
  }));
}
