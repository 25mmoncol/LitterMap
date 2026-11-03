/**
 * Server-side load function for the dashboard.
 * Calls the three internal API endpoints and passes typed data to the page.
 * Errors surface as friendly messages rather than uncaught exceptions.
 */

import type { PageServerLoad } from './$types';
import type { Observation, SurveyRoute, ZonePriority } from '$lib/types';

export const load: PageServerLoad = async ({ fetch }) => {
  try {
    const [obsRes, routesRes, hotspotsRes] = await Promise.all([
      fetch('/api/observations'),
      fetch('/api/routes'),
      fetch('/api/hotspots')
    ]);

    if (!obsRes.ok || !routesRes.ok || !hotspotsRes.ok) {
      throw new Error('One or more API endpoints returned an error.');
    }

    const [observations, routes, priorities]: [Observation[], SurveyRoute[], ZonePriority[]] =
      await Promise.all([obsRes.json(), routesRes.json(), hotspotsRes.json()]);

    return { observations, routes, priorities, error: null };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error loading data.';
    return {
      observations: [] as Observation[],
      routes: [] as SurveyRoute[],
      priorities: [] as ZonePriority[],
      error: message
    };
  }
};
