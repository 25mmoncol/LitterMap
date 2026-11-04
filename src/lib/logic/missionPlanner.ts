/**
 * Prototype cleanup-mission planning. The input is SIMULATED survey data.
 *
 * This is a deterministic, budget-constrained greedy heuristic, not a
 * street-routing engine or a guarantee of globally optimal pickup.
 * The crew travels together. We count a return leg to the start location.
 */
import type { ZonePriority } from '$lib/types';
import { haversineKm } from './haversine';

export interface Point {
  lat: number;
  lng: number;
}

export interface MissionOptions {
  start: Point;
  crewSize: number;
  availableMinutes: number;
  /** Hypothetical minutes needed per survey detection, before crew sharing. */
  minutesPerDetection?: number;
  /** Fixed arrival/setup time at each site. */
  setupMinutesPerStop?: number;
  /** Hypothetical walking speed, not live routing. */
  walkingSpeedKmh?: number;
  /** Road/path detour multiplier applied to straight-line distances. */
  detourFactor?: number;
  maxStops?: number;
}

export interface MissionStop {
  order: number;
  zone: ZonePriority;
  /** Approximate travel from previous location, not a road distance. */
  approachKm: number;
  approachMinutes: number;
  /** Estimated cleanup workload, not observed cleaning time. */
  serviceMinutes: number;
}

export interface MissionPlan {
  stops: MissionStop[];
  coveredDetections: number;
  /** Includes the estimated return leg to the origin. */
  travelKm: number;
  travelMinutes: number;
  serviceMinutes: number;
  totalMinutes: number;
  returnKm: number;
  strategy: 'efficiency' | 'priority';
}

const DEFAULT_MINUTES_PER_DETECTION = 2.5;
const DEFAULT_SETUP_MINUTES = 5;
const DEFAULT_WALKING_SPEED = 4.5;
const DEFAULT_DETOUR_FACTOR = 1.4;

function positive(value: number | undefined, fallback: number): number {
  return value !== undefined && Number.isFinite(value) && value > 0 ? value : fallback;
}

function validZone(zone: ZonePriority): boolean {
  return Boolean(zone.hotspotId) &&
    Number.isFinite(zone.centerLat) && Math.abs(zone.centerLat) <= 90 &&
    Number.isFinite(zone.centerLng) && Math.abs(zone.centerLng) <= 180 &&
    Number.isFinite(zone.detectionCount) && zone.detectionCount > 0 &&
    Number.isFinite(zone.score) && zone.score >= 0;
}

function location(zone: ZonePriority): Point {
  return { lat: zone.centerLat, lng: zone.centerLng };
}

function emptyPlan(strategy: MissionPlan['strategy']): MissionPlan {
  return {
    stops: [],
    coveredDetections: 0,
    travelKm: 0,
    travelMinutes: 0,
    serviceMinutes: 0,
    totalMinutes: 0,
    returnKm: 0,
    strategy
  };
}

/**
 * Greedily add a feasible next site. Efficiency strategy maximizes additional
 * survey detections covered per incremental minute. Priority strategy is a
 * baseline that visits the highest-density feasible zone first.
 *
 * Neither strategy uses road-network paths, accessibility or safety checks.
 */
export function buildMissionPlan(
  zones: readonly ZonePriority[],
  options: MissionOptions,
  strategy: MissionPlan['strategy'] = 'efficiency'
): MissionPlan {
  const result = emptyPlan(strategy);

  if (!Number.isFinite(options.availableMinutes) || options.availableMinutes <= 0 ||
      !Number.isFinite(options.crewSize) || options.crewSize < 1 ||
      !Number.isFinite(options.start.lat) || Math.abs(options.start.lat) > 90 ||
      !Number.isFinite(options.start.lng) || Math.abs(options.start.lng) > 180) {
    return result;
  }

  const crew = Math.max(1, Math.min(12, Math.floor(options.crewSize)));
  const budget = Math.min(480, options.availableMinutes);
  const minutesPerDetection = positive(options.minutesPerDetection, DEFAULT_MINUTES_PER_DETECTION);
  const setupMinutes = options.setupMinutesPerStop === 0 ? 0 :
    positive(options.setupMinutesPerStop, DEFAULT_SETUP_MINUTES);
  const speed = positive(options.walkingSpeedKmh, DEFAULT_WALKING_SPEED);
  const detour = Math.max(1, positive(options.detourFactor, DEFAULT_DETOUR_FACTOR));
  const maxStops = Math.min(10, Math.max(0, Math.floor(options.maxStops ?? 6)));
  const travelKm = (a: Point, b: Point): number =>
    haversineKm(a.lat, a.lng, b.lat, b.lng) * detour;
  const minutesWalking = (km: number): number => (km / speed) * 60;

  const used = new Set<string>();
  const candidates = zones.filter(validZone).slice().sort((a, b) =>
    b.score - a.score || b.detectionCount - a.detectionCount ||
    a.hotspotId.localeCompare(b.hotspotId)
  );

  let current = options.start;
  let travelledKm = 0;
  let serviceMinutes = 0;
  let coveredDetections = 0;

  for (let order = 1; order <= maxStops; order++) {
    const currentReturnKm = travelKm(current, options.start);
    let chosen: ZonePriority | null = null;
    let chosenApproachKm = 0;
    let chosenServiceMinutes = 0;
    let bestRatio = -Infinity;

    for (const zone of candidates) {
      if (used.has(zone.hotspotId)) continue;
      const approachKm = travelKm(current, location(zone));
      const returnKm = travelKm(location(zone), options.start);
      const service = setupMinutes + zone.detectionCount * minutesPerDetection / crew;

      // Marginal cost accounts for replacing the existing return trip with
      // the new stop plus its own return trip.
      const additionalMinutes =
        minutesWalking(approachKm + returnKm - currentReturnKm) + service;
      const projectedMinutes =
        minutesWalking(travelledKm + currentReturnKm) +
        serviceMinutes + additionalMinutes;
      if (projectedMinutes > budget + 1e-9) continue;

      const ratio = zone.detectionCount / Math.max(0.001, additionalMinutes);
      if (strategy === 'priority') {
        chosen = zone;
        chosenApproachKm = approachKm;
        chosenServiceMinutes = service;
        break; // candidates are sorted by density score
      }
      if (ratio > bestRatio + 1e-9 ||
          (Math.abs(ratio - bestRatio) <= 1e-9 &&
            (chosen === null || zone.hotspotId < chosen.hotspotId))) {
        chosen = zone;
        chosenApproachKm = approachKm;
        chosenServiceMinutes = service;
        bestRatio = ratio;
      }
    }

    if (chosen === null) break;

    result.stops.push({
      order,
      zone: chosen,
      approachKm: chosenApproachKm,
      approachMinutes: minutesWalking(chosenApproachKm),
      serviceMinutes: chosenServiceMinutes
    });
    travelledKm += chosenApproachKm;
    serviceMinutes += chosenServiceMinutes;
    coveredDetections += chosen.detectionCount;
    current = location(chosen);
    used.add(chosen.hotspotId);
  }

  result.returnKm = result.stops.length ? travelKm(current, options.start) : 0;
  result.travelKm = travelledKm + result.returnKm;
  result.travelMinutes = minutesWalking(result.travelKm);
  result.serviceMinutes = serviceMinutes;
  result.totalMinutes = result.travelMinutes + serviceMinutes;
  result.coveredDetections = coveredDetections;
  return result;
}
