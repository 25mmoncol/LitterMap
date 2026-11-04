import { describe, expect, it } from 'vitest';
import { planStreetMission, type StreetMatrix } from '../../src/lib/logic/streetMission';
import type { ZonePriority } from '../../src/lib/types';

const start = { lat: 39.1031, lng: -84.512 };
const zone = (id: string, n: number, count: number, score = 10): ZonePriority => ({
  hotspotId: id, centerLat: 39.1031 + n * 0.001, centerLng: -84.512,
  rank: n, label: 'High', score, detectionCount: count, surveyedKm: 0.2
});
const matrix: StreetMatrix = {
  // Depot, nearby zone, farther zone. Distances in meters, durations in seconds.
  durations: [[0, 120, 780], [120, 0, 600], [780, 600, 0]],
  distances: [[0, 200, 1700], [200, 0, 1400], [1700, 1400, 0]]
};
const options = { start, crewSize: 3, availableMinutes: 35, maxStops: 2 };
const zones = [zone('near', 1, 6, 4), zone('far', 2, 12, 12)];

describe('street-aware mission planning', () => {
  it('uses road-network travel costs and includes the return journey', () => {
    const planned = planStreetMission(zones, options, matrix);
    expect(planned.stops.map(s => s.zone.hotspotId)).toEqual(['near']);
    expect(planned.returnKm).toBeCloseTo(0.2);
    expect(planned.travelKm).toBeCloseTo(0.4);
    expect(planned.travelMinutes).toBeCloseTo(4);
    expect(planned.totalMinutes).toBeLessThanOrEqual(options.availableMinutes);
  });

  it('adds another stop when enough time is available', () => {
    const planned = planStreetMission(zones, { ...options, availableMinutes: 55 }, matrix);
    expect(planned.coveredDetections).toBe(18);
    expect(planned.stops).toHaveLength(2);
    expect(planned.totalMinutes).toBeLessThanOrEqual(55);
  });

  it('does not select an unreachable zone even if it has a high score', () => {
    const blocked: StreetMatrix = {
      durations: [[0, 120, null], [120, 0, null], [null, null, 0]],
      distances: [[0, 200, null], [200, 0, null], [null, null, 0]]
    };
    const planned = planStreetMission(zones, { ...options, availableMinutes: 120 }, blocked);
    expect(planned.stops.map(s => s.zone.hotspotId)).toEqual(['near']);
  });

  it('respects crew size and does not mutate the matrix', () => {
    const original = JSON.stringify(matrix);
    const small = planStreetMission(zones, { ...options, crewSize: 1 }, matrix);
    const large = planStreetMission(zones, { ...options, crewSize: 6 }, matrix);
    expect(large.coveredDetections).toBeGreaterThanOrEqual(small.coveredDetections);
    expect(JSON.stringify(matrix)).toBe(original);
  });

  it('rejects malformed dimensions and invalid inputs', () => {
    expect(planStreetMission(zones, options, { durations: [], distances: [] }).stops).toEqual([]);
    expect(planStreetMission(zones, { ...options, availableMinutes: 0 }, matrix).stops).toEqual([]);
  });

  it('handles an empty candidate list without travel', () => {
    const empty: StreetMatrix = { durations: [[0]], distances: [[0]] };
    const plan = planStreetMission([], options, empty);
    expect(plan.totalMinutes).toBe(0);
    expect(plan.travelKm).toBe(0);
  });
});
