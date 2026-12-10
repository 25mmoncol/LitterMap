<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { browser } from '$app/environment';
  import { DEFAULT_CITY } from '$lib/config/city';
  import type { MissionStop, Point } from '$lib/logic/missionPlanner';

  export let stops: MissionStop[];
  export let start: Point;
  /** GeoJSON-derived [latitude, longitude] pedestrian route coordinates. */
  export let streetGeometry: Array<[number, number]> = [];

  let mapEl: HTMLDivElement;
  let map: import('leaflet').Map | undefined;
  let leaflet: typeof import('leaflet') | undefined;
  let missionLayers: import('leaflet').LayerGroup | undefined;

  function redraw() {
    if (!map || !leaflet || !missionLayers) return;
    const L = leaflet;
    missionLayers.clearLayers();

    const positions: [number, number][] = [[start.lat, start.lng]];
    for (const stop of stops) {
      positions.push([stop.zone.centerLat, stop.zone.centerLng]);
    }
    if (stops.length) positions.push([start.lat, start.lng]);

    if (streetGeometry.length > 1) {
      L.polyline(streetGeometry, {
        color: '#4f46e5',
        weight: 4,
        opacity: 0.95
      }).addTo(missionLayers);
    } else if (positions.length > 1) {
      L.polyline(positions, {
        color: '#4f46e5',
        weight: 3,
        dashArray: '8 8',
        opacity: 0.85
      }).addTo(missionLayers);
    }

    L.circleMarker([start.lat, start.lng], {
      radius: 10,
      color: '#065f46',
      fillColor: '#10b981',
      fillOpacity: 1,
      weight: 2
    }).bindTooltip('Start and return', { direction: 'top' }).addTo(missionLayers);

    for (const stop of stops) {
      const pin = L.divIcon({
        className: '',
        html: '<div style="display:flex;align-items:center;justify-content:center;' +
          'width:30px;height:30px;border-radius:9999px;background:#4338ca;' +
          'border:2px solid white;box-shadow:0 2px 8px #0005;color:white;' +
          'font:bold 14px system-ui">' + stop.order + '</div>',
        iconSize: [30, 30],
        iconAnchor: [15, 15]
      });
      L.marker([stop.zone.centerLat, stop.zone.centerLng], { icon: pin })
        .bindTooltip('Stop ' + stop.order + ': ' + stop.zone.detectionCount +
          ' simulated detections', { direction: 'top' })
        .addTo(missionLayers);
    }

    if (positions.length > 1) {
      map.fitBounds(L.latLngBounds(positions), { padding: [42, 42], maxZoom: 14 });
    } else {
      map.setView([start.lat, start.lng], DEFAULT_CITY.defaultZoom);
    }
  }

  // Redraw when the user changes crew size or available time.
  $: if (map && leaflet && missionLayers && stops && start && streetGeometry) {
    redraw();
  }

  onMount(async () => {
    if (!browser) return;
    const L = await import('leaflet');
    leaflet = L;
    map = L.map(mapEl, { zoomControl: true }).setView(
      [start.lat, start.lng], DEFAULT_CITY.defaultZoom
    );
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);
    missionLayers = L.layerGroup().addTo(map);
    redraw();
  });

  onDestroy(() => {
    map?.remove();
  });
</script>

<svelte:head>
  {#if browser}
    <link rel="stylesheet"
      href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
      integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY="
      crossorigin="anonymous" />
  {/if}
</svelte:head>

<div bind:this={mapEl} class="h-full w-full rounded-lg"
  role="application"
  aria-label="Cleanup mission stops and optional street-aware walking routes in Cincinnati"></div>
