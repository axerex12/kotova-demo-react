import { test } from 'node:test';
import assert from 'node:assert/strict';
import { minutes, routeMinutes, bestRoute, decodePolyline, roadPath } from './route.js';
import { OFFICE, SITES, URGENT_SITES } from './data.js';

const ALL = [OFFICE, ...SITES, ...URGENT_SITES];
const site = (name) => SITES.find((s) => s.name.includes(name));

test('table has a positive drive time for every pair of points', () => {
  for (const a of ALL) {
    for (const b of ALL) {
      if (a === b) assert.equal(minutes(a, b), 0);
      else assert.ok(minutes(a, b) > 0, `${a.name} -> ${b.name}`);
    }
  }
});

test('unknown point throws a clear error', () => {
  assert.throws(() => minutes(OFFICE, { name: 'Nowhere' }), /No road data/);
});

test('best route visits the site next to the office first', () => {
  // Pitäjänmäki is ~500 m from the office; Eira is across the city.
  const near = site('Pitäjänmäki');
  const far = site('Eira');
  assert.deepEqual(bestRoute(OFFICE, [far, near]), [near, far]);
});

test('best route is never slower than the given order', () => {
  const stops = SITES.slice(0, 5);
  assert.ok(routeMinutes(OFFICE, bestRoute(OFFICE, stops)) <= routeMinutes(OFFICE, stops));
});

test('decodes the example polyline from Google\'s documentation', () => {
  assert.deepEqual(decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@'), [
    [38.5, -120.2],
    [40.7, -120.95],
    [43.252, -126.453],
  ]);
});

test('road path starts at the office and ends at the last stop', () => {
  const stops = SITES.slice(0, 3);
  const path = roadPath(OFFICE, stops);
  const [first, last] = [path[0], path.at(-1)];
  const close = ([lat, lng], p) => Math.abs(lat - p.lat) < 0.01 && Math.abs(lng - p.lng) < 0.01; // ~1 km: roads snap to the nearest street
  assert.ok(close(first, OFFICE));
  assert.ok(close(last, stops.at(-1)));
});
