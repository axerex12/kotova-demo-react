// Drive times, road shapes and the route optimizer. Points are { name, lat, lng } from data.js.
// Both JSON files are precomputed by scripts/fetch-roads.js.
import DURATIONS from './durations.json' with { type: 'json' };
import ROADS from './roads.json' with { type: 'json' };

// table[a][b], or a clear error if the files are out of date with data.js.
function lookup(table, a, b) {
  const value = table[a.name]?.[b.name];
  if (value === undefined) throw new Error(`No road data for ${a.name} -> ${b.name}. Run: npm run roads`);
  return value;
}

// Real drive time from a to b in minutes.
// shortcut: OSRM uses speed limits, not live traffic; rush hour is not modeled.
export function minutes(a, b) {
  return lookup(DURATIONS, a, b);
}

// Google's encoded polyline format (5 decimals), the format OSRM returns: "_p~iF~ps|U" -> [[38.5, -120.2]].
// Each number is stored as the change from the previous one, split into 5-bit chunks shifted to readable ASCII.
export function decodePolyline(text) {
  const points = [];
  let i = 0;
  let lat = 0;
  let lng = 0;
  const nextNumber = () => {
    let result = 0;
    let shift = 0;
    let chunk;
    do {
      chunk = text.charCodeAt(i++) - 63;
      result |= (chunk & 0x1f) << shift; // low 5 bits are data
      shift += 5;
    } while (chunk >= 0x20); // bit 6 set = more chunks follow
    return result & 1 ? ~(result >> 1) : result >> 1; // lowest bit = sign
  };
  while (i < text.length) {
    lat += nextNumber();
    lng += nextNumber();
    points.push([lat / 1e5, lng / 1e5]);
  }
  return points;
}

// The road path from start through every stop, as [[lat, lng], ...] for drawing.
export function roadPath(start, stops) {
  const points = [start, ...stops];
  return stops.flatMap((to, i) => decodePolyline(lookup(ROADS, points[i], to)));
}

// Total drive time from start through every stop, in the given order.
export function routeMinutes(start, stops) {
  let total = 0;
  let here = start;
  for (const stop of stops) {
    total += minutes(here, stop);
    here = stop;
  }
  return total;
}

// Every possible ordering of the items: [a,b] -> [[a,b],[b,a]].
function permutations(items) {
  if (items.length <= 1) return [items];
  return items.flatMap((item, i) => {
    const rest = [...items.slice(0, i), ...items.slice(i + 1)];
    return permutations(rest).map((order) => [item, ...order]);
  });
}

// Tries every order and keeps the fastest, so the result is truly optimal.
// shortcut: n! orders, fine up to ~8 stops (40 320 orders); use a heuristic for more.
export function bestRoute(start, stops) {
  let best = stops;
  let bestTime = Infinity;
  for (const order of permutations(stops)) {
    const time = routeMinutes(start, order);
    if (time < bestTime) {
      best = order;
      bestTime = time;
    }
  }
  return best;
}
