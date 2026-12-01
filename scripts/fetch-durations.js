// One-off script: asks the free OSRM router for real drive times between every
// pair of points and saves them to src/durations.json. The app only reads that
// file, so the demo never needs the network. Re-run after changing data.js:
//   npm run durations
import { writeFileSync } from 'node:fs';
import { OFFICE, SITES, URGENT_SITES } from '../src/data.js';

const points = [OFFICE, ...SITES, ...URGENT_SITES];
const coords = points.map((p) => `${p.lng},${p.lat}`).join(';'); // OSRM wants lng,lat
const url = `https://router.project-osrm.org/table/v1/driving/${coords}?annotations=duration`;

const res = await fetch(url);
const body = await res.json();
if (body.code !== 'Ok') throw new Error(`OSRM failed: ${body.code} ${body.message ?? ''}`);

// body.durations[i][j] = seconds from point i to point j. Store as minutes by name:
// { "Toimisto": { "Asiakas 1 – Kallio": 14.2, ... }, ... }
const table = {};
points.forEach((from, i) => {
  table[from.name] = {};
  points.forEach((to, j) => {
    table[from.name][to.name] = Math.round(body.durations[i][j] / 6) / 10; // seconds -> minutes, 1 decimal
  });
});

writeFileSync(new URL('../src/durations.json', import.meta.url), JSON.stringify(table, null, 2));
console.log(`Saved ${points.length}x${points.length} drive times to src/durations.json`);
