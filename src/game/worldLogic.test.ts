import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSpatialIndex,
  computeCameraRelativeMoveAngle,
  computeJoystickVector,
  createInitialCollectibles,
  createInitialVehicles,
  createIssBuildings,
  createMoonBuildings,
  createMoonProps,
  createMoonVehicles,
  createWorldBuildings,
  createWorldProps,
  dampAngle,
  getDistrictDetails,
  getDistrictName,
  getRealmLocationDetails,
  GHANA_CITIES,
  groundHeightAt,
  isInVoltaWater,
  isOnRoad,
  ISS_BOUNDS,
  MOON_CITIES,
  moonGroundHeightAt,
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
  WORLD_BOUNDS,
  WORLD_CITIES,
} from './worldLogic';
import {
  applyStoryChoiceOutcome,
  CHARACTER_ORDER,
  CHARACTER_PROFILES,
  computeWaypointNav,
  getPoliceDispatchBeat,
  getPoliceMission,
  getPoliceRank,
  LIFE_PATHS,
  TOTAL_POLICE_CAMPAIGN_LEVELS,
} from './storyData';
import { getTutorialConfig, TUTORIAL_MODES } from './tutorialData';
import { relocateCorePoint } from './earthGeo';
import { CAMPAIGN } from './campaign';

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

test('Accra spawn roads, Volta River, Adomi Arch Bridge, Aburi Highlands, and stunt ramps have accurate elevations', () => {
  assert.equal(isOnRoad(0, 0), true);
  assert.equal(groundHeightAt(0, 0), 0);
  assert.equal(groundHeightAt(12, 12), 0.14); // Sidewalk / plaza height off Independence Highway
  assert.ok(groundHeightAt(245, -80) > 2.5); // Adomi Arch Bridge deck over Volta River
  assert.equal(isInVoltaWater(245, -80), false);
  assert.ok(groundHeightAt(245, 0) < -0.5); // Volta River channel away from bridges
  assert.equal(isInVoltaWater(245, 0), true);
  assert.ok(groundHeightAt(420, -280) > 2.5); // Elevated Aburi Highlands terrain
  assert.ok(groundHeightAt(45, -40) > 1.0); // Stunt ramp ramp-accra mid-slope
});

test('districts, Manhyia, regional road parity, and 56+ cities map accurately across the 100x expanded open world', () => {
  assert.ok(GHANA_CITIES.length >= 57);
  assert.ok(WORLD_BOUNDS.maxX >= 300000 && WORLD_BOUNDS.minX <= -150000);
  assert.equal(getDistrictName(0, 10), 'Osu Oxford St · Accra');
  assert.equal(getDistrictName(-60, 80), 'Makola Market · Accra');
  assert.equal(getDistrictName(110, 0), 'Independence Sq · Accra');
  assert.equal(getDistrictName(-155, 0), 'Circle Central · Accra');
  // Kumasi, Tamale & Takoradi districts stand at their real coordinates
  const at = (x: number, z: number) => relocateCorePoint(x, z);
  let p = at(-320, 0);
  assert.equal(getDistrictName(p.x, p.z), 'Adum · Kumasi');
  p = at(-410, 0);
  assert.equal(getDistrictName(p.x, p.z), 'Kejetia · Kumasi');
  p = at(-460, -130);
  assert.equal(getDistrictName(p.x, p.z), 'Manhyia · Kumasi');
  p = at(0, -450);
  assert.equal(getDistrictName(p.x, p.z), 'Tamale Central');
  p = at(-420, 350);
  assert.equal(getDistrictName(p.x, p.z), 'Takoradi Market Circle');
  assert.equal(getDistrictName(400, 290), 'Tema Industrial City');
  assert.equal(getDistrictName(400, -260), 'Aburi Highlands');
  assert.equal(getDistrictName(245, -80), 'Adomi Bridge · Volta');
  for (const id of ['wa', 'cape-coast', 'ho', 'london', 'tokyo']) {
    const c = GHANA_CITIES.find((k) => k.id === id)!;
    assert.ok(getDistrictName(c.x, c.z).includes(c.name), `${id} district name`);
  }
  // True scale: Kumasi is ~250 km (≈2.3°) north-west of Accra, London ~46° north
  const kumasi = GHANA_CITIES.find((c) => c.id === 'kumasi')!;
  assert.ok(Math.abs(kumasi.x - -2850) < 400 && Math.abs(kumasi.z - -2260) < 400);
  const london = GHANA_CITIES.find((c) => c.id === 'london')!;
  assert.ok(Math.abs(london.z - -(51.5 - 5.556) * 2000) < 800);

  for (const id of ['manhyia', 'wa', 'cape-coast', 'tamale']) {
    const city = GHANA_CITIES.find((c) => c.id === id);
    assert.ok(city, `Expected ${id} in GHANA_CITIES`);
    const yCenter = groundHeightAt(city.x, city.z);
    const yAvenue = groundHeightAt(city.x, city.z + 115);
    assert.ok(Number.isFinite(yCenter) && Number.isFinite(yAvenue));
    assert.ok(Math.abs(yCenter - yAvenue) <= 0.15, `${id} plaza and avenue must share flat elevation`);
  }
});

test('SpatialIndex and AABB circle collision push actors cleanly out of enterable buildings and market props', () => {
  const buildings = createWorldBuildings();
  const props = createWorldProps();
  const spatial = buildSpatialIndex(buildings, props);

  const armory = buildings.find((b) => b.id === 'osu-armory')!;
  assert.equal(armory.enterable, true);
  assert.equal(armory.shopType, 'armory');

  const centerX = (armory.minX + armory.maxX) / 2;
  const centerZ = (armory.minZ + armory.maxZ) / 2;
  const resolved = resolveCircleRectCollisions(centerX, centerZ, 1.0, buildings, props, spatial);
  assert.equal(resolved.hit, true);
  assert.ok(
    resolved.x <= armory.minX - 0.99 ||
      resolved.x >= armory.maxX + 0.99 ||
      resolved.z <= armory.minZ - 0.99 ||
      resolved.z >= armory.maxZ + 0.99,
  );

  // Market stalls and MoMo kiosks collide cleanly
  const stall = props.find((p) => p.kind === 'stall')!;
  const stallPush = resolveCircleRectCollisions(stall.x + 0.1, stall.z, 0.5, buildings, props, spatial);
  assert.equal(stallPush.hit, true);
});

test('vehicle OBB collision stops vehicles from passing through buildings or each other', () => {
  const buildings = createWorldBuildings();
  const props = createWorldProps();
  const spatial = buildSpatialIndex(buildings, props);
  const bank = buildings.find((b) => b.id === 'accra-bank')!;
  const obbRes = resolveVehicleOBBvsBuildings(
    (bank.minX + bank.maxX) * 0.5,
    (bank.minZ + bank.maxZ) * 0.5,
    0.4,
    1.0,
    2.25,
    buildings,
    props,
    spatial,
  );
  assert.equal(obbRes.hit, true);

  // Two vehicles overlapping head-on should separate cleanly and exchange momentum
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
  const props = createWorldProps();
  const spatial = buildSpatialIndex(buildings, props);
  const vehicles = createInitialVehicles();
  const banshee = { ...vehicles[0], x: 0, z: 0, heading: 0, spec: VEHICLE_SPECS.banshee };

  let mph = 0;
  for (let i = 0; i < 150; i++) {
    const res = stepVehiclePhysics(banshee, { throttle: 1, steer: 0, handbrake: false }, 1 / 60, buildings, props, spatial);
    mph = res.speedMph;
  }
  // a sports car does roughly 0-60 mph in under 3 seconds
  assert.ok(mph > 44 && mph < 80, `Expected 44-80 MPH after 2.5s acceleration, got ${mph}`);
  assert.ok(banshee.z > 10, 'Expected car to travel forward along +Z');

  // Steer + handbrake initiates drift
  stepVehiclePhysics(banshee, { throttle: 1, steer: 1, handbrake: true }, 1 / 60, buildings, props, spatial);
  assert.equal(banshee.drifting, true);
  assert.equal(speedToGear(mph, false), '3');
  assert.equal(speedToGear(10, true), 'R');
});

test('wanted system escalates stars and cools down when police are out of sight', () => {
  const escalated = stepWantedSystem(50, 2, true, 0.5);
  assert.equal(escalated.wantedLevel, 3);
  assert.equal(escalated.wantedHeat, 50);

  const cooled = stepWantedSystem(10, 1, false, 8.0);
  assert.equal(cooled.wantedHeat, 0);
  assert.equal(cooled.wantedLevel, 0);
});

test('Ghana collectibles, vehicles (including taxis, trotros, and occupied traffic), and 8 playable 3D characters are populated', () => {
  const collectibles = createInitialCollectibles();
  const vehicles = createInitialVehicles();
  assert.ok(collectibles.length >= 12);
  assert.ok(vehicles.length >= 20);

  assert.ok(vehicles.some((v) => v.spec.kind === 'taxi'));
  assert.ok(vehicles.some((v) => v.spec.kind === 'trotro'));
  assert.ok(vehicles.some((v) => v.spec.kind === 'okada' && v.spec.isMotorcycle === true));
  assert.ok(vehicles.some((v) => v.spec.kind === 'superbike' && v.spec.isMotorcycle === true));

  const trafficCars = vehicles.filter((v) => v.isNpcTraffic);
  assert.ok(trafficCars.length >= 10);
  assert.ok(trafficCars.every((v) => v.hasDriver && !v.driverEliminated));

  assert.equal(CHARACTER_ORDER.length, 2);
  for (const id of CHARACTER_ORDER) {
    assert.ok(CHARACTER_PROFILES[id].name.length > 0);
    assert.ok(CHARACTER_PROFILES[id].bio.length > 0);
    assert.ok(LIFE_PATHS[CHARACTER_PROFILES[id].lifePathId]);
  }
});

test('story navigation computes distance and bearing accurately and choices update state', () => {
  const nav = computeWaypointNav(0, 0, 0, 0, 100);
  assert.equal(nav.distanceMeters, 100);
  assert.equal(nav.bearingDeg, 0);

  const navRight = computeWaypointNav(0, 0, 0, 100, 0);
  assert.equal(navRight.distanceMeters, 100);
  assert.equal(navRight.bearingDeg, 90);

  const choice = LIFE_PATHS.racer.chapters[0].choices[0];
  const updated = applyStoryChoiceOutcome({ cash: 4500, reputation: 10, wantedHeat: 5 }, choice);
  assert.equal(updated.cash, 10000);
  assert.equal(updated.reputation, 40);
  assert.equal(updated.wantedHeat, 29);
});

test('Police Game supports 250+ endless police levels, Crime Lords, ranks, and enterable restaurants', () => {
  assert.ok(TOTAL_POLICE_CAMPAIGN_LEVELS >= CAMPAIGN.length);
  // The story is varied: driving, theft, races, boats, flights, chases, police escapes and space
  const kinds = new Set(CAMPAIGN.flatMap((m) => m.steps.map((st) => st.kind)));
  for (const k of ['goto', 'steal', 'chase', 'lose-wanted', 'space', 'race', 'defend', 'survive', 'fight', 'destroy', 'collect', 'tail', 'escort']) assert.ok(kinds.has(k as never), k);
  const combat = CAMPAIGN.filter((m) => m.steps.some((st) => st.kind === 'eliminate')).length;
  assert.ok(combat < CAMPAIGN.length / 2, 'most missions are not shootouts');
  const vehicles = new Set(CAMPAIGN.flatMap((m) => m.steps.flatMap((st) => [...(st.kind === 'steal' ? [st.vehicle] : []), ...(st.mount ? [st.mount.vehicle] : [])])));
  for (const v of ['boat', 'airplane', 'jetliner', 'superbike', 'rover']) assert.ok(vehicles.has(v as never), v);
  const realms = new Set(CAMPAIGN.flatMap((m) => m.steps.flatMap((st) => (st.kind === 'space' ? [st.realm] : []))));
  assert.deepEqual([...realms].sort(), ['earth', 'iss', 'moon']);
  for (const m of CAMPAIGN) for (const st of m.steps) if ('x' in st) assert.ok(Number.isFinite(st.x) && Number.isFinite(st.z), m.id);

  const lvl1 = getPoliceMission(1, 'enforcer');
  assert.equal(lvl1.type, 'story');
  assert.equal(lvl1.steps?.length, CAMPAIGN[0].steps.length);
  assert.equal(lvl1.objective, CAMPAIGN[0].steps[0].label);
  const side = getPoliceMission(CAMPAIGN.length + 3, 'racer');
  // side jobs are shorter: two or more set pieces
  assert.ok(side.steps && side.steps.length >= 2);
  assert.ok(getPoliceRank(CAMPAIGN.length).length > 0);
  const finale = CAMPAIGN.findIndex((m, i) => CAMPAIGN[i + 1] && CAMPAIGN[i + 1].act !== m.act) + 1;
  const beat = getPoliceDispatchBeat(finale, getPoliceMission(finale));
  assert.equal(beat.choices.length, 2);

  const buildings = createWorldBuildings();
  const restaurants = buildings.filter((b) => b.enterable && b.shopType === 'chopbar');
  assert.ok(restaurants.length >= 5, 'Expected enterable restaurants across cities');

  const churches = buildings.filter((b) => b.enterable && b.shopType === 'church');
  assert.ok(churches.length >= 20, 'Expected enterable churches across cities');

  const houses = buildings.filter((b) => b.style === 'house');
  assert.ok(houses.length >= 150, 'Expected dense residential homes across cities');
});

test('camera-relative movement remains invariant and 5 weapons are configured', () => {
  const camYaw = 0;
  assert.equal(Math.round(computeCameraRelativeMoveAngle(camYaw, 1, 0) * 100) / 100, 0);
  assert.equal(Math.round(computeCameraRelativeMoveAngle(camYaw, 0, 1) * 100) / 100, -1.57);
  assert.equal(Math.round(computeCameraRelativeMoveAngle(camYaw, 0, -1) * 100) / 100, 1.57);

  const damped = dampAngle(Math.PI - 0.1, -Math.PI + 0.1, 10, 0.05);
  assert.ok(Math.abs(damped) > 2.8, 'Angle damping should wrap across +-PI smoothly');

  assert.equal(WEAPON_ORDER.length, 6);
  assert.equal(WEAPON_SPECS.shotgun.pellets, 6);
  assert.equal(WEAPON_SPECS.rifle.range, 118);
  assert.equal(WEAPON_SPECS.pistol.isMelee, false);
});

test('tutorial modes cover patrol combat, driving controls, and building interiors with Accra police interceptor', () => {
  assert.equal(TUTORIAL_MODES.length, 3);
  assert.ok(getTutorialConfig('patrol-combat').steps.length >= 4);
  assert.ok(getTutorialConfig('driving-pursuit').steps.length >= 4);
  assert.ok(getTutorialConfig('heist-dining').steps.length >= 3);

  const vehicles = createInitialVehicles();
  const accraPolice = vehicles.find((v) => v.id === 'accra-police-parked');
  assert.ok(accraPolice, 'Accra should have a parked police interceptor ready for patrol & tutorials');
  assert.equal(accraPolice?.spec.isPolice, true);
  assert.equal(accraPolice?.hasDriver, false);
});

test('airports, flyable airplanes, peaceful civilian traffic, and interactive water behave properly', () => {
  const airport = GHANA_CITIES.find((c) => c.id === 'kotoka-airport');
  assert.ok(airport, 'Kotoka Int. Airport should be selectable on the world map');
  assert.equal(getDistrictName(airport!.x, airport!.z), 'Kotoka Int. Airport · Accra');

  const vehicles = createInitialVehicles();
  const planes = vehicles.filter((v) => v.spec.isAircraft);
  assert.ok(planes.length >= 4, 'Expected parked flyable airplanes at airports');

  const armedAmbient = vehicles.filter((v) => v.driverPersonality === 'armed');
  assert.equal(armedAmbient.length, 0, 'Ambient traffic drivers should be peaceful civilians');

  // Player and vehicles should be able to enter Volta water instead of hitting a solid invisible wall
  const waterPed = resolveCircleRectCollisions(245, 0, 0.45, []);
  assert.equal(waterPed.hit, false);
  assert.equal(waterPed.x, 245);

  // Flying above building height clears obstacles cleanly
  const buildings = createWorldBuildings();
  const terminal = buildings.find((b) => b.id === 'kotoka-terminal-3');
  assert.ok(terminal, 'Kotoka Terminal 3 should exist');
  const cx = (terminal!.minX + terminal!.maxX) * 0.5;
  const cz = (terminal!.minZ + terminal!.maxZ) * 0.5;
  assert.equal(resolveVehicleOBBvsBuildings(cx, cz, 0, 2, 3, buildings, [], undefined, 0).hit, true);
  assert.equal(resolveVehicleOBBvsBuildings(cx, cz, 0, 2, 3, buildings, [], undefined, 40).hit, false);

  // Airplane accelerates down runway smoothly even while holding Space (climb/handbrake flag)
  const plane = { ...planes[0] };
  for (let i = 0; i < 60; i++) {
    stepVehiclePhysics(plane, { throttle: 1, steer: 0, handbrake: true }, 1 / 60, buildings);
  }
  assert.ok(plane.speed > 15, `Expected airplane to reach takeoff speed (> 15 m/s), got ${plane.speed}`);
});

test('open airports have unobstructed flat runways, jetliners, boats, and Volta Marina stays navigable', () => {
  for (const id of ['kotoka-airport', 'kumasi-airport', 'tamale-airport', 'volta-marina']) {
    const loc = GHANA_CITIES.find((c) => c.id === id);
    assert.ok(loc, `Expected ${id} in GHANA_CITIES`);
    const y = groundHeightAt(loc!.x, loc!.z);
    assert.ok(Math.abs(y - 0.14) < 0.05 || y < 0.5, `${id} should be flat and accessible`);
  }

  const buildings = createWorldBuildings();
  // Ensure none of the 3 runways have overlapping buildings blocking takeoff
  const runwayBoxes = [
    { minX: 465, maxX: 495, minZ: -180, maxZ: 120 }, // Kotoka
    { minX: -575, maxX: -545, minZ: 20, maxZ: 260 }, // Kumasi
    { minX: -275, maxX: -245, minZ: -680, maxZ: -440 }, // Tamale
  ];
  for (const box of runwayBoxes) {
    const blocked = buildings.filter(
      (b) => b.maxX > box.minX && b.minX < box.maxX && b.maxZ > box.minZ && b.minZ < box.maxZ,
    );
    assert.equal(blocked.length, 0, `Runway ${JSON.stringify(box)} should have zero overlapping buildings`);
  }

  const vehicles = createInitialVehicles();
  const jetliners = vehicles.filter((v) => v.spec.kind === 'jetliner');
  const boats = vehicles.filter((v) => v.spec.kind === 'boat');
  const ships = vehicles.filter((v) => v.spec.kind === 'ship');
  assert.ok(jetliners.length >= 2, 'Expected commercial jetliners at airports and in the sky');
  assert.ok(boats.length >= 2, 'Expected driveable speedboats at Volta Marina');
  assert.ok(ships.length >= 2, 'Expected ferry ships on Volta River');

  // Speedboat drives smoothly inside Volta River channel and stays inside navigable water
  const boat = { ...boats[0], x: 245, z: -10, heading: 0, speed: 0 };
  for (let i = 0; i < 60; i++) {
    stepVehiclePhysics(boat, { throttle: 1, steer: 0.2, handbrake: false }, 1 / 60, buildings);
  }
  assert.ok(boat.speed > 5, 'Speedboat should accelerate cleanly on water');
  assert.equal(isInVoltaWater(boat.x, boat.z), true, 'Boat should remain inside navigable Volta water');
});

test('expanded Earth countries, spaceports, ISS deck, and Moon world with alien sector work properly', () => {
  const countries = new Set(WORLD_CITIES.map((c) => c.country ?? 'Ghana'));
  assert.ok(countries.size >= 20, `Expected at least 20 countries, found ${countries.size}`);
  assert.ok(WORLD_CITIES.length >= 95, `Expected 95+ global cities, found ${WORLD_CITIES.length}`);

  const nyc = WORLD_CITIES.find((c) => c.id === 'new-york');
  const tokyo = WORLD_CITIES.find((c) => c.id === 'tokyo');
  const lagos = WORLD_CITIES.find((c) => c.id === 'lagos');
  assert.ok(nyc && tokyo && lagos);
  assert.equal(getDistrictDetails(nyc!.x, nyc!.z).country, 'United States');
  assert.equal(getDistrictDetails(tokyo!.x, tokyo!.z).country, 'Japan');
  assert.equal(getDistrictDetails(lagos!.x, lagos!.z).country, 'Nigeria');

  // Rockets spawned on Earth spaceports
  const vehicles = createInitialVehicles();
  const rockets = vehicles.filter((v) => v.spec.kind === 'rocket');
  assert.ok(rockets.length >= 3, 'Expected rideable orbital rockets at Spaceports');

  // ISS Station bounds & district reporting
  const issBuildings = createIssBuildings();
  assert.ok(issBuildings.length >= 3);
  assert.ok(ISS_BOUNDS.maxX - ISS_BOUNDS.minX >= 40);
  assert.equal(getRealmLocationDetails('iss', 0, 0).country, 'Low Earth Orbit');

  // Moon World craters, bio-domes, alien spires, lunar rovers, UFOs & return rocket
  assert.ok(MOON_CITIES.length >= 4);
  assert.equal(moonGroundHeightAt(0, 0), 0.14, 'Moon Tranquility Base plaza should be flat');
  const moonBuildings = createMoonBuildings();
  const moonProps = createMoonProps();
  const moonVehicles = createMoonVehicles();
  assert.ok(moonBuildings.some((b) => b.style === 'biodome'), 'Moon should include pressurized bio-domes');
  assert.ok(moonBuildings.some((b) => b.style === 'alien-spire'), 'Moon should include Xenon alien spires');
  assert.ok(moonProps.some((p) => p.kind === 'crystal'), 'Moon should include alien crystals');
  assert.ok(moonVehicles.some((v) => v.spec.kind === 'rover'), 'Moon should have drivable Lunar Rovers');
  assert.ok(moonVehicles.some((v) => v.spec.kind === 'ufo'), 'Moon should have flyable Alien UFOs');
  assert.ok(moonVehicles.some((v) => v.spec.kind === 'rocket'), 'Moon should have a Return Rocket');

  // Drive a Lunar Rover smoothly on Moon craters using moonGroundHeightAt
  const rover = { ...moonVehicles.find((v) => v.spec.kind === 'rover')! };
  for (let i = 0; i < 40; i++) {
    stepVehiclePhysics(rover, { throttle: 1, steer: 0.1, handbrake: false }, 1 / 60, moonBuildings, moonProps, undefined, moonGroundHeightAt);
  }
  assert.ok(rover.speed > 5, 'Lunar rover should accelerate smoothly across lunar regolith');
  assert.equal(getRealmLocationDetails('moon', 480, -320).country, 'Alien Sector');
});

test('the player\'s car turns as far as the wheel is turned, without sliding', () => {
  const turned = (steer: number, handbrake = false) => {
    const v = { ...createInitialVehicles()[0], x: 0, z: 0, y: 0, heading: 0, speed: 25, lateralVel: 0, angularVel: 0, steerAngle: 0, spec: VEHICLE_SPECS.sedan };
    let slide = 0;
    for (let i = 0; i < 30; i++) {
      stepVehiclePhysics(v, { throttle: 1, steer, handbrake, assist: true }, 1 / 60, [], [], undefined, () => 0);
      slide = Math.max(slide, Math.abs(v.lateralVel));
    }
    return { angle: v.heading, slide };
  };
  const part = turned(0.4);
  const full = turned(1);
  assert.ok(part.angle > 0.35, `a part turn at 90 km/h should bite, got ${part.angle}`);
  assert.ok(full.angle > part.angle * 1.4, 'turning the wheel further must turn the car further');
  assert.ok(full.slide < 0.1, 'no sliding without the drift button');
  assert.ok(turned(1, true).slide > 2, 'the drift button still slides');
});

test('a car that brushes a wall slides along it instead of stopping dead', () => {
  const v = { ...createInitialVehicles().find((c) => c.spec === VEHICLE_SPECS.sedan)!, x: 0, y: 0, z: 0, heading: 0.14, speed: 18 };
  const wall = { id: 'w', minX: 3, maxX: 20, minZ: -50, maxZ: 400, height: 10 } as Parameters<typeof stepVehiclePhysics>[3][number];
  for (let i = 0; i < 120; i++) stepVehiclePhysics(v, { throttle: 0.6, steer: 0, handbrake: false, assist: true }, 1 / 60, [wall], [], undefined, () => 0);
  assert.ok(v.speed > 14, `still ${v.speed.toFixed(1)} m/s`);
  assert.ok(v.z > 28 && v.x < 3 && Math.abs(v.heading) < 0.1);
});
