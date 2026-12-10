import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCameraRelativeMoveAngle,
  computeJoystickVector,
  createInitialCollectibles,
  createInitialVehicles,
  createWorldBuildings,
  createWorldProps,
  dampAngle,
  getDistrictName,
  groundHeightAt,
  isOnRoad,
  resolveCircleRectCollisions,
  resolveCircleVsVehicleOBB,
  resolveVehicleOBBvsBuildings,
  resolveVehicleOBBvsOBB,
  speedToGear,
  stepVehiclePhysics,
  stepWantedSystem,
  VEHICLE_SPECS,
  WEAPON_ORDER,
  WEAPON_SPECS,
} from './worldLogic';
import { applyStoryChoiceOutcome, computeWaypointNav, LIFE_PATHS } from './storyData';

test('computeJoystickVector applies deadzone, clamps radius, and inverts screen Y', () => {
  const inside = computeJoystickVector(3, -3, 44, 0.14);
  assert.equal(inside.x, 0);
  assert.equal(inside.y, 0);
  assert.equal(inside.magnitude, 0);

  const up = computeJoystickVector(0, -80, 44, 0.14);
  assert.equal(Math.round(up.y * 100) / 100, 1);
  assert.equal(up.clampedDy, -44);

  const right = computeJoystickVector(44, 0, 44, 0.14);
  assert.equal(Math.round(right.x * 100) / 100, 1);
  assert.equal(right.y, 0);
});

test('world spawn area on Paloma Boulevard is an open road with clear ground height', () => {
  assert.equal(isOnRoad(0, 0), true);
  assert.equal(groundHeightAt(0, 0), 0);
  assert.equal(groundHeightAt(-10, 18), 0.14); // Sidewalk height off Emerald Bay Causeway
  assert.ok(groundHeightAt(80, 0) > 1.5); // Emerald Bay Causeway bridge rises over bay
  assert.ok(groundHeightAt(90, 80) < -0.5); // Open ocean away from causeway
  assert.ok(groundHeightAt(-68, -280) > 2.5); // Elevated Pinecrest Highlands terrain
});

test('districts map accurately across all Solara Coast biomes and cities', () => {
  assert.equal(getDistrictName(0, 10), 'Paloma Boulevard');
  assert.equal(getDistrictName(40, 20), 'Golden Sands');
  assert.equal(getDistrictName(-100, 10), 'Solara Downtown');
  assert.equal(getDistrictName(175, 0), 'Emerald Bay Island');
  assert.equal(getDistrictName(85, 42), 'Solara Marina');
  assert.equal(getDistrictName(-270, -100), 'Redrock Canyon');
  assert.equal(getDistrictName(-80, -260), 'Pinecrest Highlands');
  assert.equal(getDistrictName(-60, 250), 'Port Aurelia');
  assert.equal(getDistrictName(110, 260), 'Point Aurelia');
});

test('AABB circle collision pushes actors cleanly out of buildings and prop trunks', () => {
  const buildings = createWorldBuildings();
  const props = createWorldProps();
  const deco = buildings.find((b) => b.id === 'artdeco-2')!;
  const centerX = (deco.minX + deco.maxX) / 2;
  const centerZ = (deco.minZ + deco.maxZ) / 2;
  const resolved = resolveCircleRectCollisions(centerX, centerZ, 1.0, buildings, props);
  assert.equal(resolved.hit, true);
  assert.ok(
    resolved.x <= deco.minX - 0.99 ||
      resolved.x >= deco.maxX + 0.99 ||
      resolved.z <= deco.minZ - 0.99 ||
      resolved.z >= deco.maxZ + 0.99,
  );
});

test('vehicle OBB collision stops vehicles from passing through buildings or each other', () => {
  const buildings = createWorldBuildings();
  const props = createWorldProps();
  const deco = buildings.find((b) => b.id === 'artdeco-2')!;
  const obbRes = resolveVehicleOBBvsBuildings(
    (deco.minX + deco.maxX) * 0.5,
    (deco.minZ + deco.maxZ) * 0.5,
    0.4,
    1.0,
    2.25,
    buildings,
    props,
  );
  assert.equal(obbRes.hit, true);

  // Two vehicles overlapping head-on at bumper should separate cleanly and exchange momentum
  const vehicles = createInitialVehicles();
  const v1 = { ...vehicles[0], x: 0, z: 0, heading: 0, speed: 22, lateralVel: 0, angularVel: 0 };
  const v2 = { ...vehicles[2], x: 0.2, z: 3.8, heading: Math.PI, speed: 12, lateralVel: 0, angularVel: 0 };
  const initialDist = Math.hypot(v2.x - v1.x, v2.z - v1.z);
  const col = resolveVehicleOBBvsOBB(v1, v2);
  assert.equal(col.hit, true);
  assert.ok(col.impactSpeed > 10, `Expected impactSpeed > 10, got ${col.impactSpeed}`);
  const resolvedDist = Math.hypot(v2.x - v1.x, v2.z - v1.z);
  assert.ok(resolvedDist > initialDist, 'Overlapping vehicles must separate rather than pass through');

  // Pedestrian / player circle must be pushed outside vehicle OBB
  const pedCol = resolveCircleVsVehicleOBB(0.1, 0.2, 0.55, v1);
  assert.equal(pedCol.hit, true);
});

test('vehicle physics accelerates, steers, drifts, and converts to MPH', () => {
  const buildings = createWorldBuildings();
  const vehicles = createInitialVehicles();
  const banshee = { ...vehicles[0], spec: VEHICLE_SPECS.banshee };

  let mph = 0;
  for (let i = 0; i < 60; i++) {
    const res = stepVehiclePhysics(banshee, { throttle: 1, steer: 0, handbrake: false }, 1 / 60, buildings);
    mph = res.speedMph;
  }
  assert.ok(mph > 40, `Expected speed > 40 MPH after 1s acceleration, got ${mph}`);
  assert.ok(banshee.z > 16, 'Expected car to travel forward along +Z');

  // Steer + handbrake initiates drift
  stepVehiclePhysics(banshee, { throttle: 1, steer: 1, handbrake: true }, 1 / 60, buildings);
  assert.equal(banshee.drifting, true);
  assert.equal(speedToGear(mph, false), '3');
  assert.equal(speedToGear(10, true), 'R');
});

test('wanted system escalates stars and cools down when police are out of sight', () => {
  const escalated = stepWantedSystem(50, 2, true, 0.5);
  assert.equal(escalated.wantedLevel, 3);
  assert.equal(escalated.wantedHeat, 50);

  const cooled = stepWantedSystem(10, 1, false, 3.0);
  assert.equal(cooled.wantedHeat, 0);
  assert.equal(cooled.wantedLevel, 0);
});

test('initial collectibles and vehicles are populated across Solara Coast', () => {
  const collectibles = createInitialCollectibles();
  const vehicles = createInitialVehicles();
  assert.ok(collectibles.length >= 12);
  assert.ok(vehicles.length >= 12);
});

test('story navigation computes distance and bearing accurately and choices update state', () => {
  const nav = computeWaypointNav(0, 0, 0, 0, 100);
  assert.equal(nav.distanceMeters, 100);
  assert.equal(nav.bearingDeg, 0);

  const navRight = computeWaypointNav(0, 0, 0, 100, 0);
  assert.equal(navRight.distanceMeters, 100);
  assert.equal(navRight.bearingDeg, 90);

  const choice = LIFE_PATHS.racer.chapters[0].choices[0];
  const updated = applyStoryChoiceOutcome({ cash: 3500, reputation: 10, wantedHeat: 5 }, choice);
  assert.equal(updated.cash, 8000);
  assert.equal(updated.reputation, 40);
  assert.equal(updated.wantedHeat, 29);
});

test('camera-relative movement remains invariant, pier ramps slope smoothly, and 5 weapons are configured', () => {
  const camYaw = 0;
  assert.equal(Math.round(computeCameraRelativeMoveAngle(camYaw, 1, 0) * 100) / 100, 0);
  assert.equal(Math.round(computeCameraRelativeMoveAngle(camYaw, 0, 1) * 100) / 100, -1.57);
  assert.equal(Math.round(computeCameraRelativeMoveAngle(camYaw, 0, -1) * 100) / 100, 1.57);

  const damped = dampAngle(Math.PI - 0.1, -Math.PI + 0.1, 10, 0.05);
  assert.ok(Math.abs(damped) > 2.8, 'Angle damping should wrap across +-PI smoothly');

  const rampMid = groundHeightAt(52, 42);
  assert.ok(rampMid > 0.25 && rampMid < 0.7);
  assert.equal(groundHeightAt(65, 42), 0.75);

  assert.equal(WEAPON_ORDER.length, 5);
  assert.equal(WEAPON_SPECS.shotgun.pellets, 6);
  assert.equal(WEAPON_SPECS.rifle.range, 112);
  assert.equal(WEAPON_SPECS.pistol.isMelee, false);
});
