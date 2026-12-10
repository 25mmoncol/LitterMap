/**
 * POST /api/mission-streets
 *
 * Walk-network matrix from public FOSSGIS OSRM with small in-memory caches.
 * This is an optional, noncommercial hackathon demo feature. All location
 * coordinates here represent fictional survey observations.
 */
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getObservations, getRoutes } from '$lib/server/seedLoader';
import { deduplicate } from '$lib/logic/deduplication';
import { groupHotspots } from '$lib/logic/hotspots';
import { rankZones } from '$lib/logic/priority';
import { planStreetMission, type StreetMatrix } from '$lib/logic/streetMission';
import { DEFAULT_CITY } from '$lib/config/city';

const ROUTER = 'https://routing.openstreetmap.de/routed-foot';
const HEADERS = {
  Accept: 'application/json',
  'User-Agent': 'LitterMap-Hackathon-Demo/0.1 (noncommercial; github.com/25mmoncol/LitterMap)'
};

type OsrmTable = {
  code?: string;
  durations?: (number | null)[][];
  distances?: (number | null)[][];
};
type OsrmRoute = {
  code?: string;
  routes?: Array<{ geometry?: { type?: string; coordinates?: number[][] } }>;
};

let nextAllowedRequest = 0;
let requestQueue: Promise<unknown> = Promise.resolve();
let tableCache: { key: string; expires: number; value: StreetMatrix } | null = null;
let tableInFlight: { key: string; promise: Promise<StreetMatrix> } | null = null;
const routeCache = new Map<string, number[][]>();

// Serialise calls and respect FOSSGIS's <=1 request/second policy, including
// failures. Both requests share this queue within a single server process.
async function requestProvider(url: string): Promise<Response> {
  const job = requestQueue.then(async () => {
    const delay = Math.max(0, nextAllowedRequest - Date.now());
    if (delay > 0) await new Promise<void>(resolve => setTimeout(resolve, delay));
    nextAllowedRequest = Date.now() + 1200;
    const response = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new Error('OSRM HTTP ' + response.status);
    return response;
  });
  requestQueue = job.then(() => undefined, () => undefined);
  return job;
}

function coordinateString(points: Array<{ lat: number; lng: number }>): string {
  return points.map(p => p.lng.toFixed(6) + ',' + p.lat.toFixed(6)).join(';');
}

function validMatrix(data: OsrmTable, size: number): data is {
  code: 'Ok';
  durations: (number | null)[][];
  distances: (number | null)[][];
} {
  if (data.code !== 'Ok' || !data.durations || !data.distances ||
      data.durations.length !== size || data.distances.length !== size) return false;
  return [data.durations, data.distances].every(table =>
    table.every(row =>
      Array.isArray(row) && row.length === size &&
      row.every(v => v === null ||
        (typeof v === 'number' && Number.isFinite(v) && v >= 0))
    )
  );
}

async function getWalkingMatrix(points: Array<{ lat: number; lng: number }>): Promise<StreetMatrix> {
  const coordinates = coordinateString(points);
  const key = 'foot:' + coordinates;
  if (tableCache?.key === key && tableCache.expires > Date.now()) return tableCache.value;
  if (tableInFlight?.key === key) return tableInFlight.promise;

  const promise = (async () => {
    const url = ROUTER + '/table/v1/driving/' + coordinates + '?annotations=duration%2Cdistance';
    const response = await requestProvider(url);
    const data = (await response.json()) as OsrmTable;
    if (!validMatrix(data, points.length)) throw new Error('Invalid walking-route matrix');
    const value: StreetMatrix = { durations: data.durations, distances: data.distances };
    tableCache = { key, value, expires: Date.now() + 15 * 60 * 1000 };
    return value;
  })();
  tableInFlight = { key, promise };
  try {
    return await promise;
  } finally {
    if (tableInFlight?.key === key) tableInFlight = null;
  }
}

async function getRouteGeometry(points: Array<{ lat: number; lng: number }>): Promise<number[][]> {
  if (points.length < 2) return [];
  const coordinates = coordinateString(points);
  if (routeCache.has(coordinates)) return routeCache.get(coordinates) ?? [];
  const url = ROUTER + '/route/v1/driving/' + coordinates +
    '?geometries=geojson&overview=simplified&steps=false';
  const response = await requestProvider(url);
  const data = (await response.json()) as OsrmRoute;
  const geometry = data.routes?.[0]?.geometry;
  if (data.code !== 'Ok' || geometry?.type !== 'LineString' ||
      !Array.isArray(geometry.coordinates)) throw new Error('No street geometry');
  const line = geometry.coordinates.filter(pair =>
    Array.isArray(pair) && pair.length >= 2 &&
    typeof pair[0] === 'number' && Number.isFinite(pair[0]) &&
    typeof pair[1] === 'number' && Number.isFinite(pair[1]) &&
    Math.abs(pair[0]) <= 180 && Math.abs(pair[1]) <= 90
  );
  if (line.length < 2) throw new Error('Empty route');
  if (routeCache.size >= 24) routeCache.clear();
  routeCache.set(coordinates, line);
  return line;
}

export const POST: RequestHandler = async ({ request }) => {
  const payload = await request.json().catch(() => null);
  const crewSize = payload?.crewSize;
  const availableMinutes = payload?.availableMinutes;
  if (!Number.isInteger(crewSize) || crewSize < 1 || crewSize > 6 ||
      !Number.isInteger(availableMinutes) ||
      availableMinutes < 30 || availableMinutes > 240) {
    return json({ message: 'Choose 1–6 volunteers and 30–240 minutes.' }, { status: 400 });
  }

  try {
    const observations = deduplicate(getObservations());
    const hotspots = groupHotspots(observations, DEFAULT_CITY);
    const priorities = rankZones(hotspots, getRoutes(), DEFAULT_CITY);
    const zones = priorities.slice(0, 29); // <=30 matrix locations including depot
    const start = { lat: DEFAULT_CITY.defaultLat, lng: DEFAULT_CITY.defaultLng };
    const points = [start, ...zones.map(z => ({ lat: z.centerLat, lng: z.centerLng }))];
    const matrix = await getWalkingMatrix(points);
    const options = { start, crewSize, availableMinutes, maxStops: 6 };
    const plan = planStreetMission(zones, options, matrix, 'efficiency');
    const baseline = planStreetMission(zones, options, matrix, 'priority');

    let geometry: number[][] = [];
    let geometryWarning: string | null = null;
    if (plan.stops.length) {
      const selected = [
        start, ...plan.stops.map(s => ({ lat: s.zone.centerLat, lng: s.zone.centerLng })), start
      ];
      try {
        geometry = await getRouteGeometry(selected);
      } catch {
        geometryWarning = 'Street times loaded, but the walking path shape did not. Dashed connectors are only illustrative.';
      }
    }

    return json({
      plan, baseline, geometry, geometryWarning,
      dataSource: 'FOSSGIS OSRM walking routes from OpenStreetMap',
      disclaimer: 'Noncommercial demo, not real-time or validated for municipal operations.'
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return json({
      message: 'Walking route service is unavailable. The approximate planner still works.'
    }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
};
