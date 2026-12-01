// Drive times and the route optimizer. Points are { name, lat, lng } from data.js.
import DURATIONS from './durations.json' with { type: 'json' };

// Real drive time from a to b, precomputed by scripts/fetch-durations.js.
// shortcut: OSRM uses speed limits, not live traffic; rush hour is not modeled.
export function minutes(a, b) {
  const time = DURATIONS[a.name]?.[b.name];
  if (time === undefined) throw new Error(`No drive time for ${a.name} -> ${b.name}. Run: npm run durations`);
  return time;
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
