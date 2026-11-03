<script lang="ts">
  import type { ZonePriority } from '$lib/types';

  export let priorities: ZonePriority[];

  const labelStyle: Record<string, string> = {
    High:   'bg-red-100 text-red-800 ring-1 ring-red-300',
    Medium: 'bg-amber-100 text-amber-800 ring-1 ring-amber-300',
    Low:    'bg-green-100 text-green-800 ring-1 ring-green-300'
  };
</script>

<div class="bg-white rounded-lg shadow-sm border border-gray-200 flex flex-col h-full">
  <div class="px-4 py-3 border-b border-gray-200 flex-shrink-0">
    <h2 class="font-semibold text-gray-800 text-sm">Cleanup Priority Ranking</h2>
    <p class="text-xs text-gray-500 mt-0.5">Ranked by detections per surveyed km</p>
  </div>

  {#if priorities.length === 0}
    <div class="flex-1 flex items-center justify-center text-sm text-gray-400 p-4">
      No hotspot data available.
    </div>
  {:else}
    <ul class="flex-1 overflow-y-auto divide-y divide-gray-100">
      {#each priorities as zone}
        <li class="px-4 py-3 flex items-start gap-3">
          <!-- Rank badge -->
          <span class="flex-shrink-0 w-6 h-6 rounded-full bg-gray-100 text-gray-600 text-xs font-bold flex items-center justify-center mt-0.5">
            {zone.rank}
          </span>

          <div class="flex-1 min-w-0">
            <div class="flex items-center gap-2 flex-wrap">
              <!-- Priority label -->
              <span class="text-xs font-semibold px-1.5 py-0.5 rounded-full {labelStyle[zone.label] ?? ''}">
                {zone.label}
              </span>
              <!-- Density score -->
              <span class="text-sm font-bold text-gray-900">{zone.score.toFixed(2)}</span>
              <span class="text-xs text-gray-500">det/km</span>
            </div>
            <p class="text-xs text-gray-600 mt-1">
              {zone.detectionCount} detection{zone.detectionCount !== 1 ? 's' : ''}
              &middot; {zone.surveyedKm.toFixed(2)} km surveyed
            </p>
            <p class="text-xs text-gray-400 font-mono mt-0.5 truncate">
              {zone.centerLat.toFixed(4)}, {zone.centerLng.toFixed(4)}
            </p>
          </div>
        </li>
      {/each}
    </ul>

    <!-- Disclaimer -->
    <div class="px-4 py-2.5 border-t border-gray-100 bg-gray-50 flex-shrink-0">
      <p class="text-xs text-gray-500 italic leading-snug">
        Rankings are based on sample observations — not verified municipal pollution data.
        Unsurveyed areas are excluded as unknown, not clean.
      </p>
    </div>
  {/if}
</div>
