<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { browser } from '$app/environment';
  import type { Observation, SurveyRoute, ZonePriority } from '$lib/types';
  import { DEFAULT_CITY } from '$lib/config/city';

  export let observations: Observation[];
  export let routes: SurveyRoute[];
  export let priorities: ZonePriority[];
  export let selectedRouteId: string | null = null;

  // Leaflet types — imported dynamically so they don't run during SSR
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  type L = any;

  let mapEl: HTMLDivElement;
  let map: L = null;
  let leaflet: L = null;

  // Layer groups — recreated when props change
  let obsLayerGroup: L = null;
  let routeLayerGroup: L = null;
  let hotspotLayerGroup: L = null;

  // Per-route polyline map for highlight support
  const routePolylines = new Map<string, L>();

  // ---- Colour palettes --------------------------------------------------- //

  const itemColor: Record<string, string> = {
    bottle: '#0d9488', // teal
    can:    '#dc2626', // red
    mixed:  '#7c3aed'  // purple
  };

  const vehicleColor: Record<string, string> = {
    'city-bus':        '#2563eb', // blue
    'garbage-truck':   '#16a34a', // green
    'maintenance-van': '#ea580c'  // orange
  };

  const priorityColor: Record<string, string> = {
    High:   '#ef4444',
    Medium: '#f59e0b',
    Low:    '#22c55e'
  };

  // ---- Helpers ------------------------------------------------------------ //

  function formatDate(iso: string): string {
    return new Date(iso).toLocaleDateString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric'
    });
  }

  // ---- Layer builders ----------------------------------------------------- //

  function buildObservationLayers(L: L) {
    obsLayerGroup?.clearLayers();
    obsLayerGroup = L.layerGroup().addTo(map);

    for (const obs of observations) {
      const marker = L.circleMarker([obs.lat, obs.lng], {
        radius: 6,
        fillColor: itemColor[obs.itemType] ?? '#6b7280',
        color: '#fff',
        weight: 1.5,
        opacity: 1,
        fillOpacity: 0.85
      });

      marker.bindPopup(`
        <div style="font-family:system-ui,sans-serif;font-size:13px;min-width:170px">
          <p style="margin:0 0 4px;font-weight:600;text-transform:capitalize">${obs.itemType}</p>
          <p style="margin:0 0 2px;color:#6b7280">Confidence: ${(obs.confidence * 100).toFixed(0)}%</p>
          <p style="margin:0 0 2px;color:#6b7280">Route: ${obs.routeId.replace('route-', '').replace(/-/g, ' ')}</p>
          <p style="margin:0;color:#6b7280">${formatDate(obs.timestamp)}</p>
          <p style="margin:4px 0 0;font-size:11px;color:#f59e0b;font-weight:600">⚠ Simulated</p>
        </div>
      `);

      obsLayerGroup.addLayer(marker);
    }
  }

  function buildRouteLayers(L: L) {
    routeLayerGroup?.clearLayers();
    routeLayerGroup = L.layerGroup().addTo(map);
    routePolylines.clear();

    for (const route of routes) {
      const latLngs = route.waypoints.map((wp) => [wp.lat, wp.lng]);
      const isSelected = route.id === selectedRouteId;
      const color = vehicleColor[route.vehicleType] ?? '#6b7280';

      const polyline = L.polyline(latLngs, {
        color,
        weight: isSelected ? 6 : 3,
        opacity: isSelected ? 1 : 0.7,
        dashArray: isSelected ? undefined : '6 4'
      });

      polyline.bindPopup(`
        <div style="font-family:system-ui,sans-serif;font-size:13px">
          <p style="margin:0 0 4px;font-weight:600">${route.name}</p>
          <p style="margin:0 0 2px;color:#6b7280">${route.vehicleType.replace(/-/g, ' ')}</p>
          <p style="margin:0;color:#6b7280">Surveyed ${formatDate(route.surveyedAt)}</p>
        </div>
      `);

      routeLayerGroup.addLayer(polyline);
      routePolylines.set(route.id, polyline);
    }
  }

  function buildHotspotLayers(L: L) {
    hotspotLayerGroup?.clearLayers();
    hotspotLayerGroup = L.layerGroup().addTo(map);

    for (const zone of priorities) {
      const color = priorityColor[zone.label] ?? '#6b7280';
      const radius = 200 + zone.detectionCount * 30; // visual scale

      const circle = L.circle([zone.centerLat, zone.centerLng], {
        radius,
        color,
        weight: 1.5,
        fillColor: color,
        fillOpacity: 0.12
      });

      circle.bindPopup(`
        <div style="font-family:system-ui,sans-serif;font-size:13px;min-width:180px">
          <p style="margin:0 0 4px;font-weight:600">Hotspot — <span style="color:${color}">${zone.label} Priority</span></p>
          <p style="margin:0 0 2px;color:#6b7280">Score: ${zone.score.toFixed(2)} det/km</p>
          <p style="margin:0 0 2px;color:#6b7280">Detections: ${zone.detectionCount}</p>
          <p style="margin:0 0 4px;color:#6b7280">Surveyed: ${zone.surveyedKm.toFixed(2)} km</p>
          <p style="margin:0;font-size:11px;color:#f59e0b;font-weight:600">⚠ Simulated data</p>
        </div>
      `);

      hotspotLayerGroup.addLayer(circle);
    }
  }

  /** Fit the map to actual surveyed waypoints rather than the wider region. */
  function fitSurveyBounds() {
    if (!map || !leaflet) return;
    const points = routes.flatMap((route) => route.waypoints.map((p) => [p.lat, p.lng]));
    if (points.length > 0) {
      map.fitBounds(leaflet.latLngBounds(points), { padding: [32, 32], maxZoom: 14 });
    } else {
      map.setView([DEFAULT_CITY.defaultLat, DEFAULT_CITY.defaultLng], DEFAULT_CITY.defaultZoom);
    }
  }

  // ---- Reactive: highlight selected route --------------------------------- //

  $: if (map && leaflet) {
    // Re-style all polylines when selectedRouteId changes
    for (const [id, poly] of routePolylines) {
      const isSelected = id === selectedRouteId;
      poly.setStyle({
        weight: isSelected ? 6 : 3,
        opacity: isSelected ? 1 : 0.7,
        dashArray: isSelected ? '' : '6 4'
      });
      if (isSelected) {
        poly.bringToFront();
        map.fitBounds(poly.getBounds(), { padding: [40, 40] });
      }
    }
    // Return to the surveyed corridors rather than the whole metro area.
    if (selectedRouteId === null) fitSurveyBounds();
  }

  // ---- Lifecycle ---------------------------------------------------------- //

  onMount(async () => {
    if (!browser) return;

    // Dynamic import avoids SSR crash
    leaflet = await import('leaflet');
    const L = leaflet;

    // Fix Leaflet's default icon path (broken in bundlers)
    delete (L.Icon.Default.prototype as Record<string, unknown>)._getIconUrl;
    L.Icon.Default.mergeOptions({
      iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
      iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
      shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png'
    });

    map = L.map(mapEl, {
      center: [DEFAULT_CITY.defaultLat, DEFAULT_CITY.defaultLng],
      zoom: DEFAULT_CITY.defaultZoom,
      zoomControl: true
    });

    // OpenStreetMap tiles — free, no API key required
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19
    }).addTo(map);

    buildRouteLayers(L);
    buildHotspotLayers(L);
    buildObservationLayers(L);
    fitSurveyBounds();
  });

  onDestroy(() => {
    map?.remove();
  });
</script>

<!-- Leaflet CSS — loaded only in browser via svelte:head -->
<svelte:head>
  {#if browser}
    <link
      rel="stylesheet"
      href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
      integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY="
      crossorigin="anonymous"
    />
  {/if}
</svelte:head>

<div
  bind:this={mapEl}
  class="w-full h-full rounded-lg"
  aria-label="Interactive litter map of Cincinnati"
  role="application"
></div>
