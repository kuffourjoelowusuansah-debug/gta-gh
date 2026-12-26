import assert from 'node:assert/strict';
import test from 'node:test';
import { carThreat, clearToCross, fleeHeading, pavementWalk } from './pedBrain';

const car = (o = {}) => ({ x: 0, z: 0, heading: 0, speed: 15, halfWidth: 0.95, halfLength: 2.2, ...o });

test('people only jump out of the way of a car that would really hit them, and jump to the near side', () => {
  assert.equal(carThreat(4, 12, car()), null); // on the pavement
  assert.equal(carThreat(0, -8, car()), null); // already past
  assert.equal(carThreat(0, 12, car({ speed: 1 })), null); // crawling
  const right = carThreat(0.6, 12, car())!;
  assert.ok(right.dx > 0.9 && right.t < 1);
  assert.ok(carThreat(-0.6, 12, car())!.dx < -0.9);
  // the same, driving east
  const east = carThreat(12, 0.6, car({ heading: Math.PI / 2 }))!;
  assert.ok(east.dz > 0.9);
});

test('nobody steps out in front of traffic', () => {
  assert.equal(clearToCross(0, 30, [car()], 4), false);
  assert.equal(clearToCross(0, 90, [car()], 4), true);
  assert.equal(clearToCross(0, -20, [car()], 4), true);
});

test('people run from the danger itself, around walls', () => {
  assert.ok(Math.abs(fleeHeading(0, 10, 0, 0, 0, () => 1)) < 0.1);
  const h = fleeHeading(0, 10, 0, 0, 0, (y) => (Math.abs(y) < 0.7 ? 0 : 1));
  assert.ok(Math.abs(h) >= 0.9 && Math.abs(h) < 1.7);
});

test('a street walk stays on the pavement and only crosses at its ends', () => {
  const seg = { x1: 0, z1: 0, x2: 100, z2: 0, width: 10 } as Parameters<typeof pavementWalk>[0];
  const { route, start } = pavementWalk(seg, 50, 3, 0.4);
  assert.ok(Math.abs(start[1]) > 5.5 && start[1] > 0);
  for (const [, z] of route) assert.ok(Math.abs(z) > 5.5 && Math.abs(z) < 7.5);
  assert.ok(route[0][1] > 0 && route[1][1] < 0 && route[2][1] < 0 && route[3][1] > 0);
  assert.equal(route[0][0], route[1][0]);
});
