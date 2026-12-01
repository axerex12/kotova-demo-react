import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  assignRandom,
  optimize,
  totalMinutes,
  timeline,
  formatTime,
  insertCheapest,
  markSick,
  addSubstitute,
  changedCleaners,
  finishTime,
  DAY_END,
} from './plan.js';
import { OFFICE, CLEANERS, SITES, URGENT_SITES } from './data.js';
import { minutes, routeMinutes } from './route.js';

const names = (route) => route.stops.map((s) => s.name).sort();
const countStops = (plan) => plan.routes.reduce((sum, route) => sum + route.stops.length, 0);
const routeOf = (plan, cleaner) => plan.routes.find((route) => route.cleaner === cleaner);

test('every cleaner gets 5 sites and every site is used exactly once', () => {
  const plan = assignRandom(CLEANERS, SITES);
  assert.equal(plan.routes.length, CLEANERS.length);
  assert.deepEqual(plan.waiting, []);
  for (const route of plan.routes) assert.equal(route.stops.length, 5);

  const used = plan.routes.flatMap((route) => route.stops.map((s) => s.name));
  assert.equal(new Set(used).size, SITES.length);
});

test('optimize keeps the same sites for each cleaner, only reorders them', () => {
  const plan = assignRandom(CLEANERS, SITES);
  const optimized = optimize(plan);
  plan.routes.forEach((route, i) => {
    assert.equal(optimized.routes[i].cleaner, route.cleaner);
    assert.deepEqual(names(optimized.routes[i]), names(route));
  });
});

test('optimize never makes any route slower', () => {
  const plan = assignRandom(CLEANERS, SITES);
  const optimized = optimize(plan);
  plan.routes.forEach((route, i) => assert.ok(optimized.routes[i].minutes <= route.minutes));
  assert.ok(totalMinutes(optimized) <= totalMinutes(plan));
});

test('timeline: drive from the office, clean 60 min, drive to the next stop', () => {
  const [a, b] = SITES;
  const [first, second] = timeline([a, b]);
  assert.equal(first.arrive, 8 * 60 + minutes(OFFICE, a));
  assert.equal(first.leave, first.arrive + 60);
  assert.equal(second.arrive, first.leave + minutes(a, b));
});

test('formatTime shows hours and two-digit minutes', () => {
  assert.equal(formatTime(8 * 60), '8:00');
  assert.equal(formatTime(13 * 60 + 5), '13:05');
  assert.equal(formatTime(8 * 60 + 59.6), '9:00'); // not "8:60"
});

const pick = (pattern) => SITES.filter((s) => pattern.test(s.name));
const allOnTime = (plan) => plan.routes.every((route) => finishTime(route.stops) <= DAY_END);
const placedPlusWaiting = (plan) => countStops(plan) + plan.waiting.length;

test('urgent job goes to exactly one cleaner, at the cheapest on-time spot', () => {
  const plan = optimize(assignRandom(CLEANERS, SITES));
  const site = URGENT_SITES[0];
  const after = insertCheapest(plan, site);

  assert.equal(countStops(after), countStops(plan) + 1);
  assert.equal(after.routes.filter((route) => route.stops.includes(site)).length, 1);
  assert.ok(allOnTime(after));
  // Cheapest: never worse than adding it to the end of any route that would still finish on time.
  const extra = totalMinutes(after) - totalMinutes(plan);
  for (const route of plan.routes) {
    const appended = [...route.stops, site];
    if (finishTime(appended) > DAY_END) continue;
    assert.ok(extra <= routeMinutes(OFFICE, appended) - route.minutes + 1e-9);
  }
});

test('a cleaner who would finish late is skipped, even if they are closest', () => {
  // Aino already has six far-apart sites (done 15:39); any seventh ends after 16:00.
  const plan = {
    routes: [
      { cleaner: 'Aino', stops: pick(/Vuosaari|Lauttasaari|Malmi|Eira|Itäkeskus|Kannelmäki/), minutes: 0 },
      { cleaner: 'Mikko', stops: [], minutes: 0 },
    ],
    waiting: [],
  };
  const site = pick(/Jätkäsaari/)[0];
  const after = insertCheapest(plan, site);
  assert.deepEqual(routeOf(after, 'Mikko').stops, [site]);
});

test('if everyone would finish late, the site waits for the supervisor', () => {
  const plan = {
    routes: [{ cleaner: 'Aino', stops: pick(/Vuosaari|Lauttasaari|Malmi|Eira|Itäkeskus|Kannelmäki/), minutes: 0 }],
    waiting: [],
  };
  const site = pick(/Jätkäsaari/)[0];
  assert.deepEqual(insertCheapest(plan, site).waiting, [site]);
});

test('sick cleaner: their sites go to the others on time, none are lost', () => {
  const after = markSick(optimize(assignRandom(CLEANERS, SITES)), 'Aino');
  const aino = routeOf(after, 'Aino');

  assert.equal(aino.sick, true);
  assert.equal(aino.stops.length, 0);
  assert.equal(placedPlusWaiting(after), SITES.length);
  assert.ok(allOnTime(after));
  assert.equal(routeOf(optimize(after), 'Aino').sick, true); // flag survives optimize
});

test('nobody has room: leftover sites wait instead of being lost', () => {
  let plan = markSick(optimize(assignRandom(CLEANERS, SITES)), 'Aino');
  plan = markSick(plan, 'Mikko'); // 20 sites, 2 cleaners: at most 14 fit

  assert.equal(placedPlusWaiting(plan), SITES.length);
  assert.ok(plan.waiting.length >= 6);
  assert.ok(allOnTime(plan));
});

test('urgent sites are placed before normal ones when room runs out', () => {
  // Mikko (done 13:34) has time for Ruskeasuo (-> 14:39) but not also Vuosaari (-> 16:04).
  const plan = optimize({
    routes: [
      { cleaner: 'Aino', stops: [pick(/Vuosaari/)[0], URGENT_SITES[4]], minutes: 0 },
      { cleaner: 'Mikko', stops: pick(/Pitäjänmäki|Munkkiniemi|Töölö|Kannelmäki|Kamppi/), minutes: 0 },
    ],
    waiting: [],
  });
  const after = markSick(plan, 'Aino');
  assert.ok(routeOf(after, 'Mikko').stops.includes(URGENT_SITES[4]));
  assert.deepEqual(after.waiting, pick(/Vuosaari/));
});

test('substitute takes waiting sites, on time', () => {
  let plan = markSick(optimize(assignRandom(CLEANERS, SITES)), 'Aino');
  plan = markSick(plan, 'Mikko');
  const after = addSubstitute(plan, 'Sijainen 1');

  assert.ok(routeOf(after, 'Sijainen 1').stops.length > 0);
  assert.ok(after.waiting.length < plan.waiting.length);
  assert.equal(placedPlusWaiting(after), SITES.length);
  assert.ok(allOnTime(after));
});

test('changedCleaners lists only routes whose stops changed', () => {
  const plan = optimize(assignRandom(CLEANERS, SITES));
  assert.deepEqual(changedCleaners(plan, plan), []);

  const after = insertCheapest(plan, URGENT_SITES[0]);
  const who = after.routes.find((route) => route.stops.includes(URGENT_SITES[0])).cleaner;
  assert.deepEqual(changedCleaners(plan, after), [who]);

  assert.deepEqual(changedCleaners(plan, addSubstitute(plan, 'Sijainen 1')), ['Sijainen 1']);
});

test('finishTime is when the last site is done; an empty day finishes at 8:00', () => {
  const stops = SITES.slice(0, 3);
  assert.equal(finishTime(stops), timeline(stops).at(-1).leave);
  assert.equal(finishTime([]), 8 * 60);
});

test('seven sites in a day can run past the end of the working day', () => {
  // 7 h of cleaning from 8:00 leaves under 60 min for driving before 16:00.
  const far = SITES.filter((s) => /Vuosaari|Lauttasaari|Malmi|Eira|Itäkeskus|Kannelmäki|Jätkäsaari/.test(s.name));
  assert.equal(far.length, 7);
  assert.ok(finishTime(far) > DAY_END);
});
