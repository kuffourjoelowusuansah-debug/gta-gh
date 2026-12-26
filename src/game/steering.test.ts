import assert from 'node:assert/strict';
import test from 'node:test';
import type { VehicleState } from './types.ts';
import { stepVehiclePhysics, VEHICLE_SPECS } from './worldLogic.ts';

const turned = (assist: boolean, sensitivity?: number) => {
  const v = { spec: VEHICLE_SPECS.sedan, x: 0, y: 0, z: 0, heading: 0, speed: 16, lateralVel: 0, angularVel: 0, steerAngle: 0, rollAngle: 0, pitchAngle: 0, vy: 0 } as unknown as VehicleState;
  for (let i = 0; i < 30; i++) stepVehiclePhysics(v, { throttle: 0.5, steer: 1, handbrake: false, assist, sensitivity }, 1 / 60, []);
  return v.heading;
};

test('steering sensitivity changes how hard the player turns, and only the player', () => {
  assert.equal(turned(true, 1), turned(true));
  assert.ok(turned(true, 0.5) < turned(true, 1) * 0.75);
  assert.ok(turned(true, 2) > turned(true, 1) * 1.4);
  assert.equal(turned(false, 2), turned(false));
});
