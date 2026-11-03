/**
 * LitterMap — Hotspot Grouping Logic
 *
 * Divides the map into a uniform grid of square cells (side = CityConfig.gridCellKm).
 * Every cell that contains at least MIN_OBSERVATIONS deduplicated observations
 * becomes a Hotspot.
 *
 * Grid coordinates are computed by dividing lat/lng by a degree-equivalent of
 * gridCellKm (1° lat ≈ 111 km; 1° lng ≈ 111 km × cos(lat)).  Using the
 * simpler flat-earth approximation is accurate enough at city scale.
 *
 * This module has no SvelteKit dependencies and is unit-testable in isolation.
 */

import type { Observation, Hotspot, CityConfig } from '$lib/types';

/** Minimum observations in a cell for it to qualify as a hotspot. */
const MIN_OBSERVATIONS = 2;

/** Degrees of latitude per km (constant). */
const DEG_LAT_PER_KM = 1 / 111;

/**
 * Groups observations into grid-cell hotspots.
 * Returns only cells that meet the MIN_OBSERVATIONS threshold.
 */
export function groupHotspots(
  observations: Observation[],
  config: CityConfig
): Hotspot[] {
  const cellDegLat = config.gridCellKm * DEG_LAT_PER_KM;
  // Use the city centre latitude for the lng scale (close enough for a city)
  const cosLat = Math.cos((config.defaultLat * Math.PI) / 180);
  const cellDegLng = cellDegLat / (cosLat === 0 ? 1 : cosLat);

  // Map of "cellRow_cellCol" → observation ids
  const cellMap = new Map<string, { ids: string[]; latSum: number; lngSum: number }>();

  for (const obs of observations) {
    const row = Math.floor(obs.lat / cellDegLat);
    const col = Math.floor(obs.lng / cellDegLng);
    const key = `${row}_${col}`;
    const entry = cellMap.get(key) ?? { ids: [], latSum: 0, lngSum: 0 };
    entry.ids.push(obs.id);
    entry.latSum += obs.lat;
    entry.lngSum += obs.lng;
    cellMap.set(key, entry);
  }

  const hotspots: Hotspot[] = [];

  for (const [key, entry] of cellMap.entries()) {
    if (entry.ids.length < MIN_OBSERVATIONS) continue;
    hotspots.push({
      id: `hotspot-${key}`,
      centerLat: entry.latSum / entry.ids.length,
      centerLng: entry.lngSum / entry.ids.length,
      observationIds: entry.ids,
      count: entry.ids.length
    });
  }

  return hotspots;
}
