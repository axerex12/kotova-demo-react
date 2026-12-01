import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assignRandom, optimize, totalMinutes, timeline, formatTime } from './plan.js';
import { OFFICE, CLEANERS, SITES } from './data.js';
import { minutes } from './route.js';

const names = (route) => route.stops.map((s) => s.name).sort();

test('every cleaner gets 5 sites and every site is used exactly once', () => {
  const plan = assignRandom(CLEANERS, SITES);
  assert.equal(plan.length, CLEANERS.length);
  for (const route of plan) assert.equal(route.stops.length, 5);

  const used = plan.flatMap((route) => route.stops.map((s) => s.name));
  assert.equal(new Set(used).size, SITES.length);
});

test('optimize keeps the same sites for each cleaner, only reorders them', () => {
  const plan = assignRandom(CLEANERS, SITES);
  const optimized = optimize(plan);
  plan.forEach((route, i) => {
    assert.equal(optimized[i].cleaner, route.cleaner);
    assert.deepEqual(names(optimized[i]), names(route));
  });
});

test('optimize never makes any route slower', () => {
  const plan = assignRandom(CLEANERS, SITES);
  const optimized = optimize(plan);
  plan.forEach((route, i) => assert.ok(optimized[i].minutes <= route.minutes));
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
