<script lang="ts">
  import type { PageData } from './$types';
  import { browser } from '$app/environment';
  import { DEFAULT_CITY } from '$lib/config/city';
  import { buildMissionPlan, type MissionPlan } from '$lib/logic/missionPlanner';

  type StreetResponse = {
    plan: MissionPlan;
    baseline: MissionPlan;
    geometry: number[][]; // GeoJSON [longitude, latitude]
    geometryWarning: string | null;
    dataSource: string;
    disclaimer: string;
  };

  let street: StreetResponse | null = null;
  let streetLoading = false;
  let streetError: string | null = null;
  let requestVersion = 0;

  function resetStreetResult() {
    // Existing estimates remain responsive; network routing is always opt-in.
    requestVersion += 1;
    streetLoading = false;
    street = null;
    streetError = null;
  }

  async function loadStreetRoutes() {
    const version = ++requestVersion;
    streetLoading = true;
    streetError = null;
    street = null;

    try {
      const response = await fetch('/api/mission-streets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ crewSize, availableMinutes })
      });
      const result = (await response.json()) as StreetResponse & { message?: string };
      if (!response.ok) throw new Error(result.message ?? 'No walking route available.');
      if (version !== requestVersion) return; // Ignore stale slider settings.
      street = result;
    } catch (error) {
      if (version !== requestVersion) return;
      streetError = error instanceof Error ? error.message : 'Walking routes unavailable.';
    } finally {
      if (version === requestVersion) streetLoading = false;
    }
  }
  import MissionMap from '$lib/components/MissionMap.svelte';

  export let data: PageData;

  let crewSize = 3;
  let availableMinutes = 90;
  const start = { lat: DEFAULT_CITY.defaultLat, lng: DEFAULT_CITY.defaultLng };

  $: settings = { crewSize, availableMinutes, start, maxStops: 6 };
  $: proposed = buildMissionPlan(data.priorities, settings, 'efficiency');
  $: baseline = buildMissionPlan(data.priorities, settings, 'priority');
  $: activePlan = street?.plan ?? proposed;
  $: activeBaseline = street?.baseline ?? baseline;
  $: difference = activePlan.coveredDetections - activeBaseline.coveredDetections;
  $: streetGeometry = (street?.geometry ?? [])
    .filter(pair => Array.isArray(pair) && pair.length >= 2)
    .map(pair => [pair[1], pair[0]] as [number, number]);
</script>

<svelte:head>
  <title>Cleanup Mission Planner | LitterMap</title>
</svelte:head>

<div class="w-full max-w-screen-2xl mx-auto px-4 py-6 space-y-5">
  <header>
    <a href="/" class="text-sm text-indigo-700 hover:underline">← Back to dashboard</a>
    <div class="flex flex-wrap gap-2 items-center mt-2">
      <h1 class="text-2xl font-bold text-gray-900">Cleanup Mission Planner</h1>
      <span class="rounded-full px-2 py-1 text-xs font-semibold bg-amber-100 text-amber-800">
        Demonstration only
      </span>
    </div>
    <p class="text-sm text-gray-600 mt-1 max-w-3xl">
      Pick a crew size and a time budget. LitterMap suggests which surveyed
      hotspots a single cleanup crew could visit, including a return to downtown Cincinnati.
      All detections and cleanup-time assumptions are simulated.
    </p>
  </header>

  {#if data.error}
    <div class="rounded-lg p-5 bg-red-50 text-red-800 border border-red-200" role="alert">
      {data.error}
    </div>
  {:else}
    <section class="grid gap-4 lg:grid-cols-[340px_1fr]">
      <div class="space-y-4">
        <div class="bg-white rounded-lg border border-gray-200 p-5 shadow-sm">
          <h2 class="text-base font-semibold text-gray-900 mb-4">Mission settings</h2>
          <div class="mb-5">
            <label for="crew-size" class="flex justify-between text-sm font-medium text-gray-700">
              <span>Available volunteers</span>
              <span>{crewSize}</span>
            </label>
            <input id="crew-size" aria-label="Available volunteers"
              type="range" min="1" max="6" step="1"
              bind:value={crewSize} on:input={resetStreetResult} class="w-full mt-2 accent-indigo-600" />
          </div>
          <div>
            <label for="time-budget" class="flex justify-between text-sm font-medium text-gray-700">
              <span>Time per crew</span>
              <span>{availableMinutes} min</span>
            </label>
            <input id="time-budget" aria-label="Time per crew"
              type="range" min="30" max="240" step="15"
              bind:value={availableMinutes} on:input={resetStreetResult} class="w-full mt-2 accent-indigo-600" />
          </div>
          <div class="mt-5 border-t border-gray-100 pt-4 text-xs text-gray-600 space-y-1">
            <p><strong>Starting point:</strong> Downtown Cincinnati (demo depot)</p>
            <p><strong>Crew:</strong> One group traveling together</p>
            <p><strong>Work estimate:</strong> 5 min setup per stop + 2.5 min per detection divided by crew size</p>
            <p><strong>Travel estimate:</strong>
              {street ? 'OpenStreetMap walking-network routes (estimated travel times)' : '4.5 km/h walking; straight-line distance × 1.4'}
            </p>
          </div>
          <div class="mt-4 border-t border-gray-100 pt-4 space-y-2">
            <button type="button"
              on:click={loadStreetRoutes}
              disabled={streetLoading}
              class="w-full rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-semibold text-sm px-3 py-2.5">
              {streetLoading ? 'Calculating walking routes…' : 'Calculate street-aware walking route'}
            </button>
            {#if street}
              <div class="text-xs text-green-800 bg-green-50 border border-green-200 rounded-md p-2" role="status">
                Using walking routes from OpenStreetMap. This is not a safety or accessibility guarantee.
              </div>
              <button type="button" on:click={resetStreetResult}
                class="text-xs text-indigo-700 hover:underline">Return to approximate estimate</button>
            {:else}
              <p class="text-xs text-gray-500">
                Street routing is optional and makes a small request to the public
                FOSSGIS OSRM service. Adjusting a slider returns to the offline estimate.
              </p>
            {/if}
            {#if streetError}
              <p role="alert" class="text-xs text-red-800 rounded-md border border-red-200 bg-red-50 p-2">
                {streetError} Showing the approximate estimate instead.
              </p>
            {/if}
            {#if street?.geometryWarning}
              <p role="status" class="text-xs text-amber-800">{street.geometryWarning}</p>
            {/if}
          </div>
        </div>

        <div class="bg-indigo-50 rounded-lg border border-indigo-200 p-5">
          <h2 class="font-semibold text-indigo-950">Comparison with priority-only planning</h2>
          <p class="text-sm mt-2 text-indigo-900">
            Suggested itinerary covers <strong>{activePlan.coveredDetections}</strong>
            simulated detections; choosing highest-density zones first covers
            <strong>{activeBaseline.coveredDetections}</strong> within the same modeled time.
          </p>
          <p class="text-sm mt-2 text-indigo-800">
            {#if difference > 0}
              This demonstration covers {difference} more detections with the efficiency heuristic.
            {:else if difference === 0}
              Both strategies cover the same number of detections in this scenario.
            {:else}
              The priority-only approach covers {-difference} more detections here.
            {/if}
          </p>
          <p class="text-xs mt-3 text-indigo-700">
            This is a comparison of two simple heuristics, not measured cleanup performance
            or proof of global optimization.
          </p>
        </div>
      </div>

      <div class="space-y-4 min-w-0">
        <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div class="rounded-lg border border-gray-200 bg-white p-4">
            <p class="text-2xl font-bold text-gray-900">{activePlan.stops.length}</p>
            <p class="text-xs text-gray-500">Planned stops</p>
          </div>
          <div class="rounded-lg border border-gray-200 bg-white p-4">
            <p class="text-2xl font-bold text-gray-900">{activePlan.coveredDetections}</p>
            <p class="text-xs text-gray-500">Survey detections covered</p>
          </div>
          <div class="rounded-lg border border-gray-200 bg-white p-4">
            <p class="text-2xl font-bold text-gray-900">{activePlan.totalMinutes.toFixed(0)} min</p>
            <p class="text-xs text-gray-500">Estimated time incl. return</p>
          </div>
          <div class="rounded-lg border border-gray-200 bg-white p-4">
            <p class="text-2xl font-bold text-gray-900">{activePlan.travelKm.toFixed(1)} km</p>
            <p class="text-xs text-gray-500">Approximate walking distance</p>
          </div>
        </div>

        <div class="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
          <div class="px-4 py-3 border-b border-gray-100">
            <h2 class="font-semibold text-gray-900">Illustrative mission map</h2>
            <p class="text-xs text-gray-500">
              Numbered stops are approximate hotspot locations.
              {street && streetGeometry.length > 1
                ? 'Solid purple line shows modeled walking-network paths, not verified safe access.'
                : 'Dashed lines are straight-line connections, not navigable street directions.'}
            </p>
          </div>
          <div class="h-[340px] md:h-[450px]">
            {#if browser}
              <MissionMap stops={activePlan.stops} {start} {streetGeometry} />
            {:else}
              <div class="w-full h-full bg-gray-100 flex items-center justify-center text-gray-500">
                Loading mission map…
              </div>
            {/if}
          </div>
        </div>
      </div>
    </section>

    <section class="bg-white border border-gray-200 rounded-lg shadow-sm p-5">
      <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h2 class="text-lg font-semibold text-gray-900">Suggested cleanup itinerary</h2>
        <span class="text-xs text-gray-500">Estimated walking {activePlan.travelMinutes.toFixed(0)} min + site work {activePlan.serviceMinutes.toFixed(0)} min</span>
      </div>
      {#if proposed.stops.length === 0}
        <p class="text-sm text-gray-600">
          No surveyed hotspot fits the current time budget once travel, estimated work and
          the return journey are included. Try more time or a larger crew.
        </p>
      {:else}
        <ol class="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {#each activePlan.stops as stop (stop.zone.hotspotId)}
            <li class="border border-gray-200 rounded-lg p-4 bg-gray-50">
              <div class="flex items-center gap-2">
                <span class="w-7 h-7 rounded-full bg-indigo-600 text-white text-xs font-bold flex items-center justify-center">{stop.order}</span>
                <strong class="text-sm text-gray-900">Hotspot {stop.zone.rank}</strong>
                <span class="text-xs px-2 py-0.5 rounded-full bg-white border border-gray-200">{stop.zone.label}</span>
              </div>
              <p class="text-sm text-gray-700 mt-2">
                {stop.zone.detectionCount} simulated detections
              </p>
              <p class="text-xs text-gray-500 mt-1">
                Approx. {stop.approachMinutes.toFixed(0)} min travel from previous stop,
                {stop.serviceMinutes.toFixed(0)} min onsite
              </p>
              <p class="text-xs font-mono text-gray-400 mt-1">
                {stop.zone.centerLat.toFixed(4)}, {stop.zone.centerLng.toFixed(4)}
              </p>
            </li>
          {/each}
        </ol>
      {/if}
      <p class="text-xs text-gray-500 mt-4 border-t border-gray-100 pt-3">
        Planning prototype only. Observations are fictional, and not every detection
        represents a unique litter item. Accessibility, safe entry, equipment capacity,
        and actual pickup times are not modeled. Street routing, when enabled, is a
        walking-network approximation without guaranteed safe access or live closures.
        Unsurveyed areas remain unknown, not clean.
        <a class="underline" href="https://routing.openstreetmap.de/about.html"
          target="_blank" rel="noopener noreferrer">FOSSGIS OSRM route data</a>
        and <a class="underline" href="https://www.openstreetmap.org/copyright"
          target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>.
      </p>
    </section>
  {/if}
</div>
