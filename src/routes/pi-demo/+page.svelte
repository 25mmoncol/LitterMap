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
      A Raspberry Pi 5 with a Camera Module 3 captured a real indoor photograph.
      YOLOv4-Tiny ran on the Pi's CPU through OpenCV, returned an object label and
      confidence score, and produced an annotated image.
    </p>
  </header>

  <section class="rounded-xl border border-amber-300 bg-amber-50 p-5" aria-label="Important result limitations">
    <h2 class="text-base font-bold text-amber-950">What this test proves, and what it doesn't</h2>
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
        <li>Live device-to-dashboard data ingestion.</li>
        <li>Field testing for false positives, lighting and motion.</li>
      </ul>
    </div>
  </section>

  <p class="text-sm text-gray-600 rounded-lg bg-gray-100 p-4">
    <strong>Data integrity:</strong> No coordinates were recorded for this indoor test.
    The Cincinnati map, route observations and cleanup plans elsewhere in LitterMap use
    explicitly simulated data. This page is a static presentation of actual Pi-captured
    photos and model results, not a live feed or confirmed geolocated litter observation.
  </p>
</div>
