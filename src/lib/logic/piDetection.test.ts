import { describe, expect, it } from 'vitest';
import { parsePiReport } from './piDetection';

const report = {
  source: 'pi-camera',
  capturedAt: '2026-12-10T19:00:00Z',
  model: 'YOLOv4-Tiny COCO / OpenCV CPU',
  imageWidth: 1280,
  imageHeight: 720,
  detections: [
    { label: 'cup', confidence: 0.311, box: { x: 10, y: 15, width: 100, height: 160 } }
  ]
};

describe('Raspberry Pi report validation', () => {
  it('accepts valid camera metadata without introducing GPS coordinates', () => {
    expect(parsePiReport(report)).toEqual(report);
  });

  it('accepts a labeled file-input report with zero detections', () => {
    expect(parsePiReport({ ...report, source: 'file-input', detections: [] }).detections).toEqual([]);
  });

  it('rejects claims of GPS position not measured by the device', () => {
    expect(() => parsePiReport({ ...report, lat: 39.1, lng: -84.5 })).toThrow('Unexpected field');
  });

  it('rejects unrecognized provenance values', () => {
    expect(() => parsePiReport({ ...report, source: 'city-survey' })).toThrow('Invalid image provenance');
  });

  it('rejects invalid confidence scores', () => {
    expect(() => parsePiReport({
      ...report,
      detections: [{ ...report.detections[0], confidence: 1.4 }]
    })).toThrow('Confidence');
  });

  it('rejects boxes outside the photographed image', () => {
    expect(() => parsePiReport({
      ...report,
      detections: [{ ...report.detections[0], box: { x: 1200, y: 10, width: 300, height: 200 } }]
    })).toThrow('bounding box');
  });

  it('rejects oversized detection batches', () => {
    expect(() => parsePiReport({ ...report, detections: Array.from({ length: 101 }, () => report.detections[0]) })).toThrow('100');
  });

  it('rejects image location and other unknown fields', () => {
    expect(() => parsePiReport({ ...report, location: { lat: 0, lng: 0 } })).toThrow('Unexpected field');
  });
});
