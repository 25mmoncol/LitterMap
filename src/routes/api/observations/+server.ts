/**
 * GET /api/observations
 *
 * Returns the deduplicated litter observations from the active seed file.
 *
 * Response: Observation[]
 */

import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getObservations } from '$lib/server/seedLoader';
import { deduplicate } from '$lib/logic/deduplication';

export const GET: RequestHandler = () => {
  const observations = deduplicate(getObservations());
  return json(observations);
};
