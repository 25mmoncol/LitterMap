/**
 * Street-aware mission planner using an externally supplied OSRM walking matrix.
 *
 * The matrix uses [0] for the depot and [index + 1] for the corresponding
 * priority zone. Duration units are seconds; distance units are meters.
 * Directed routing costs account for different outbound/return paths.
 *
 * This is a deterministic greedy heuristic, not an exact vehicle routing
 * solution. All cleanup workloads and litter detections remain simulated.
 */
import type { ZonePriority } from '$lib/types';
import type { MissionOptions, MissionPlan, Point } from './missionPlanner';

export interface StreetMatrix {
  durations: Array<Array<number | null>>;
  distances: Array<Array<number | null>>;
}

function leg(matrix: StreetMatrix, from: number, to: number) {
  const seconds = matrix.durations[from]?.[to];
  const meters = matrix.distances[from]?.[to];
  if (
    typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0 ||
    typeof meters !== 'number' || !Number.isFinite(meters) || meters < 0
  ) return null;
  return { minutes: seconds / 60, km: meters / 1000 };
}

function validPoint(point: Point): boolean {
  return Number.isFinite(point.lat) && Math.abs(point.lat) <= 90 &&
    Number.isFinite(point.lng) && Math.abs(point.lng) <= 180;
}

export function planStreetMission(
  zones: readonly ZonePriority[],
  options: MissionOptions,
  matrix: StreetMatrix,
  strategy: MissionPlan['strategy'] = 'efficiency'
): MissionPlan {
  const result: MissionPlan = {
    stops: [], coveredDetections: 0, travelKm: 0, travelMinutes: 0,
    serviceMinutes: 0, totalMinutes: 0, returnKm: 0, strategy
  };

  if (
    !validPoint(options.start) ||
    !Number.isFinite(options.availableMinutes) || options.availableMinutes <= 0 ||
    !Number.isFinite(options.crewSize) || options.crewSize < 1 ||
    matrix.durations.length !== zones.length + 1 ||
    matrix.distances.length !== zones.length + 1
  ) return result;

  const crew = Math.min(12, Math.max(1, Math.floor(options.crewSize)));
  const budget = Math.min(480, options.availableMinutes);
  const perDetection = options.minutesPerDetection && options.minutesPerDetection > 0 &&
    Number.isFinite(options.minutesPerDetection) ? options.minutesPerDetection : 2.5;
  const setup = options.setupMinutesPerStop === 0 ? 0 :
    options.setupMinutesPerStop && options.setupMinutesPerStop > 0 &&
    Number.isFinite(options.setupMinutesPerStop) ? options.setupMinutesPerStop : 5;
  const maxStops = Math.min(10, Math.max(0, Math.floor(options.maxStops ?? 6)));

  const choices = zones.map((zone, i) => ({ zone, i: i + 1 }))
    .filter(({ zone }) =>
      zone.hotspotId.length > 0 && validPoint({ lat: zone.centerLat, lng: zone.centerLng }) &&
      Number.isFinite(zone.detectionCount) && zone.detectionCount > 0 &&
      Number.isFinite(zone.score) && zone.score >= 0
    )
    .sort((a, b) =>
      b.zone.score - a.zone.score ||
      b.zone.detectionCount - a.zone.detectionCount ||
      a.zone.hotspotId.localeCompare(b.zone.hotspotId)
    );

  const visited = new Set<string>();
  let at = 0;
  let outboundKm = 0;
  let outboundMinutes = 0;
  let serviceMinutes = 0;

  while (result.stops.length < maxStops) {
    const existingReturn = leg(matrix, at, 0);
    if (!existingReturn) break;
    let selected: typeof choices[number] | null = null;
    let selectedApproach: NonNullable<ReturnType<typeof leg>> | null = null;
    let selectedService = 0;
    let bestEfficiency = -Infinity;

    for (const candidate of choices) {
      if (visited.has(candidate.zone.hotspotId)) continue;
      const approach = leg(matrix, at, candidate.i);
      const returnTrip = leg(matrix, candidate.i, 0);
      if (!approach || !returnTrip) continue;

      const siteMinutes = setup + candidate.zone.detectionCount * perDetection / crew;
      const projectedMinutes =
        outboundMinutes + approach.minutes + returnTrip.minutes +
        serviceMinutes + siteMinutes;

      if (projectedMinutes > budget + 1e-9) continue;

      const extraMinutes =
        approach.minutes + returnTrip.minutes - existingReturn.minutes + siteMinutes;
      const efficiency = candidate.zone.detectionCount / Math.max(extraMinutes, 0.001);

      if (strategy === 'priority' || efficiency > bestEfficiency + 1e-9 ||
          (Math.abs(efficiency - bestEfficiency) <= 1e-9 &&
           (selected === null || candidate.zone.hotspotId < selected.zone.hotspotId))) {
        selected = candidate;
        selectedApproach = approach;
        selectedService = siteMinutes;
        bestEfficiency = efficiency;
        if (strategy === 'priority') break;
      }
    }

    if (!selected || !selectedApproach) break;
    result.stops.push({
      order: result.stops.length + 1,
      zone: selected.zone,
      approachKm: selectedApproach.km,
      approachMinutes: selectedApproach.minutes,
      serviceMinutes: selectedService
    });
    visited.add(selected.zone.hotspotId);
    at = selected.i;
    outboundKm += selectedApproach.km;
    outboundMinutes += selectedApproach.minutes;
    serviceMinutes += selectedService;
    result.coveredDetections += selected.zone.detectionCount;
  }

  const home = leg(matrix, at, 0);
  if (result.stops.length && home) {
    result.returnKm = home.km;
    result.travelKm = outboundKm + home.km;
    result.travelMinutes = outboundMinutes + home.minutes;
    result.serviceMinutes = serviceMinutes;
    result.totalMinutes = result.travelMinutes + result.serviceMinutes;
  }
  return result;
}
