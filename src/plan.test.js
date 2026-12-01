import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assignRandom, optimize, totalMinutes } from './plan.js';
import { CLEANERS, SITES } from './data.js';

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
