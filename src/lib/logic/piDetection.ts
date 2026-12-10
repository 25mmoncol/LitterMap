/** Validate metadata produced by a Raspberry Pi detector.
 * This is intentionally separate from geolocated simulated city observations.
 * No image, GPS, or raw location data is accepted by this demo bridge.
 */
export type DetectionSource = 'pi-camera' | 'file-input';

export interface DeviceDetection {
  label: string;
  confidence: number;
  box: { x: number; y: number; width: number; height: number };
}

export interface PiReportInput {
  source: DetectionSource;
  capturedAt: string;
  model: string;
  imageWidth: number;
  imageHeight: number;
  detections: DeviceDetection[];
}

export interface PiReport extends PiReportInput {
  receivedAt: string;
}

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function integerInRange(value: unknown, minimum: number, maximum: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= minimum && value <= maximum;
}

export function parsePiReport(value: unknown): PiReportInput {
  if (!record(value)) throw new Error('Expected a report object.');

  const allowed = new Set(['source', 'capturedAt', 'model', 'imageWidth', 'imageHeight', 'detections']);
  if (Object.keys(value).some((key) => !allowed.has(key))) {
    throw new Error('Unexpected field in report. GPS and simulated observation fields are not accepted.');
  }

  if (value.source !== 'pi-camera' && value.source !== 'file-input') {
    throw new Error('Invalid image provenance.');
  }
  if (typeof value.capturedAt !== 'string' || !Number.isFinite(Date.parse(value.capturedAt))) {
    throw new Error('Invalid report timestamp.');
  }
  if (typeof value.model !== 'string' || value.model.length < 1 || value.model.length > 80) {
    throw new Error('Invalid model name.');
  }
  if (!integerInRange(value.imageWidth, 1, 10000) || !integerInRange(value.imageHeight, 1, 10000)) {
    throw new Error('Invalid image dimensions.');
  }
  if (!Array.isArray(value.detections) || value.detections.length > 100) {
    throw new Error('Expected at most 100 detections.');
  }

  const imageWidth = value.imageWidth;
  const imageHeight = value.imageHeight;
  const detections = value.detections.map((detection: unknown): DeviceDetection => {
    if (!record(detection) || Object.keys(detection).some((key) => !['label', 'confidence', 'box'].includes(key))) {
      throw new Error('Invalid detection object.');
    }
    if (typeof detection.label !== 'string' || detection.label.length < 1 || detection.label.length > 60) {
      throw new Error('Invalid detection label.');
    }
    if (typeof detection.confidence !== 'number' || !Number.isFinite(detection.confidence) ||
        detection.confidence < 0 || detection.confidence > 1) {
      throw new Error('Confidence must be a number between 0 and 1.');
    }
    if (!record(detection.box)) throw new Error('Bounding box is missing.');
    const { x, y, width, height } = detection.box;
    if (![x, y, width, height].every((n) => typeof n === 'number' && Number.isFinite(n)) ||
        (x as number) < 0 || (y as number) < 0 || (width as number) <= 0 || (height as number) <= 0 ||
        (x as number) + (width as number) > imageWidth + 1 ||
        (y as number) + (height as number) > imageHeight + 1) {
      throw new Error('Invalid bounding box coordinates.');
    }
    return {
      label: detection.label,
      confidence: detection.confidence,
      box: { x: x as number, y: y as number, width: width as number, height: height as number }
    };
  });

  return {
    source: value.source,
    capturedAt: value.capturedAt,
    model: value.model,
    imageWidth,
    imageHeight,
    detections
  };
}
