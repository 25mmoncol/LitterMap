<script lang="ts">
  export let observationCount: number;
  export let routeCount: number;
  export let hotspotCount: number;
  export let highPriorityCount: number;

  const cards = [
    {
      label: 'Total Detections',
      value: observationCount,
      unit: 'items',
      color: 'bg-blue-600',
      icon: 'M15 12a3 3 0 11-6 0 3 3 0 016 0z M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z'
    },
    {
      label: 'Routes Surveyed',
      value: routeCount,
      unit: 'routes',
      color: 'bg-indigo-600',
      icon: 'M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7'
    },
    {
      label: 'Hotspot Zones',
      value: hotspotCount,
      unit: 'zones',
      color: 'bg-orange-500',
      icon: 'M17.657 18.657A8 8 0 016.343 7.343S7 9 9 10c0-2 .5-5 2.986-7C14 5 16.09 5.777 17.656 7.343A7.975 7.975 0 0120 13a7.975 7.975 0 01-2.343 5.657z M9.879 16.121A3 3 0 1012.015 11L11 14H9c0 .768.293 1.536.879 2.121z'
    },
    {
      label: 'High Priority',
      value: highPriorityCount,
      unit: 'zones',
      color: 'bg-red-600',
      icon: 'M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z'
    }
  ];
</script>

<div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
  {#each cards as card}
    <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-4 flex items-start gap-3">
      <div class="rounded-md p-2 {card.color} flex-shrink-0">
        <svg class="w-5 h-5 text-white" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" d={card.icon} />
        </svg>
      </div>
      <div>
        <p class="text-2xl font-bold text-gray-900 leading-none">{card.value}</p>
        <p class="text-xs text-gray-500 mt-0.5">{card.label}</p>
      </div>
    </div>
  {/each}
</div>
