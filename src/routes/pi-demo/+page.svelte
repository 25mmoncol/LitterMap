<script lang="ts">
  import { onMount } from 'svelte';
  import type { PiReport } from '$lib/logic/piDetection';

  let deviceReport: PiReport | null = null;
  let bridgeError = false;

  async function refreshDeviceReport(): Promise<void> {
    try {
      const response = await fetch('/api/pi-detections', { cache: 'no-store' });
      if (!response.ok) throw new Error('Demo endpoint unavailable');
      const data = (await response.json()) as { report: PiReport | null };
      deviceReport = data.report;
      bridgeError = false;
    } catch {
      bridgeError = true;
    }
  }

  onMount(() => {
    void refreshDeviceReport();
    const interval = setInterval(() => void refreshDeviceReport(), 4000);
    return () => clearInterval(interval);
  });
</script>

<svelte:head>
  <title>Raspberry Pi AI Camera Demo | LitterMap</title>
  <meta name="description" content="An honest proof of concept demonstrating Raspberry Pi camera capture and local YOLOv4-Tiny object detection, with known limitations." />
</svelte:head>

<div class="w-full max-w-6xl mx-auto px-4 py-8 space-y-6">
  <header class="space-y-3">
    <a href="/" class="text-sm font-medium text-indigo-700 hover:underline">← Back to LitterMap dashboard</a>
    <div class="flex flex-wrap gap-2 items-center">
      <h1 class="text-3xl font-bold text-gray-900">Raspberry Pi AI Camera Demo</h1>
      <span class="text-xs font-semibold uppercase tracking-wide bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full">Real hardware test</span>
    </div>
    <p class="text-gray-600 max-w-3xl">
      A Raspberry Pi 5 with a Camera Module 3 performs real on-device YOLOv4-Tiny inference.
      New prediction metadata can travel to this local dashboard over Tailscale; below are
      saved photographs from an earlier indoor test.
    </p>
  </header>

  <section class="bg-white rounded-xl border border-indigo-200 shadow-sm p-5 space-y-4" aria-label="Latest Pi report">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 class="text-xl font-bold text-gray-900">Latest Raspberry Pi detection report</h2>
        <p class="text-sm text-gray-600">
          This panel displays real Raspberry Pi AI detections and refreshes every four seconds.
          GPS-based city mapping is demonstrated on the main dashboard with simulated locations.
        </p>
      </div>
      <span class="rounded-full bg-indigo-100 text-indigo-900 text-xs font-semibold px-3 py-1">Local demo feed</span>
    </div>
    {#if bridgeError}
      <p role="status" class="rounded-lg bg-rose-50 border border-rose-200 text-rose-800 p-4 text-sm">
        The local detection-report endpoint is unavailable. The saved camera demonstration below is still viewable.
      </p>
    {:else if deviceReport}
      <div class="grid gap-3 md:grid-cols-3">
        <div class="rounded-lg bg-slate-50 border border-slate-200 p-4">
          <p class="text-xs text-gray-500">Most recent report received</p>
          <p class="font-semibold text-gray-900">{new Date(deviceReport.receivedAt).toLocaleString()}</p>
        </div>
        <div class="rounded-lg bg-slate-50 border border-slate-200 p-4">
          <p class="text-xs text-gray-500">Image provenance</p>
          <p class="font-semibold text-gray-900">
            {deviceReport.source === 'pi-camera' ? 'Raspberry Pi camera capture' : 'Existing file / test image'}
          </p>
        </div>
        <div class="rounded-lg bg-slate-50 border border-slate-200 p-4">
          <p class="text-xs text-gray-500">AI predictions reported</p>
          <p class="text-xl font-bold text-gray-900">{deviceReport.detections.length}</p>
        </div>
      </div>
      <p class="text-sm text-gray-700">
        <strong>Model:</strong> {deviceReport.model} ·
        <strong> Image:</strong> {deviceReport.imageWidth} × {deviceReport.imageHeight} pixels
      </p>
      {#if deviceReport.detections.length === 0}
        <p class="text-sm bg-slate-50 rounded-lg p-4">No objects were detected above the configured confidence threshold in this image.</p>
      {:else}
        <ul class="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {#each deviceReport.detections as detection, index (index)}
            <li class="border rounded-lg border-gray-200 p-3 text-sm">
              <span class="font-semibold text-gray-900">{detection.label}</span>
              <span class="text-gray-500 ml-2">{(detection.confidence * 100).toFixed(1)}% confidence</span>
            </li>
          {/each}
        </ul>
      {/if}
      <p class="text-xs text-amber-900 rounded-md bg-amber-50 border border-amber-200 p-3">
        Real camera predictions, not yet verified street litter. The city hotspot demonstration
        uses simulated GPS-style locations; automatic GPS capture is a future field-testing step.
      </p>
    {:else}
      <div class="rounded-lg border border-dashed border-gray-300 bg-gray-50 p-5 text-sm text-gray-600">
        No Raspberry Pi reports have been saved by this local server yet.
        Capture and send a photo from the Pi to populate this panel.
        The verified static demonstration is available below.
      </div>
    {/if}
    <p class="text-xs text-gray-500">
      Prototype connection only: the latest report is saved in an ignored local folder on the
      Dell and can survive restarting the development server. This is not a deployed municipal monitoring service.
    </p>
  </section>

  <section class="rounded-xl border border-amber-300 bg-amber-50 p-5" aria-label="Important result limitations">
    <h2 class="text-base font-bold text-amber-950">Earlier camera test: what it proves, and what it doesn't</h2>
    <p class="mt-2 text-sm text-amber-950">
      The model predicted <strong>“cup” at 31.1% confidence</strong> for an object
      that was actually a plastic bottle. Its bounding box covered part of the bottle,
      but the category was <strong>incorrect</strong> and the confidence was low.
      This demonstrates that local image capture and AI inference work, <strong>not</strong>
      reliable bottle classification or autonomous litter recognition.
    </p>
  </section>

  <section class="grid md:grid-cols-2 gap-5" aria-label="Original and AI annotated photographs">
    <figure class="rounded-xl border border-gray-200 shadow-sm bg-white overflow-hidden">
      <div class="px-4 py-3 border-b border-gray-100">
        <h2 class="font-semibold text-gray-900">1. Original camera photograph</h2>
        <p class="text-sm text-gray-500">Captured by the Raspberry Pi 5 Camera Module 3</p>
      </div>
      <img
        src="/pi-demo/original.jpg"
        alt="Original indoor photograph of a partially cropped plastic bottle, captured by the Raspberry Pi Camera Module 3"
        loading="lazy"
        class="w-full object-contain bg-gray-100"
      />
      <figcaption class="p-4 text-xs text-gray-600">
        Genuine indoor camera image. The bottle was staged for a controlled test;
        it was not photographed on a city survey route.
      </figcaption>
    </figure>

    <figure class="rounded-xl border border-gray-200 shadow-sm bg-white overflow-hidden">
      <div class="px-4 py-3 border-b border-gray-100">
        <h2 class="font-semibold text-gray-900">2. YOLOv4-Tiny inference output</h2>
        <p class="text-sm text-gray-500">Processed locally on the Pi using OpenCV</p>
      </div>
      <img
        src="/pi-demo/detected.jpg"
        alt="AI annotated version of the photograph with a green bounding box and incorrect prediction: cup, 31 percent confidence"
        loading="lazy"
        class="w-full object-contain bg-gray-100"
      />
      <figcaption class="p-4 text-xs text-gray-600">
        A real AI prediction, but a low-confidence misclassification:
        <strong>cup, 31.1%</strong>. Not a confirmed bottle detection.
      </figcaption>
    </figure>
  </section>

  <section class="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
    <h2 class="text-lg font-bold text-gray-900 mb-4">How the prototype works</h2>
    <ol class="grid gap-3 md:grid-cols-4">
      <li class="rounded-lg bg-slate-50 border border-slate-200 p-4">
        <p class="text-xs text-indigo-700 font-bold mb-1">01 · CAPTURE</p>
        <h3 class="font-semibold">Pi Camera 3</h3>
        <p class="text-sm text-gray-600 mt-1">Photograph an object using a physical Raspberry Pi 5.</p>
      </li>
      <li class="rounded-lg bg-slate-50 border border-slate-200 p-4">
        <p class="text-xs text-indigo-700 font-bold mb-1">02 · INFERENCE</p>
        <h3 class="font-semibold">OpenCV + YOLOv4-Tiny</h3>
        <p class="text-sm text-gray-600 mt-1">Analyze pixels locally on the Pi's CPU; no cloud inference required.</p>
      </li>
      <li class="rounded-lg bg-slate-50 border border-slate-200 p-4">
        <p class="text-xs text-indigo-700 font-bold mb-1">03 · OUTPUT</p>
        <h3 class="font-semibold">Label + confidence</h3>
        <p class="text-sm text-gray-600 mt-1">Save a bounding box, predicted object category and model confidence.</p>
      </li>
      <li class="rounded-lg bg-slate-50 border border-slate-200 p-4">
        <p class="text-xs text-indigo-700 font-bold mb-1">04 · DEMONSTRATE</p>
        <h3 class="font-semibold">LitterMap</h3>
        <p class="text-sm text-gray-600 mt-1">Present actual camera and model output alongside a separate simulated city planning prototype.</p>
      </li>
    </ol>
  </section>

  <section class="grid gap-5 md:grid-cols-2">
    <div class="rounded-xl border border-gray-200 bg-white p-5">
      <h2 class="font-semibold text-gray-900">What works now</h2>
      <ul class="list-disc pl-5 text-sm text-gray-700 mt-3 space-y-2">
        <li>Pi 5 camera detection and image capture.</li>
        <li>Remote connectivity via SSH and Tailscale.</li>
        <li>On-device object detection using pretrained YOLOv4-Tiny.</li>
        <li>Model output with a category, confidence and bounding box.</li>
      </ul>
    </div>
    <div class="rounded-xl border border-gray-200 bg-white p-5">
      <h2 class="font-semibold text-gray-900">What still needs development</h2>
      <ul class="list-disc pl-5 text-sm text-gray-700 mt-3 space-y-2">
        <li>Reliable classification of bottles, cans and discarded litter.</li>
        <li>GPS location capture and validated municipal-vehicle deployment.</li>
        <li>Production-grade device-to-geolocated dashboard ingestion.</li>
        <li>Field testing for false positives, lighting and motion.</li>
      </ul>
    </div>
  </section>

  <p class="text-sm text-gray-600 rounded-lg bg-gray-100 p-4">
    <strong>Data integrity:</strong> No coordinates were recorded for this indoor test.
    The Cincinnati map, route observations and cleanup plans elsewhere in LitterMap use
    explicitly simulated data. This page presents saved Pi camera photographs and can display locally received
    detection metadata, but it is not a deployed geolocated litter-monitoring feed.
  </p>
</div>
