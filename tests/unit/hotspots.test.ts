import { describe, expect, it } from 'vitest';
import type { Observation, CityConfig } from '../../src/lib/types';
import { groupHotspots } from '../../src/lib/logic/hotspots';

const city: CityConfig = {
  name: 'Test', defaultLat: 39.1, defaultLng: -84.5,
  defaultZoom: 13, gridCellKm: 0.5
};
const obs = (id: string, lat: number, lng: number): Observation => ({
  id, lat, lng, timestamp: '2026-11-03T12:00:00Z',
  routeId: 'r', itemType: 'can', confidence: 0.8, simulated: true
});

describe('groupHotspots', () => {
  it('groups nearby observations in one hotspot', () => {
    const result = groupHotspots([obs('a', 39.101, -84.501), obs('b', 39.10101, -84.50101)], city);
    expect(result).toHaveLength(1);
    expect(result[0].count).toBe(2);
    expect(result[0].observationIds).toEqual(['a', 'b']);
  });
  it('does not classify one isolated observation as a hotspot', () => {
    expect(groupHotspots([obs('single', 39.101, -84.501)], city)).toEqual([]);
  });
});
