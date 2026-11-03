import { describe, expect, it } from 'vitest';
import { rankZones, routeLengthKm } from '../../src/lib/logic/priority';
import type { CityConfig, Hotspot, SurveyRoute } from '../../src/lib/types';

const city: CityConfig = {
  name: 'Geometry test', defaultLat: 0, defaultLng: 0, defaultZoom: 13,
  gridCellKm: 1
};
const hotspot = (id: string, lat: number, lng: number, count = 2): Hotspot => ({
  id, centerLat: lat, centerLng: lng, count,
  observationIds: Array.from({ length: count }, (_, i) => `${id}-${i}`)
});
const route = (points: Array<[number, number]>): SurveyRoute => ({
  id: 'survey-1', name: 'Test corridor', vehicleType: 'city-bus',
  surveyedAt: '2026-11-03T12:00:00Z', simulated: true,
  waypoints: points.map(([lat, lng]) => ({ lat, lng }))
});

describe('rankZones geometry', () => {
  it('counts only route distance inside a hotspot grid cell', () => {
    const h = hotspot('h1', 0.0045, 0.0045);
    const r = route([[-0.01, 0.0045], [0.02, 0.0045]]);
    expect(routeLengthKm(r)).toBeGreaterThan(3);
    const result = rankZones([h], [r], city);
    expect(result).toHaveLength(1);
    // A 1 km grid cell: this 3.3 km segment crosses it in ~1 km.
    expect(result[0].surveyedKm).toBeGreaterThan(0.9);
    expect(result[0].surveyedKm).toBeLessThan(1.1);
    expect(result[0].score).toBeCloseTo(2, 1);
  });

  it('does not count a segment merely because it is near a hotspot', () => {
    const h = hotspot('h1', 0.0045, 0.0045);
    const r = route([[-0.01, -0.01], [-0.005, -0.005]]);
    expect(rankZones([h], [r], city)).toHaveLength(0);
  });

  it('excludes unsurveyed hotspots but ranks covered hotspots', () => {
    const near = hotspot('near', 0.0045, 0.0045);
    const far = hotspot('far', 0.1, 0.1);
    const r = route([[0.003, 0.003], [0.006, 0.006]]);
    const result = rankZones([far, near], [r], city);
    expect(result.map((x) => x.hotspotId)).toEqual(['near']);
    expect(result[0].label).toBe('High');
  });
});
