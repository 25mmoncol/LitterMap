/** Local demo-only bridge from Raspberry Pi detector to LitterMap.
 *
 * A configured secret is required for writing. Only validated metadata is
 * saved in a local ignored file, not raw images or GPS coordinates.
 * This intentionally does NOT feed the simulated /api/observations dataset.
 *
 * This is a local hackathon demo, not a production ingestion service.
 */
import { env } from '$env/dynamic/private';
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parsePiReport, type PiReport } from '$lib/logic/piDetection';

const headers = { 'Cache-Control': 'no-store' };
const reportDir = join(process.cwd(), '.littermap-state');
const reportFile = join(reportDir, 'latest-pi-report.json');

export const GET: RequestHandler = async () => {
  try {
    const contents = await readFile(reportFile, 'utf8');
    const report = JSON.parse(contents) as PiReport;
    return json({ report }, { headers });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return json({ report: null }, { headers });
    }
    console.error('Unable to load local Pi detection report:', error);
    return json({ error: 'Unable to read local detection report.' }, { status: 500, headers });
  }
};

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

  let report: PiReport;
  try {
    report = { ...parsePiReport(body), receivedAt: new Date().toISOString() };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Invalid report.';
    return json({ error: message }, { status: 400, headers });
  }

  try {
    await mkdir(reportDir, { recursive: true });
    await writeFile(reportFile, JSON.stringify(report), { encoding: 'utf8', mode: 0o600 });
  } catch (error) {
    console.error('Unable to save local Pi detection report:', error);
    return json({ error: 'Unable to save detection report.' }, { status: 500, headers });
  }
  return json({ ok: true, receivedAt: report.receivedAt, detections: report.detections.length }, { headers });
};
