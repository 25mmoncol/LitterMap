<script lang="ts">
  import type { PageData } from './$types';
  import StatsPanel from '$lib/components/StatsPanel.svelte';
  import RouteList from '$lib/components/RouteList.svelte';
  import PriorityPanel from '$lib/components/PriorityPanel.svelte';
  import MapView from '$lib/components/MapView.svelte';
  import { browser } from '$app/environment';

  export let data: PageData;

  $: ({ observations, routes, priorities, error } = data);

  let selectedRouteId: string | null = null;

  $: highPriorityCount = priorities.filter((p) => p.label === 'High').length;

  // Mobile: toggle between map and sidebar
  let showSidebar = false;
</script>

<svelte:head>
  <title>LitterMap — Cincinnati</title>
</svelte:head>

<!-- Error state -->
{#if error}
  <div class="flex-1 flex items-center justify-center p-8">
    <div class="bg-red-50 border border-red-200 rounded-lg p-6 max-w-md text-center">
      <svg class="w-10 h-10 text-red-400 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
          d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
      </svg>
      <h2 class="text-red-700 font-semibold mb-1">Failed to load data</h2>
      <p class="text-red-600 text-sm">{error}</p>
    </div>
  </div>

<!-- Main dashboard -->
{:else}
  <div class="flex-1 flex flex-col max-w-screen-2xl mx-auto w-full px-4 py-4 gap-4">

    <!-- Stats row -->
    <StatsPanel
      observationCount={observations.length}
      routeCount={routes.length}
      hotspotCount={priorities.length}
      {highPriorityCount}
    />

    <!-- Mobile: toggle button -->
    <div class="flex lg:hidden gap-2">
      <button
        class="flex-1 py-2 text-sm font-medium rounded-md border transition-colors
          {!showSidebar ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-700 border-gray-300'}"
        on:click={() => (showSidebar = false)}
      >
        Map
      </button>
      <button
        class="flex-1 py-2 text-sm font-medium rounded-md border transition-colors
          {showSidebar ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-700 border-gray-300'}"
        on:click={() => (showSidebar = true)}
      >
        Details
      </button>
    </div>

    <!-- Map + sidebar layout -->
    <div class="flex-1 grid lg:grid-cols-[1fr_320px] gap-4" style="min-height:520px">

      <!-- Map panel -->
      <div class="relative rounded-lg overflow-hidden shadow-sm border border-gray-200
        {showSidebar ? 'hidden lg:block' : 'block'}">

        {#if browser}
          <MapView
            {observations}
            {routes}
            {priorities}
            {selectedRouteId}
          />
        {:else}
          <!-- SSR placeholder so layout doesn't jump -->
          <div class="w-full h-full bg-gray-100 flex items-center justify-center text-gray-400 text-sm">
            Loading map…
          </div>
        {/if}

        <!-- Map legend -->
        <div class="absolute bottom-4 left-4 bg-white/90 backdrop-blur-sm rounded-md shadow border border-gray-200 p-2.5 text-xs z-[400]">
          <p class="font-semibold text-gray-700 mb-1.5">Observations</p>
          <div class="flex flex-col gap-1 mb-2">
            <span class="flex items-center gap-1.5"><span class="w-3 h-3 rounded-full bg-teal-600 inline-block"></span>Bottle</span>
            <span class="flex items-center gap-1.5"><span class="w-3 h-3 rounded-full bg-red-600 inline-block"></span>Can</span>
            <span class="flex items-center gap-1.5"><span class="w-3 h-3 rounded-full bg-purple-700 inline-block"></span>Mixed</span>
          </div>
          <p class="font-semibold text-gray-700 mb-1.5">Routes</p>
          <div class="flex flex-col gap-1 mb-2">
            <span class="flex items-center gap-1.5"><span class="w-3 h-1 rounded bg-blue-600 inline-block"></span>City Bus</span>
            <span class="flex items-center gap-1.5"><span class="w-3 h-1 rounded bg-green-600 inline-block"></span>Garbage Truck</span>
            <span class="flex items-center gap-1.5"><span class="w-3 h-1 rounded bg-orange-500 inline-block"></span>Maint. Van</span>
          </div>
          <p class="font-semibold text-gray-700 mb-1.5">Hotspots</p>
          <div class="flex flex-col gap-1">
            <span class="flex items-center gap-1.5"><span class="w-3 h-3 rounded-full border-2 border-red-400 inline-block"></span>High</span>
            <span class="flex items-center gap-1.5"><span class="w-3 h-3 rounded-full border-2 border-amber-400 inline-block"></span>Medium</span>
            <span class="flex items-center gap-1.5"><span class="w-3 h-3 rounded-full border-2 border-green-500 inline-block"></span>Low</span>
          </div>
        </div>
      </div>

      <!-- Sidebar -->
      <div class="flex flex-col gap-4 {showSidebar ? 'flex' : 'hidden lg:flex'}" style="min-height:0">
        <!-- Route list: fixed height with internal scroll -->
        <div class="flex-1 min-h-0" style="max-height:300px">
          <RouteList
            {routes}
            {selectedRouteId}
            on:selectRoute={(e) => {
              selectedRouteId = e.detail;
              showSidebar = false; // jump back to map on mobile
            }}
          />
        </div>

        <!-- Priority panel: fixed height with internal scroll -->
        <div class="flex-1 min-h-0" style="max-height:calc(100% - 316px);min-height:240px">
          <PriorityPanel {priorities} />
        </div>
      </div>
    </div>

  </div>
{/if}
