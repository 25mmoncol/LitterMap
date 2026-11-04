import { describe, it, expect } from 'vitest';
import type { ZonePriority } from '../../src/lib/types';
import { buildMissionPlan } from '../../src/lib/logic/missionPlanner';

const start = { lat: 39.1031, lng: -84.512 };
const zone = (id: string, lat: number, lng: number, count: number, score = 5): ZonePriority => ({
  hotspotId: id,
  centerLat: lat,
  centerLng: lng,
  detectionCount: count,
  score,
  surveyedKm: 0.5,
  label: 'Medium',
  rank: 1
});
const options = { start, crewSize: 3, availableMinutes: 90 };

describe('cleanup mission planner', () => {
  it('returns no stops when nothing is available', () => {
    const plan = buildMissionPlan([], options);
    expect(plan.stops).toEqual([]);
    expect(plan.totalMinutes).toBe(0);
    expect(plan.coveredDetections).toBe(0);
  });

  it('includes travel back to the starting point and respects the budget', () => {
    const p = buildMissionPlan(
      [zone('near', 39.104, -84.512, 8), zone('far', 39.25, -84.512, 15)],
      { ...options, availableMinutes: 45 }
    );
    expect(p.stops.map((s) => s.zone.hotspotId)).toEqual(['near']);
    expect(p.returnKm).toBeGreaterThan(0);
    expect(p.totalMinutes).toBeLessThanOrEqual(45);
    expect(p.travelKm).toBeGreaterThan(p.stops[0].approachKm);
  });

  it('a larger crew can fit a heavier site into the same time budget', () => {
    const heavy = [zone('heavy', 39.104, -84.512, 12)];
    const solo = buildMissionPlan(heavy, { ...options, crewSize: 1, availableMinutes: 25 });
    const team = buildMissionPlan(heavy, { ...options, crewSize: 3, availableMinutes: 25 });
    expect(solo.stops).toHaveLength(0);
    expect(team.stops).toHaveLength(1);
  });

  it('does not mutate the priority input or revisit a hotspot', () => {
    const input = [
      zone('a', 39.104, -84.512, 2),
      zone('b', 39.105, -84.512, 3)
    ];
    const original = JSON.stringify(input);
    const plan = buildMissionPlan(input, options);
    expect(JSON.stringify(input)).toBe(original);
    expect(new Set(plan.stops.map((s) => s.zone.hotspotId)).size).toBe(plan.stops.length);
  });

  it('rejects invalid settings and out-of-range hotspot coordinates', () => {
    expect(buildMissionPlan([zone('a', 39.104, -84.512, 3)],
      { ...options, availableMinutes: 0 }).stops).toHaveLength(0);
    expect(buildMissionPlan([zone('bad', 900, -84.512, 3)], options).stops).toHaveLength(0);
  });

  it('can compare two deterministic planning strategies', () => {
    const input = [
      zone('far', 39.17, -84.512, 15, 50),
      zone('near', 39.104, -84.512, 5, 10)
    ];
    const efficiency = buildMissionPlan(input, { ...options, availableMinutes: 30 }, 'efficiency');
    const priority = buildMissionPlan(input, { ...options, availableMinutes: 30 }, 'priority');
    expect(efficiency.stops[0]?.zone.hotspotId).toBe('near');
    expect(priority.stops[0]?.zone.hotspotId).toBe('near');
  });
});
