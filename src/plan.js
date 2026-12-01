// Builds a work day: who cleans which sites, in which order.
import { OFFICE, URGENT_SITES } from './data.js';
import { bestRoute, minutes, routeMinutes } from './route.js';

const STOPS_PER_CLEANER = 5;
// Speed guard for bestRoute (7! = 5 040 orders to try). The business rule is DAY_END;
// 8 sites can never fit anyway (8 h of cleaning from 8:00 ends at 16:00 before any driving).
const MAX_STOPS = 7;
const DAY_START = 8 * 60; // 08:00, as minutes after midnight
export const DAY_END = 16 * 60; // finishing later than this is overtime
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

// Copy of a route with new stops and recalculated minutes. Other fields (cleaner, sick) are kept.
function withStops(route, stops) {
  return { ...route, stops, minutes: routeMinutes(OFFICE, stops) };
}

// A plan is { routes, waiting }:
//   routes:  [{ cleaner, stops, minutes, sick? }], one per cleaner
//   waiting: sites nobody has room for; a supervisor must decide (substitute, reschedule)

// Gives each cleaner 5 random sites, in random order (not optimized yet).
export function assignRandom(cleaners, sites) {
  const shuffled = shuffle(sites);
  const routes = cleaners.map((cleaner, i) =>
    withStops({ cleaner }, shuffled.slice(i * STOPS_PER_CLEANER, (i + 1) * STOPS_PER_CLEANER)),
  );
  return { routes, waiting: [] };
}

// Same cleaners, same sites, each route put in its fastest order.
export function optimize(plan) {
  return { ...plan, routes: plan.routes.map((route) => withStops(route, bestRoute(OFFICE, route.stops))) };
}

// Gives one site to the cleaner and position that add the fewest drive minutes (the goal),
// as long as that cleaner still finishes by DAY_END (the rule). Sick cleaners are skipped.
// If nobody can take it in time, the site goes to `waiting` for the supervisor, never lost.
export function insertCheapest(plan, site) {
  let best = null; // { index, stops, extra }
  plan.routes.forEach((route, index) => {
    if (route.sick || route.stops.length >= MAX_STOPS) return;
    for (let pos = 0; pos <= route.stops.length; pos++) {
      const stops = route.stops.toSpliced(pos, 0, site); // copy with site inserted at pos
      if (finishTime(stops) > DAY_END) continue; // would cause overtime
      const extra = routeMinutes(OFFICE, stops) - route.minutes;
      if (!best || extra < best.extra) best = { index, stops, extra };
    }
  });
  if (!best) return { ...plan, waiting: [...plan.waiting, site] };
  return { ...plan, routes: plan.routes.map((route, i) => (i === best.index ? withStops(route, best.stops) : route)) };
}

// Places each site in turn; urgent sites go first so normal jobs are the ones left waiting.
function placeAll(plan, sites) {
  const urgentFirst = sites.toSorted((a, b) => URGENT_SITES.includes(b) - URGENT_SITES.includes(a));
  return urgentFirst.reduce((current, site) => insertCheapest(current, site), plan);
}

// The cleaner is off: their route is emptied and their sites go to the others (or to waiting).
export function markSick(plan, cleaner) {
  const sickRoute = plan.routes.find((route) => route.cleaner === cleaner);
  const routes = plan.routes.map((route) => (route === sickRoute ? { ...withStops(route, []), sick: true } : route));
  return placeAll({ ...plan, routes }, sickRoute.stops);
}

// A substitute starts from the office with an empty day; waiting sites are placed again.
export function addSubstitute(plan, name) {
  const routes = [...plan.routes, withStops({ cleaner: name }, [])];
  return placeAll({ routes, waiting: [] }, plan.waiting);
}

export function totalMinutes(plan) {
  return plan.routes.reduce((sum, route) => sum + route.minutes, 0);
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

// When the cleaner leaves the last site; DAY_START for an empty day.
export function finishTime(stops) {
  return timeline(stops).at(-1)?.leave ?? DAY_START;
}

// 495.4 -> "8:15". Rounds first so 59.6 minutes never shows as ":60".
export function formatTime(totalMinutes) {
  const rounded = Math.round(totalMinutes);
  const mins = String(rounded % 60).padStart(2, '0');
  return `${Math.floor(rounded / 60)}:${mins}`;
}

// Names of cleaners whose stops differ between two plans (new cleaners count as changed).
export function changedCleaners(before, after) {
  const same = (a, b) => a.length === b.length && a.every((stop, i) => stop === b[i]);
  return after.routes
    .filter((route) => {
      const old = before.routes.find((r) => r.cleaner === route.cleaner);
      return !old || !same(old.stops, route.stops);
    })
    .map((route) => route.cleaner);
}
