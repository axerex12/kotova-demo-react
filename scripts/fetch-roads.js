// One-off script: asks the free OSRM router for real road data between every
// pair of points and saves it next to the app:
//   src/durations.json  drive minutes   { from: { to: 14.2 } }
//   src/roads.json      road shapes     { from: { to: "encoded polyline" } }
// The app only reads these files, so the demo never needs the network.
// Re-run after changing data.js (takes ~11 min, OSRM allows 1 request/second):
//   npm run roads
import { writeFileSync } from 'node:fs';
import { OFFICE, SITES, URGENT_SITES } from '../src/data.js';

const OSRM = 'https://router.project-osrm.org';
const points = [OFFICE, ...SITES, ...URGENT_SITES];
const lngLat = (p) => `${p.lng},${p.lat}`; // OSRM wants lng,lat
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// GET an OSRM url, retrying a few times because the free server is sometimes busy.
async function osrm(url) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await fetch(url);
    if (res.ok) {
      const body = await res.json();
      if (body.code === 'Ok') return body;
    }
    await sleep(5000 * attempt);
  }
  throw new Error(`OSRM failed 3 times: ${url}`);
}

function save(file, data) {
  writeFileSync(new URL(`../src/${file}`, import.meta.url), JSON.stringify(data, null, 2));
}

// 1. Drive times: one request returns every pair (seconds), stored as minutes with 1 decimal.
const table = await osrm(`${OSRM}/table/v1/driving/${points.map(lngLat).join(';')}?annotations=duration`);
const durations = {};
points.forEach((from, i) => {
  durations[from.name] = {};
  points.forEach((to, j) => {
    durations[from.name][to.name] = Math.round(table.durations[i][j] / 6) / 10;
  });
});
save('durations.json', durations);
console.log('Saved src/durations.json');

// 2. Road shapes: one request per direction (A->B can differ from B->A because of one-way streets).
const roads = {};
for (const from of points) {
  roads[from.name] = {};
  for (const to of points) {
    if (from === to) continue;
    const route = await osrm(`${OSRM}/route/v1/driving/${lngLat(from)};${lngLat(to)}?overview=full`);
    roads[from.name][to.name] = route.routes[0].geometry;
    await sleep(1000);
  }
  console.log(`Roads from ${from.name} done`);
}
save('roads.json', roads);
console.log('Saved src/roads.json');
