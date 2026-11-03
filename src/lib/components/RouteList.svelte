<script lang="ts">
  import type { SurveyRoute } from '$lib/types';
  import { createEventDispatcher } from 'svelte';

  export let routes: SurveyRoute[];
  export let selectedRouteId: string | null = null;

  const dispatch = createEventDispatcher<{ selectRoute: string | null }>();

  function formatDate(iso: string): string {
    return new Date(iso).toLocaleDateString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric'
    });
  }

  const vehicleLabel: Record<string, string> = {
    'city-bus': 'City Bus',
    'garbage-truck': 'Garbage Truck',
    'maintenance-van': 'Maintenance Van'
  };

  const vehicleColor: Record<string, string> = {
    'city-bus': 'bg-blue-100 text-blue-800',
    'garbage-truck': 'bg-green-100 text-green-800',
    'maintenance-van': 'bg-orange-100 text-orange-800'
  };

  function toggle(id: string) {
    dispatch('selectRoute', selectedRouteId === id ? null : id);
  }
</script>

<div class="bg-white rounded-lg shadow-sm border border-gray-200 flex flex-col h-full">
  <div class="px-4 py-3 border-b border-gray-200 flex-shrink-0">
    <h2 class="font-semibold text-gray-800 text-sm">Survey Routes</h2>
    <p class="text-xs text-gray-500 mt-0.5">Click a route to highlight it on the map</p>
  </div>

  {#if routes.length === 0}
    <div class="flex-1 flex items-center justify-center text-sm text-gray-400 p-4">
      No routes available.
    </div>
  {:else}
    <ul class="flex-1 overflow-y-auto divide-y divide-gray-100">
      {#each routes as route}
        <li>
          <button
            class="w-full text-left px-4 py-3 hover:bg-gray-50 transition-colors
              {selectedRouteId === route.id ? 'bg-blue-50 border-l-4 border-blue-500' : ''}"
            on:click={() => toggle(route.id)}
            aria-pressed={selectedRouteId === route.id}
          >
            <div class="flex items-start justify-between gap-2">
              <span class="font-medium text-sm text-gray-900 leading-tight">{route.name}</span>
              <span class="text-xs px-1.5 py-0.5 rounded-full font-medium flex-shrink-0
                {vehicleColor[route.vehicleType] ?? 'bg-gray-100 text-gray-700'}">
                {vehicleLabel[route.vehicleType] ?? route.vehicleType}
              </span>
            </div>
            <p class="text-xs text-gray-500 mt-1">Surveyed {formatDate(route.surveyedAt)}</p>
            <p class="text-xs text-gray-400 mt-0.5">{route.waypoints.length} waypoints</p>
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</div>
