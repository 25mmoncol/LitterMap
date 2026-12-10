/** Local demo-only bridge from Raspberry Pi detector to LitterMap.
 *
 * A configured secret is required for writing. Only validated metadata is held
 * in memory: server restart clears the report, and no GPS or image is ingested.
 * This is NOT the simulated /api/observations geographic data feed.
 */
import { env } from '$env/dynamic/private';
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { parsePiReport, type PiReport } from '$lib/logic/piDetection';

let latest: PiReport | null = null;

const headers = { 'Cache-Control': 'no-store' };

export const GET: RequestHandler = () => json({ report: latest }, { headers });

export const POST: RequestHandler = async ({ request }) => {
  const token = env.LITTERMAP_DEVICE_TOKEN;
  if (!token || token.length < 16) {
    return json({ error: 'Device ingestion is not configured.' }, { status: 503, headers });
  }
  if (request.headers.get('Authorization') !== `Bearer ${token}`) {
    return json({ error: 'Unauthorized device.' }, { status: 401, headers });
  }

  let body: unknown;
  try {
    if (Number(request.headers.get('content-length') ?? 0) > 20000) {
      return json({ error: 'Report is too large.' }, { status: 413, headers });
    }
    const text = await request.text();
    if (text.length > 20000) {
      return json({ error: 'Report is too large.' }, { status: 413, headers });
    }
    body = JSON.parse(text);
  } catch {
    return json({ error: 'Expected valid JSON.' }, { status: 400, headers });
  }

  try {
    latest = { ...parsePiReport(body), receivedAt: new Date().toISOString() };
    return json({ ok: true, receivedAt: latest.receivedAt, detections: latest.detections.length }, { headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Invalid report.';
    return json({ error: message }, { status: 400, headers });
  }
};
