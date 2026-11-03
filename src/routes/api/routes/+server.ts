/**
 * GET /api/routes
 *
 * Returns all survey routes from the active seed file.
 *
 * Response: SurveyRoute[]
 */

import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getRoutes } from '$lib/server/seedLoader';

export const GET: RequestHandler = () => {
  return json(getRoutes());
};
