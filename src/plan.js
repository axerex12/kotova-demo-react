// Builds a work day: who cleans which sites, in which order.
import { OFFICE } from './data.js';
import { bestRoute, routeMinutes } from './route.js';

const STOPS_PER_CLEANER = 5;

// Fisher–Yates: every order is equally likely (sort(() => Math.random() - 0.5) is not).
function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// One cleaner's day as plain data the UI can draw.
function makeRoute(cleaner, stops) {
  return { cleaner, stops, minutes: routeMinutes(OFFICE, stops) };
}

// Gives each cleaner 5 random sites, in random order (not optimized yet).
// Returns [{ cleaner, stops, minutes }], one entry per cleaner.
export function assignRandom(cleaners, sites) {
  const shuffled = shuffle(sites);
  return cleaners.map((cleaner, i) =>
    makeRoute(cleaner, shuffled.slice(i * STOPS_PER_CLEANER, (i + 1) * STOPS_PER_CLEANER)),
  );
}

// Same cleaners, same sites, each route put in its fastest order.
export function optimize(plan) {
  return plan.map((route) => makeRoute(route.cleaner, bestRoute(OFFICE, route.stops)));
}

export function totalMinutes(plan) {
  return plan.reduce((sum, route) => sum + route.minutes, 0);
}
