import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyRadialDeadzone,
  createDisconnectedGamepadSnapshot,
  createEmptyButtonsState,
  diffGamepadButtons,
  mapGamepadGameplayIntent,
  mapGamepadToMenuAction,
  mergeGamepadSnapshots,
  readStandardGamepadState,
  shortenGamepadName,
} from './gamepad';

test('applyRadialDeadzone eliminates stick drift inside deadzone and rescales outer range cleanly', () => {
  const drift = applyRadialDeadzone(0.06, -0.08, 0.14);
  assert.equal(drift.x, 0);
  assert.equal(drift.y, 0);
  assert.equal(drift.magnitude, 0);

  const mid = applyRadialDeadzone(0.57, 0, 0.14);
  assert.ok(Math.abs(mid.x - 0.5) < 0.01, `Expected rescaled ~0.5, got ${mid.x}`);
  assert.equal(mid.y, 0);

  const corner = applyRadialDeadzone(1, 1, 0.14);
  assert.ok(corner.magnitude <= 1.0001);
  assert.ok(Math.hypot(corner.x, corner.y) <= 1.0001);
});

test('readStandardGamepadState normalizes axes, inverts stick Y so up is +1, and reads analog triggers', () => {
  const disconnected = readStandardGamepadState(null);
  assert.equal(disconnected.connected, false);

  const snap = readStandardGamepadState({
    id: 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)',
    connected: true,
    axes: [0.5, -0.9, -0.4, -0.6],
    buttons: [
      { pressed: true, value: 1 }, // A
      { pressed: false, value: 0 },
      { pressed: false, value: 0 },
      { pressed: true, value: 1 }, // Y
      { pressed: false, value: 0 },
      { pressed: true, value: 1 }, // RB
      { pressed: false, value: 0.2 }, // LT
      { pressed: true, value: 0.85 }, // RT
    ],
  });

  assert.equal(snap.connected, true);
  assert.ok(snap.leftX > 0.35);
  assert.ok(snap.leftY > 0.8, 'Pushing left stick up (-Y raw) should produce positive moveForward');
  assert.ok(snap.rightX < -0.2);
  assert.ok(snap.rightY > 0.4, 'Pushing right stick up (-Y raw) should produce positive look pitch');
  assert.equal(snap.buttons.a, true);
  assert.equal(snap.buttons.y, true);
  assert.equal(snap.buttons.rb, true);
  assert.equal(snap.buttons.lt, false);
  assert.equal(snap.buttons.rt, true);
  assert.equal(snap.ltValue, 0.2);
  assert.equal(snap.rtValue, 0.85);
});

test('diffGamepadButtons emits single-frame justPressed and justReleased edges without repeating', () => {
  const prev = createEmptyButtonsState();
  const held = { ...createEmptyButtonsState(), a: true, start: true };
  const edge1 = diffGamepadButtons(prev, held);
  assert.equal(edge1.justPressed.a, true);
  assert.equal(edge1.justPressed.start, true);
  assert.equal(edge1.justReleased.a, undefined);

  // Holding on second frame produces no new justPressed edge
  const edge2 = diffGamepadButtons(held, held);
  assert.equal(edge2.justPressed.a, undefined);
  assert.equal(edge2.justPressed.start, undefined);

  const released = createEmptyButtonsState();
  const edge3 = diffGamepadButtons(held, released);
  assert.equal(edge3.justReleased.a, true);
  assert.equal(edge3.justReleased.start, true);
});

test('mapGamepadGameplayIntent maps on-foot combat and driving physics triggers accurately', () => {
  const gp = readStandardGamepadState({
    id: 'DualSense Wireless Controller',
    connected: true,
    axes: [0.65, -0.8, 0.5, 0],
    buttons: [
      { pressed: true, value: 1 }, // A
      { pressed: false, value: 0 },
      { pressed: true, value: 1 }, // X
      { pressed: true, value: 1 }, // Y
      { pressed: true, value: 1 }, // LB
      { pressed: false, value: 0 },
      { pressed: false, value: 0 },
      { pressed: true, value: 0.9 }, // RT
    ],
  });

  const onFoot = mapGamepadGameplayIntent(
    gp,
    { a: true, x: true, y: true, lb: true },
    'onfoot',
  );
  assert.equal(onFoot.fireHeld, true);
  assert.equal(onFoot.jumpPressed, true);
  assert.equal(onFoot.interactPressed, true);
  assert.equal(onFoot.enterVehiclePressed, true);
  assert.equal(onFoot.prevWeaponPressed, true);
  assert.equal(onFoot.sprint, true);

  const driving = mapGamepadGameplayIntent(
    gp,
    { x: true, y: true, lb: true },
    'driving',
  );
  assert.ok(driving.throttle > 0.85);
  assert.ok(driving.steer < -0.5, 'Right stick X should steer right (negative yaw steer)');
  assert.equal(driving.handbrake, true);
  assert.equal(driving.hornPressed, true);
  // LB shoots while driving (RT is the throttle); the lights moved to the left stick click
  assert.equal(driving.vehicleFireHeld, true);
  assert.equal(driving.headlightsPressed, false);
  assert.equal(mapGamepadGameplayIntent(gp, { l3: true }, 'driving').headlightsPressed, true);
  assert.equal(onFoot.vehicleFireHeld, false);
  assert.equal(driving.jumpPressed, false);
});

test('mergeGamepadSnapshots merges physical and virtual desktop controller cleanly and maps menu actions', () => {
  const physical = createDisconnectedGamepadSnapshot();
  const virtual = {
    ...createDisconnectedGamepadSnapshot(),
    connected: true,
    id: 'Virtual Desktop Gamepad',
    leftY: 0.9,
    rtValue: 1,
    buttons: { ...createEmptyButtonsState(), rb: true, start: true },
  };
  const merged = mergeGamepadSnapshots(physical, virtual);
  assert.equal(merged.connected, true);
  assert.equal(merged.leftY, 0.9);
  assert.equal(merged.rtValue, 1);
  assert.equal(merged.buttons.rb, true);

  assert.equal(mapGamepadToMenuAction({ rb: true }), 'nextTab');
  assert.equal(mapGamepadToMenuAction({ lb: true }), 'prevTab');
  assert.equal(mapGamepadToMenuAction({ a: true }), 'confirm');
  assert.equal(mapGamepadToMenuAction({ b: true }), 'back');
  assert.equal(shortenGamepadName('Xbox Wireless Controller (STANDARD GAMEPAD)'), 'Xbox Controller');
});
