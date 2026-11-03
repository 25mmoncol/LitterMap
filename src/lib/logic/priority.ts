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
 * Clip one route segment against a rectangular grid cell using Liang–Barsky.
 * This counts only the distance actually travelled inside the cell, including
 * segments which CROSS it without a waypoint inside. Coordinates are treated
 * as locally planar for clipping, then measured using Haversine distance.
 */
function segmentKmInsideCell(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
  minLat: number, maxLat: number, minLng: number, maxLng: number
): number {
  const dx = b.lng - a.lng;
  const dy = b.lat - a.lat;
  const p = [-dx, dx, -dy, dy];
  const q = [a.lng - minLng, maxLng - a.lng, a.lat - minLat, maxLat - a.lat];
  let enter = 0;
  let exit = 1;

  for (let i = 0; i < 4; i++) {
    if (Math.abs(p[i]) < 1e-14) {
      if (q[i] < 0) return 0; // Parallel, outside the rectangle
      continue;
    }
    const t = q[i] / p[i];
    if (p[i] < 0) enter = Math.max(enter, t);
    else exit = Math.min(exit, t);
    if (enter >= exit) return 0; // No nonzero distance inside
  }

  const entryLat = a.lat + enter * dy;
  const entryLng = a.lng + enter * dx;
  const exitLat = a.lat + exit * dy;
  const exitLng = a.lng + exit * dx;
  return haversineKm(entryLat, entryLng, exitLat, exitLng);
}

/** Total length of all survey-route segments *inside* this grid cell. */
function surveyedKmForCell(
  routes: SurveyRoute[],
  targetKey: string,
  cellDegLat: number,
  cellDegLng: number
): number {
  const [row, col] = targetKey.split('_').map(Number);
  const minLat = row * cellDegLat;
  const maxLat = minLat + cellDegLat;
  const minLng = col * cellDegLng;
  const maxLng = minLng + cellDegLng;

  let total = 0;
  for (const route of routes) {
    for (let i = 1; i < route.waypoints.length; i++) {
      total += segmentKmInsideCell(
        route.waypoints[i - 1], route.waypoints[i],
        minLat, maxLat, minLng, maxLng
      );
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
    if (surveyedKm <= 1e-9) continue;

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
