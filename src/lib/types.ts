/**
 * LitterMap — Shared TypeScript Types
 *
 * All domain types are defined here. Every other module imports from this file
 * so there is a single source of truth for the data shape.
 *
 * NOTE: `simulated: true` is a TypeScript literal type, not just `boolean`.
 * This makes it impossible to accidentally mix real and simulated data in a
 * future union — the TypeScript compiler will reject any value where `simulated`
 * is not the exact literal `true`.
 */

// ---------------------------------------------------------------------------
// Observation
// A single litter-item detection reported by a camera on a survey vehicle.
// ---------------------------------------------------------------------------
export interface Observation {
  /** Unique identifier (e.g. "obs-001") */
  id: string;
  /** WGS-84 latitude */
  lat: number;
  /** WGS-84 longitude */
  lng: number;
  /** ISO-8601 timestamp when the detection was recorded */
  timestamp: string;
  /** ID of the SurveyRoute the vehicle was on when this was detected */
  routeId: string;
  /** Broad category of litter detected */
  itemType: 'bottle' | 'can' | 'mixed';
  /** Computer-vision model confidence score, 0–1 */
  confidence: number;
  /**
   * Optional ID from an object tracker. Must uniquely identify one object
   * across all recordings associated with this route. Only observations with
   * the same routeId and trackId may be deduplicated.
   */
  trackId?: string;
  /** Literal true — Milestone 1 data is always simulated */
  simulated: true;
}

// ---------------------------------------------------------------------------
// SurveyRoute
// A named path driven by a city vehicle equipped with a detection camera.
// ---------------------------------------------------------------------------
export interface SurveyRoute {
  /** Unique identifier (e.g. "route-central-pkwy") */
  id: string;
  /** Human-readable corridor name (e.g. "Central Parkway") */
  name: string;
  /** Type of vehicle that surveyed this route */
  vehicleType: 'city-bus' | 'garbage-truck' | 'maintenance-van';
  /** Ordered list of GPS waypoints defining the route polyline */
  waypoints: Array<{ lat: number; lng: number }>;
  /** ISO-8601 timestamp of the most recent survey pass */
  surveyedAt: string;
  /** Literal true — Milestone 1 data is always simulated */
  simulated: true;
}

// ---------------------------------------------------------------------------
// Hotspot
// A geographic grid cell that contains at least 2 deduplicated observations.
// Hotspots are computed server-side from observations + CityConfig.
// ---------------------------------------------------------------------------
export interface Hotspot {
  /** Unique identifier (e.g. "hotspot-0-3") */
  id: string;
  /** Latitude of the grid cell centre */
  centerLat: number;
  /** Longitude of the grid cell centre */
  centerLng: number;
  /** IDs of all observations that fall in this cell */
  observationIds: string[];
  /** Number of observations in this cell (convenience alias for observationIds.length) */
  count: number;
}

// ---------------------------------------------------------------------------
// ZonePriority
// Priority ranking for a hotspot zone.
// Score = detections ÷ surveyed km of route passing through the zone.
// Zones with no surveyed route are excluded from ranking (unknown, not clean).
// ---------------------------------------------------------------------------
export interface ZonePriority {
  /** ID of the Hotspot this priority record refers to */
  hotspotId: string;
  /** Latitude of the hotspot centre (denormalised for convenience) */
  centerLat: number;
  /** Longitude of the hotspot centre (denormalised for convenience) */
  centerLng: number;
  /** Detections per surveyed km (the primary ranking score) */
  score: number;
  /** Raw observation count in the zone */
  detectionCount: number;
  /** Total kilometres of survey route passing through this zone */
  surveyedKm: number;
  /** 1-based rank (1 = highest priority) */
  rank: number;
  /** Human-readable priority tier */
  label: 'High' | 'Medium' | 'Low';
}

// ---------------------------------------------------------------------------
// CityConfig
// Parameters that configure LitterMap for a specific city.
// Swap DEFAULT_CITY in src/lib/config/city.ts to target a different city.
// ---------------------------------------------------------------------------
export interface CityConfig {
  /** Display name shown in the UI (e.g. "Cincinnati, OH") */
  name: string;
  /** Default map centre latitude */
  defaultLat: number;
  /** Default map centre longitude */
  defaultLng: number;
  /** Default Leaflet zoom level (1–18) */
  defaultZoom: number;
  /**
   * Side length of the hotspot grid cell in kilometres.
   * Smaller = finer resolution; 0.5 km is a good city-scale starting point.
   */
  gridCellKm: number;
  /**
   * Optional override for the persistent "simulated data" banner text.
   * Falls back to the default message when omitted.
   */
  disclaimerText?: string;
}

// ---------------------------------------------------------------------------
// SeedFile
// Top-level shape of the seed JSON files in src/lib/data/seed/.
// ---------------------------------------------------------------------------
export interface SeedFile {
  _meta: {
    simulated: true;
    city: string;
    generated: string;
    disclaimer: string;
  };
  routes: SurveyRoute[];
  observations: Observation[];
}
