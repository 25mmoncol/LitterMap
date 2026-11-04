import type { PageServerLoad } from './$types';
import type { ZonePriority } from '$lib/types';

export const load: PageServerLoad = async ({ fetch }) => {
  try {
    const response = await fetch('/api/hotspots');
    if (!response.ok) throw new Error('The hotspot API did not respond successfully.');
    const priorities = (await response.json()) as ZonePriority[];
    return { priorities, error: null as string | null };
  } catch {
    return {
      priorities: [] as ZonePriority[],
      error: 'Unable to load simulated hotspots. Check the server and try again.'
    };
  }
};
