import { describe, expect, it } from 'vitest';
import type { Observation } from '../../src/lib/types';
import { deduplicate } from '../../src/lib/logic/deduplication';

const obs = (id: string, patch: Partial<Observation> = {}): Observation => ({
  id, lat: 39.1, lng: -84.5, timestamp: '2026-11-03T12:00:00Z',
  routeId: 'route-a', itemType: 'bottle', confidence: 0.8, simulated: true,
  ...patch
});

describe('deduplicate', () => {
  it('preserves different objects even when they share exact coordinates', () => {
    const input = [obs('a'), obs('b', { confidence: 0.9 })];
    expect(deduplicate(input).map((o) => o.id)).toEqual(['a', 'b']);
  });

  it('keeps only the highest-confidence detection of a tracked object', () => {
    const input = [obs('first', { trackId: 'object-1', confidence: 0.4 }),
      obs('second', { trackId: 'object-1', confidence: 0.95 })];
    expect(deduplicate(input).map((o) => o.id)).toEqual(['second']);
    expect(input[0].id).toBe('first'); // Must not mutate input
  });

  it('does not conflate the same track ID on different routes', () => {
    expect(deduplicate([obs('a', { trackId: 'x' }),
      obs('b', { routeId: 'route-b', trackId: 'x' })])).toHaveLength(2);
  });

  it('preserves untracked detections near tracked detections', () => {
    expect(deduplicate([obs('a', { trackId: 'x' }), obs('b')])).toHaveLength(2);
  });
});
