import { readFileSync } from 'fs';

const data = JSON.parse(readFileSync('./src/lib/data/seed/cincinnati.json', 'utf8'));
const errors = [];

// Meta checks
if (data._meta.simulated !== true) errors.push('_meta.simulated must be true');
if (!data._meta.city) errors.push('_meta.city missing');
if (!data._meta.disclaimer) errors.push('_meta.disclaimer missing');

// Route checks
const validVehicles = new Set(['city-bus', 'garbage-truck', 'maintenance-van']);
const routeIds = new Set();
for (const r of data.routes) {
  if (!r.id || !r.name || !r.surveyedAt) errors.push(`Route ${r.id}: missing required field`);
  if (r.simulated !== true) errors.push(`Route ${r.id}: simulated must be true`);
  if (!validVehicles.has(r.vehicleType)) errors.push(`Route ${r.id}: invalid vehicleType "${r.vehicleType}"`);
  if (!Array.isArray(r.waypoints) || r.waypoints.length < 2) errors.push(`Route ${r.id}: needs >= 2 waypoints`);
  routeIds.add(r.id);
}

// Observation checks
const validItemTypes = new Set(['bottle', 'can', 'mixed']);
let bottles = 0, cans = 0, mixed = 0;
const obsIds = new Set();
for (const o of data.observations) {
  if (obsIds.has(o.id)) errors.push(`Duplicate obs id: ${o.id}`);
  obsIds.add(o.id);
  if (o.simulated !== true) errors.push(`Obs ${o.id}: simulated must be true`);
  if (!validItemTypes.has(o.itemType)) errors.push(`Obs ${o.id}: invalid itemType "${o.itemType}"`);
  if (!routeIds.has(o.routeId)) errors.push(`Obs ${o.id}: unknown routeId "${o.routeId}"`);
  if (o.confidence < 0.55 || o.confidence > 0.97) errors.push(`Obs ${o.id}: confidence ${o.confidence} out of expected range`);
  if (!o.timestamp.endsWith('Z')) errors.push(`Obs ${o.id}: timestamp not ISO-8601 UTC`);
  if (o.itemType === 'bottle') bottles++;
  else if (o.itemType === 'can') cans++;
  else mixed++;
}

const total = data.observations.length;
console.log('Routes:      ', data.routes.length);
console.log('Observations:', total);
console.log('  bottles:', bottles, `(${(bottles/total*100).toFixed(0)}%)`);
console.log('  cans:   ', cans, `(${(cans/total*100).toFixed(0)}%)`);
console.log('  mixed:  ', mixed, `(${(mixed/total*100).toFixed(0)}%)`);
console.log('Route IDs:', [...routeIds].join(', '));

if (errors.length) {
  console.error('\nVALIDATION ERRORS:');
  errors.forEach(e => console.error(' -', e));
  process.exit(1);
} else {
  console.log('\nAll validation checks passed.');
}
