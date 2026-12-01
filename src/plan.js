// Builds a work day: who cleans which sites, in which order.
import { OFFICE } from './data.js';
import { bestRoute, minutes, routeMinutes } from './route.js';

const STOPS_PER_CLEANER = 5;
const DAY_START = 8 * 60; // 08:00, as minutes after midnight
// shortcut: every site takes the same time; add a per-site duration to data.js if sites differ.
const CLEAN_MINUTES = 60;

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

// When the cleaner arrives at and leaves each stop, as minutes after midnight.
// Returns [{ stop, arrive, leave }]: drive, clean, drive, clean...
export function timeline(stops) {
  let clock = DAY_START;
  let here = OFFICE;
  return stops.map((stop) => {
    const arrive = clock + minutes(here, stop);
    clock = arrive + CLEAN_MINUTES;
    here = stop;
    return { stop, arrive, leave: clock };
  });
}

// 495.4 -> "8:15". Rounds first so 59.6 minutes never shows as ":60".
export function formatTime(totalMinutes) {
  const rounded = Math.round(totalMinutes);
  const mins = String(rounded % 60).padStart(2, '0');
  return `${Math.floor(rounded / 60)}:${mins}`;
}
