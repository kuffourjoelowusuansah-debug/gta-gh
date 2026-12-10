import type {
  BuildingCollider,
  CollectibleItem,
  PropCollider,
  RoadSegment,
  StuntRamp,
  VehicleKind,
  VehicleSpec,
  VehicleState,
  WeaponId,
  WeaponSpec,
} from './types';

// Solara Coast Coordinate System (meters):
//   X: West (-400) to East (+320)
//   Z: North (-380) to South (+350)
// Regions:
//   - Solara Downtown & Paloma Strip: X in [-195, +24], Z in [-180, +180]
//   - Golden Sands Beach & Solara Marina: X in [+24, +106], Z in [-180, +180]
//   - Emerald Bay Island (via Emerald Bridge at Z=0): X in [+130, +220], Z in [-55, +55]
//   - Redrock Canyon & Mesa Outpost: X in [-400, -195], Z in [-320, +150]
//   - Pinecrest Highlands & Alpine Village: X in [-240, +50], Z in [-380, -185]
//   - Port Aurelia Shipyard & Point Lighthouse: X in [-220, +150], Z in [+185, +340]

export const WORLD_BOUNDS = {
  minX: -395,
  maxX: 255,
  minZ: -375,
  maxZ: 335,
  oceanShoreX: 64,
};

export const WEAPON_ORDER: WeaponId[] = ['fists', 'pistol', 'smg', 'shotgun', 'rifle'];

export const WEAPON_SPECS: Record<WeaponId, WeaponSpec> = {
  fists: {
    id: 'fists',
    name: 'Fists',
    damage: 32,
    fireInterval: 0.34,
    range: 2.9,
    pellets: 1,
    spread: 0,
    projectileSpeed: 0,
    isMelee: true,
  },
  pistol: {
    id: 'pistol',
    name: '9mm Tactical Pistol',
    damage: 34,
    fireInterval: 0.25,
    range: 85,
    pellets: 1,
    spread: 0.018,
    projectileSpeed: 105,
    isMelee: false,
  },
  smg: {
    id: 'smg',
    name: 'Vector Micro SMG',
    damage: 19,
    fireInterval: 0.085,
    range: 75,
    pellets: 1,
    spread: 0.048,
    projectileSpeed: 100,
    isMelee: false,
  },
  shotgun: {
    id: 'shotgun',
    name: 'Breacher Shotgun',
    damage: 22,
    fireInterval: 0.65,
    range: 48,
    pellets: 6,
    spread: 0.11,
    projectileSpeed: 92,
    isMelee: false,
  },
  rifle: {
    id: 'rifle',
    name: 'Apex Carbine Rifle',
    damage: 28,
    fireInterval: 0.115,
    range: 112,
    pellets: 1,
    spread: 0.022,
    projectileSpeed: 125,
    isMelee: false,
  },
};

export const VEHICLE_SPECS: Record<VehicleKind, VehicleSpec> = {
  banshee: {
    kind: 'banshee',
    name: 'Solara GT Coupe',
    bodyColor: 0xff3d6e,
    accentColor: 0x181c24,
    maxSpeed: 50, // ~112 MPH
    accel: 26,
    turnSpeed: 2.55,
    grip: 7.4,
    length: 4.5,
    width: 1.98,
    height: 1.24,
    mass: 1380,
  },
  cheetah: {
    kind: 'cheetah',
    name: 'Apex Hyperion',
    bodyColor: 0x00d2c8,
    accentColor: 0xf4f4f5,
    maxSpeed: 56, // ~125 MPH
    accel: 30,
    turnSpeed: 2.75,
    grip: 8.2,
    length: 4.6,
    width: 2.04,
    height: 1.16,
    mass: 1290,
  },
  cruiser: {
    kind: 'cruiser',
    name: 'Canyon Runner 4x4',
    bodyColor: 0xf59e0b,
    accentColor: 0x262930,
    maxSpeed: 40,
    accel: 21,
    turnSpeed: 2.2,
    grip: 6.8,
    length: 4.8,
    width: 2.12,
    height: 1.65,
    mass: 2250,
  },
  interceptor: {
    kind: 'interceptor',
    name: 'SCPD Interceptor',
    bodyColor: 0xf8fafc,
    accentColor: 0x1e293b,
    maxSpeed: 52,
    accel: 27,
    turnSpeed: 2.65,
    grip: 7.6,
    length: 4.7,
    width: 2.0,
    height: 1.38,
    mass: 1750,
    isPolice: true,
  },
  sedan: {
    kind: 'sedan',
    name: 'Paloma Touring',
    bodyColor: 0x38bdf8,
    accentColor: 0xe2e8f0,
    maxSpeed: 37,
    accel: 18,
    turnSpeed: 2.3,
    grip: 6.8,
    length: 4.5,
    width: 1.92,
    height: 1.4,
    mass: 1520,
  },
};

export const ROAD_SEGMENTS: RoadSegment[] = [
  // Central Metropolis & North/South Extensions
  { x1: 0, z1: -320, x2: 0, z2: 300, width: 14, lanes: 2, name: 'Paloma Boulevard' },
  { x1: -68, z1: -330, x2: -68, z2: 300, width: 14, lanes: 2, name: 'Miramar Avenue' },
  { x1: -138, z1: -260, x2: -138, z2: 260, width: 16, lanes: 2, name: 'Metro Parkway' },

  // Central East-West Cross Streets & Canyon / Island Connectors
  { x1: -340, z1: -120, x2: 0, z2: -120, width: 13, lanes: 2, name: 'Redrock Canyon Highway' },
  { x1: -180, z1: -60, x2: 0, z2: -60, width: 12, lanes: 2, name: 'Lincoln Terrace' },
  { x1: -180, z1: 0, x2: 148, z2: 0, width: 14, lanes: 2, name: 'Emerald Bay Causeway' },
  { x1: -180, z1: 60, x2: 0, z2: 60, width: 12, lanes: 2, name: '5th Coastal Street' },
  { x1: -180, z1: 120, x2: 0, z2: 120, width: 12, lanes: 2, name: 'South Bay Drive' },

  // Pinecrest Highlands & Redrock Desert Loop
  { x1: -340, z1: -260, x2: 0, z2: -260, width: 13, lanes: 2, name: 'Alpine Ridge Road' },
  { x1: -265, z1: -260, x2: -265, z2: 60, width: 13, lanes: 2, name: 'Mesa Frontier Loop' },
  { x1: -340, z1: 60, x2: -138, z2: 60, width: 12, lanes: 2, name: 'Sandstone Pass' },

  // Port Aurelia Shipyard & Point Lighthouse Coastal Road
  { x1: -180, z1: 245, x2: 118, z2: 245, width: 14, lanes: 2, name: 'Port Aurelia Expressway' },
  { x1: -180, z1: 300, x2: 0, z2: 300, width: 13, lanes: 2, name: 'South Harbor Road' },
];

export const STUNT_RAMPS: StuntRamp[] = [
  { id: 'ramp-beach-north', x: 38, z: -72, heading: 0, width: 5.5, length: 9, height: 2.3 },
  { id: 'ramp-beach-south', x: 42, z: 86, heading: Math.PI, width: 5.5, length: 9, height: 2.3 },
  { id: 'ramp-causeway', x: 64, z: 0, heading: Math.PI / 2, width: 5.0, length: 8, height: 1.9 },
  { id: 'ramp-redrock', x: -265, z: -50, heading: 0, width: 6.2, length: 10, height: 2.8 },
  { id: 'ramp-port', x: -34, z: 245, heading: Math.PI / 2, width: 5.5, length: 9, height: 2.4 },
];

export function createInitialCollectibles(): CollectibleItem[] {
  const items: Array<{ id: string; x: number; z: number; label: string; value: number; yOffset?: number }> = [
    { id: 'pc-1', x: 32, z: -26, label: 'Golden Sands Lifeguard Tower', value: 500 },
    { id: 'pc-2', x: -102, z: -30, label: 'Solara Central Plaza', value: 500 },
    { id: 'pc-3', x: 172, z: 0, label: 'Emerald Bay Mansion', value: 1000 },
    { id: 'pc-4', x: 96, z: 42, label: 'Solara Marina Pier', value: 750 },
    { id: 'pc-5', x: 46, z: 132, label: 'South Cove Shoreline', value: 500 },
    { id: 'pc-6', x: -140, z: 90, label: 'Metro Neon Strip', value: 750 },
    { id: 'pc-7', x: -34, z: -150, label: 'North Paloma Mile', value: 500 },
    { id: 'pc-8', x: 40, z: -72, label: 'Beach Stunt Crest', value: 1000, yOffset: 2.1 },
    { id: 'pc-9', x: -288, z: -135, label: 'Redrock Mesa Overlook', value: 1000 },
    { id: 'pc-10', x: -68, z: -290, label: 'Pinecrest Alpine Summit', value: 1000 },
    { id: 'pc-11', x: -102, z: 270, label: 'Port Aurelia Container Yard', value: 850 },
    { id: 'pc-12', x: 118, z: 272, label: 'Point Aurelia Lighthouse', value: 1200 },
  ];
  return items.map((item) => ({
    id: item.id,
    x: item.x,
    y: groundHeightAt(item.x, item.z) + 1.15 + (item.yOffset ?? 0),
    z: item.z,
    collected: false,
    label: item.label,
    value: item.value,
  }));
}

export function createWorldBuildings(): BuildingCollider[] {
  const buildings: BuildingCollider[] = [];

  // 1. Paloma Boulevard Art Deco Boutique Hotels (x between -36 and -14)
  const artDecoColors = [
    { body: 0xffb5a7, accent: 0x06b6d4 },
    { body: 0xa8e6cf, accent: 0xff5c8a },
    { body: 0xfde68a, accent: 0x38bdf8 },
    { body: 0xfbcfe8, accent: 0x14b8a6 },
    { body: 0xe0f2fe, accent: 0xf43f5e },
  ];
  const decoNames = ['Paloma Palms', 'Miramar Grand', 'Solara Terrace', 'Carlyle Cove', 'Starlight Suites', 'Horizon Hotel'];
  const decoZs = [-150, -90, -30, 30, 90, 150];

  decoZs.forEach((z, idx) => {
    const pal = artDecoColors[idx % artDecoColors.length];
    const isGunShop = idx === 0;
    const isClub = idx === 2;
    buildings.push({
      id: `artdeco-${idx}`,
      minX: -36,
      maxX: -14,
      minZ: z - 17,
      maxZ: z + 17,
      height: 15 + (idx % 3) * 4,
      style: 'artdeco',
      color: pal.body,
      accentColor: pal.accent,
      label: isGunShop ? 'Apex Armory & Gear' : isClub ? 'Club Solaris' : decoNames[idx % decoNames.length],
      enterable: isGunShop || isClub,
      shopType: isGunShop ? 'ammunition' : isClub ? 'club' : undefined,
    });
  });

  // 2. Miramar Ave Mid-Rise Condos (x between -56 and -42)
  const collinsZs = [-150, -90, -30, 30, 90, 150];
  collinsZs.forEach((z, idx) => {
    buildings.push({
      id: `miramar-${idx}`,
      minX: -56,
      maxX: -42,
      minZ: z - 16,
      maxZ: z + 16,
      height: 22 + ((idx * 7) % 14),
      style: idx % 2 === 0 ? 'artdeco' : 'skyscraper',
      color: idx % 2 === 0 ? 0xf3e8ff : 0x334155,
      accentColor: idx % 2 === 0 ? 0xec4899 : 0x38bdf8,
    });
  });

  // 3. Solara Downtown Skyscrapers (x between -124 and -84; leave z=-30 open as Plaza)
  const downtownZs = [-150, -90, 30, 90, 150];
  downtownZs.forEach((z, idx) => {
    buildings.push({
      id: `tower-e-${idx}`,
      minX: -124,
      maxX: -84,
      minZ: z - 18,
      maxZ: z + 18,
      height: 48 + ((idx * 13) % 36),
      style: 'skyscraper',
      color: idx % 2 === 0 ? 0x1e293b : 0x293548,
      accentColor: idx % 2 === 0 ? 0x22d3ee : 0xf59e0b,
    });
  });

  // 4. West Metro Towers (x between -190 and -154)
  const westZs = [-150, -90, -30, 30, 90, 150];
  westZs.forEach((z, idx) => {
    buildings.push({
      id: `tower-w-${idx}`,
      minX: -190,
      maxX: -154,
      minZ: z - 18,
      maxZ: z + 18,
      height: 38 + ((idx * 11) % 30),
      style: 'skyscraper',
      color: idx % 2 === 0 ? 0x273449 : 0x3f4e63,
      accentColor: idx % 2 === 0 ? 0xfb7185 : 0x2dd4bf,
    });
  });

  // 5. Golden Sands Lifeguard Towers
  buildings.push(
    {
      id: 'lifeguard-north',
      minX: 31,
      maxX: 35,
      minZ: -32,
      maxZ: -28,
      height: 4.8,
      style: 'lifeguard',
      color: 0x2dd4bf,
      accentColor: 0xfb7185,
    },
    {
      id: 'lifeguard-south',
      minX: 35,
      maxX: 39,
      minZ: 54,
      maxZ: 58,
      height: 4.8,
      style: 'lifeguard',
      color: 0xfde047,
      accentColor: 0xef4444,
    },
  );

  // 6. Emerald Bay Island Luxury Villa (Safehouse)
  buildings.push({
    id: 'emerald-villa',
    minX: 170,
    maxX: 196,
    minZ: -22,
    maxZ: 22,
    height: 11,
    style: 'villa',
    color: 0xfef3c7,
    accentColor: 0xd97706,
    label: 'Emerald Bay Safehouse',
    enterable: true,
    shopType: 'safehouse',
  });

  // 7. Redrock Canyon Mesas & Desert Outpost (X < -200)
  const mesaSpecs: Array<[string, number, number, number, number, number]> = [
    ['mesa-nw', -368, -320, -220, -162, 26],
    ['mesa-sw', -372, -315, -62, 18, 22],
    ['mesa-far-w', -370, -325, 95, 145, 19],
    ['mesa-mid-n', -235, -205, -230, -172, 18],
  ];
  for (const [id, minX, maxX, minZ, maxZ, height] of mesaSpecs) {
    buildings.push({
      id,
      minX,
      maxX,
      minZ,
      maxZ,
      height,
      style: 'mesa',
      color: 0xb45309,
      accentColor: 0xd97706,
    });
  }

  // Redrock Desert Outpost Diner & Armory
  buildings.push(
    {
      id: 'redrock-diner',
      minX: -300,
      maxX: -280,
      minZ: -154,
      maxZ: -134,
      height: 6.5,
      style: 'diner',
      color: 0xfef3c7,
      accentColor: 0xef4444,
      label: 'Redrock Outpost Armory',
      enterable: true,
      shopType: 'ammunition',
    },
    {
      id: 'redrock-motel',
      minX: -245,
      maxX: -215,
      minZ: -95,
      maxZ: -74,
      height: 7.5,
      style: 'diner',
      color: 0xfde68a,
      accentColor: 0x06b6d4,
      label: 'Canyon Rest Safehouse',
      enterable: true,
      shopType: 'safehouse',
    },
  );

  // 8. Pinecrest Highlands Alpine Village Lodges (Z < -200)
  const lodgeSpecs: Array<{
    id: string;
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    h: number;
    label?: string;
    enterable?: boolean;
    shopType?: 'safehouse';
  }> = [
    { id: 'lodge-1', minX: -102, maxX: -82, minZ: -308, maxZ: -286, h: 9.5, label: 'Pinecrest Alpine Lodge', enterable: true, shopType: 'safehouse' },
    { id: 'lodge-2', minX: -52, maxX: -28, minZ: -312, maxZ: -288, h: 8.5 },
    { id: 'lodge-3', minX: -178, maxX: -156, minZ: -298, maxZ: -278, h: 8.2 },
    { id: 'lodge-4', minX: -106, maxX: -84, minZ: -242, maxZ: -222, h: 7.8 },
  ];
  for (const l of lodgeSpecs) {
    buildings.push({
      id: l.id,
      minX: l.minX,
      maxX: l.maxX,
      minZ: l.minZ,
      maxZ: l.maxZ,
      height: l.h,
      style: 'lodge',
      color: 0x78350f,
      accentColor: 0xfef3c7,
      label: l.label,
      enterable: l.enterable,
      shopType: l.shopType,
    });
  }

  // 9. Port Aurelia Shipyard Warehouses, Shipping Containers & Point Lighthouse (Z > 195)
  buildings.push(
    {
      id: 'port-warehouse-1',
      minX: -172,
      maxX: -144,
      minZ: 204,
      maxZ: 230,
      height: 12,
      style: 'warehouse',
      color: 0x334155,
      accentColor: 0xf59e0b,
      label: 'Port Aurelia Armory',
      enterable: true,
      shopType: 'ammunition',
    },
    {
      id: 'port-warehouse-2',
      minX: -120,
      maxX: -88,
      minZ: 204,
      maxZ: 230,
      height: 13.5,
      style: 'warehouse',
      color: 0x475569,
      accentColor: 0x38bdf8,
    },
  );

  // Stacked Shipping Containers in Port Yard
  const containerColors = [0xdc2626, 0x0284c7, 0xd97706, 0x059669, 0x7c3aed];
  const containerCoords: Array<[number, number, number, number]> = [
    [-122, -108, 266, 274],
    [-102, -88, 266, 274],
    [-122, -108, 280, 288],
    [-52, -38, 266, 274],
    [-32, -18, 266, 274],
    [-52, -38, 280, 288],
  ];
  containerCoords.forEach(([minX, maxX, minZ, maxZ], idx) => {
    buildings.push({
      id: `container-${idx}`,
      minX,
      maxX,
      minZ,
      maxZ,
      height: idx % 2 === 0 ? 6.2 : 3.2,
      style: 'container',
      color: containerColors[idx % containerColors.length],
      accentColor: 0xf8fafc,
    });
  });

  // Point Aurelia Coastal Lighthouse
  buildings.push({
    id: 'point-lighthouse',
    minX: 112,
    maxX: 124,
    minZ: 262,
    maxZ: 274,
    height: 28,
    style: 'lighthouse',
    color: 0xf8fafc,
    accentColor: 0xef4444,
    label: 'Point Aurelia Lighthouse',
  });

  // Compute exact base ground height for every building so nothing floats on hills!
  for (const b of buildings) {
    const cx = (b.minX + b.maxX) * 0.5;
    const cz = (b.minZ + b.maxZ) * 0.5;
    b.baseY = groundHeightAt(cx, cz);
  }

  return buildings;
}

export function createWorldProps(): PropCollider[] {
  const props: PropCollider[] = [];
  let idx = 0;

  // 1. Coastal Palm Boulevards
  for (let z = -170; z <= 170; z += 18) {
    if (Math.abs(z) > 12) {
      props.push({ id: `palm-e-${idx++}`, x: 14, z, radius: 0.48, height: 7.0, kind: 'palm' });
      props.push({ id: `palm-w-${idx++}`, x: -10, z, radius: 0.48, height: 7.0, kind: 'palm' });
      props.push({ id: `palm-m-${idx++}`, x: -60, z, radius: 0.48, height: 7.0, kind: 'palm' });
      props.push({ id: `palm-d-${idx++}`, x: -128, z, radius: 0.48, height: 7.0, kind: 'palm' });
    }
  }
  // Emerald Island palm ring
  for (let a = 0; a < 10; a++) {
    const ang = (a / 10) * Math.PI * 2;
    props.push({
      id: `palm-isl-${idx++}`,
      x: 172 + Math.cos(ang) * 32,
      z: Math.sin(ang) * 36,
      radius: 0.5,
      height: 7.2,
      kind: 'palm',
    });
  }

  // 2. Pinecrest Highlands Conifer Forest (Z < -195)
  const pineCoords: Array<[number, number]> = [
    [-18, -210], [-22, -238], [-16, -285], [-20, -325],
    [-46, -215], [-44, -242], [-48, -332], [-86, -215],
    [-116, -218], [-122, -246], [-118, -295], [-114, -332],
    [-152, -216], [-156, -248], [-192, -225], [-198, -268],
    [-196, -310], [-158, -325], [-85, -342], [-50, -352],
    [16, -220], [18, -265], [14, -315], [-222, -295],
  ];
  for (const [px, pz] of pineCoords) {
    props.push({ id: `pine-${idx++}`, x: px, z: pz, radius: 0.62, height: 9.5, kind: 'pine' });
  }

  // 3. Redrock Canyon Desert Cacti & Sandstone Boulders (X < -198)
  const cactusCoords: Array<[number, number]> = [
    [-212, -32], [-228, 12], [-244, -142], [-292, -96],
    [-312, -45], [-302, 24], [-246, -205], [-318, -196],
    [-286, -222], [-222, 86], [-296, 84], [-340, 42],
  ];
  for (const [cx, cz] of cactusCoords) {
    props.push({ id: `cactus-${idx++}`, x: cx, z: cz, radius: 0.45, height: 3.6, kind: 'cactus' });
  }

  const boulderCoords: Array<[number, number, number]> = [
    [-215, -148, 1.8], [-240, -18, 2.1], [-296, -18, 2.3],
    [-312, -148, 1.9], [-210, 42, 1.7], [-290, 46, 2.2],
    [-16, -345, 2.0], [-134, -340, 2.4], [94, 282, 2.1], [134, 248, 1.9],
  ];
  for (const [bx, bz, rad] of boulderCoords) {
    props.push({ id: `boulder-${idx++}`, x: bx, z: bz, radius: rad, height: rad * 1.4, kind: 'boulder' });
  }

  return props;
}

export function createInitialVehicles(): VehicleState[] {
  const make = (
    id: string,
    kind: VehicleKind,
    x: number,
    z: number,
    heading: number,
    isNpcTraffic = false,
    isPoliceChaser = false,
    npcTargetIdx = 0,
  ): VehicleState => ({
    id,
    spec: VEHICLE_SPECS[kind],
    x,
    y: groundHeightAt(x, z),
    z,
    vy: 0,
    heading,
    speed: isNpcTraffic ? 15 : 0,
    lateralVel: 0,
    angularVel: 0,
    steerAngle: 0,
    wheelSpin: 0,
    pitchAngle: 0,
    rollAngle: 0,
    drifting: false,
    isPlayerDriven: false,
    isNpcTraffic,
    isPoliceChaser,
    npcTargetIdx,
    headlightsOn: false,
    sirenPhase: 0,
    health: 120,
    destroyed: false,
    respawnTimer: 0,
  });

  return [
    // Parked hero vehicles near Paloma Boulevard spawn & across regions
    make('hero-banshee', 'banshee', 5.8, 10.2, 0),
    make('hero-cheetah', 'cheetah', -4.5, -16, Math.PI),
    make('hero-cruiser', 'cruiser', 20, 14, Math.PI * 0.85),
    make('hero-police', 'interceptor', -64, -14, 0),
    make('marina-cheetah', 'cheetah', 46, 35, Math.PI * 0.5),
    make('island-cheetah', 'cheetah', 155, -8, -Math.PI / 2),
    make('redrock-cruiser', 'cruiser', -270, -126, -Math.PI / 2),
    make('pinecrest-banshee', 'banshee', -64, -268, 0),
    make('port-cruiser', 'cruiser', -76, 240, Math.PI / 2),

    // Active NPC Traffic cruisers looping around Solara Downtown & Regional Highways
    make('npc-1', 'sedan', 3.5, -90, 0, true, false, 0),
    make('npc-2', 'banshee', -3.5, 90, Math.PI, true, false, 2),
    make('npc-3', 'cruiser', -64.5, -70, 0, true, false, 1),
    make('npc-4', 'sedan', -71.5, 65, Math.PI, true, false, 3),
    make('npc-5', 'cheetah', -134.5, -40, 0, true, false, 4),
    make('npc-6', 'interceptor', -141.5, 110, Math.PI, true, false, 5),
    make('npc-7', 'cruiser', -265, -180, 0, true, false, 6),
    make('npc-8', 'sedan', -40, 245, Math.PI / 2, true, false, 7),
  ];
}

export function isOnRoad(x: number, z: number): boolean {
  for (const r of ROAD_SEGMENTS) {
    const halfW = r.width * 0.5;
    if (r.x1 === r.x2) {
      if (Math.abs(x - r.x1) <= halfW && z >= Math.min(r.z1, r.z2) && z <= Math.max(r.z1, r.z2)) {
        return true;
      }
    } else if (r.z1 === r.z2) {
      if (Math.abs(z - r.z1) <= halfW && x >= Math.min(r.x1, r.x2) && x <= Math.max(r.x1, r.x2)) {
        return true;
      }
    }
  }
  return false;
}

export function isOnEmeraldIsland(x: number, z: number): boolean {
  const dx = (x - 172) / 42;
  const dz = z / 48;
  return dx * dx + dz * dz <= 1.0;
}

export function isOnMarinaPier(x: number, z: number): boolean {
  return x >= 55 && x <= 106 && z >= 36 && z <= 48;
}

export function isOnLighthousePeninsula(x: number, z: number): boolean {
  return x >= 24 && x <= 138 && z >= 228 && z <= 292;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Smooth, continuous analytical heightfield across all regions
export function baseTerrainHeightAt(x: number, z: number): number {
  // Pinecrest Highlands (Z < -185)
  const northFactor = smoothstep(-185, -245, z);
  // Redrock Canyon Desert (X < -195)
  const westFactor = smoothstep(-195, -255, x);

  let h = 0.14;

  if (northFactor > 0) {
    const hillWave =
      3.8 +
      Math.sin(x * 0.028) * 2.1 +
      Math.cos(z * 0.032) * 1.9 +
      Math.sin((x + z) * 0.018) * 1.4;
    // Gently flatten along Alpine Ridge Road (Z = -260) and Highland avenues so driving stays smooth
    const distToRoad = Math.min(
      Math.abs(z - -260),
      Math.abs(x - -68),
      Math.abs(x - 0),
    );
    const roadFlat = smoothstep(8, 28, distToRoad);
    h += northFactor * (3.2 + hillWave * 0.55 * (0.28 + 0.72 * roadFlat));
  }

  if (westFactor > 0) {
    const duneWave =
      1.6 +
      Math.sin(x * 0.035) * 1.15 +
      Math.cos(z * 0.04) * 1.05;
    const distToRoad = Math.min(
      Math.abs(z - -120),
      Math.abs(z - -260),
      Math.abs(x - -265),
      Math.abs(z - 60),
    );
    const roadFlat = smoothstep(8, 26, distToRoad);
    h += westFactor * (0.9 + duneWave * (0.25 + 0.75 * roadFlat));
  }

  return h;
}

export function groundHeightAt(x: number, z: number): number {
  // 1. Check stunt ramps first
  for (const ramp of STUNT_RAMPS) {
    const dx = x - ramp.x;
    const dz = z - ramp.z;
    const cos = Math.cos(-ramp.heading);
    const sin = Math.sin(-ramp.heading);
    const localX = dx * cos - dz * sin;
    const localZ = dx * sin + dz * cos;
    if (Math.abs(localX) <= ramp.width * 0.5 && Math.abs(localZ) <= ramp.length * 0.5) {
      const base = baseTerrainHeightAt(ramp.x, ramp.z);
      const t = (localZ + ramp.length * 0.5) / ramp.length;
      return Math.max(base, base + t * ramp.height);
    }
  }

  // 2. Emerald Bay Causeway Bridge (x = 10..148, z = -7.5..7.5)
  if (Math.abs(z) <= 7.5 && x >= 10 && x <= 148) {
    if (x >= 35 && x <= 135) {
      const t = (x - 35) / 100;
      return 0.1 + Math.sin(t * Math.PI) * 2.4;
    }
    return 0.1;
  }

  // 3. Marina Pier deck + beach ramp
  if (x >= 49 && x < 55 && z >= 36 && z <= 48) {
    const t = (x - 49) / 6;
    return 0.05 + t * 0.7;
  }
  if (isOnMarinaPier(x, z)) {
    return 0.75;
  }

  // 4. Emerald Bay Island
  if (isOnEmeraldIsland(x, z)) {
    return 0.45;
  }

  // 5. Point Aurelia Lighthouse Peninsula (Z in [228, 292], X in [24, 138])
  if (isOnLighthousePeninsula(x, z)) {
    const penFactor = smoothstep(24, 118, x);
    return 0.14 + penFactor * 1.45;
  }

  // 6. Port Aurelia Docks concrete apron (Z >= 188, X <= 24)
  if (z >= 188 && x <= 24) {
    return isOnRoad(x, z) ? 0.14 : 0.24;
  }

  // 7. Central City Grid, Pinecrest Highlands & Redrock Canyon
  if (x <= 24) {
    if (x >= -190 && z >= -185 && z <= 185) {
      return isOnRoad(x, z) ? 0.0 : 0.14;
    }
    return baseTerrainHeightAt(x, z);
  }

  // 8. Golden Sands Beach slope down toward ocean (x from 24 to 72)
  if (x <= 72) {
    const t = (x - 24) / 48;
    const beachBase = 0.14 * (1 - t) - 0.85 * Math.pow(t, 1.4);
    const northLift = smoothstep(-185, -245, z) * 2.2 * (1 - t);
    return beachBase + northLift;
  }

  // 9. Ocean seabed
  return -1.4;
}

export function terrainSlopeAt(x: number, z: number, heading: number): { pitch: number; roll: number } {
  const step = 1.4;
  const sinH = Math.sin(heading);
  const cosH = Math.cos(heading);
  const hFwd = groundHeightAt(x + sinH * step, z + cosH * step);
  const hBack = groundHeightAt(x - sinH * step, z - cosH * step);
  const hRight = groundHeightAt(x + cosH * step, z - sinH * step);
  const hLeft = groundHeightAt(x - cosH * step, z + sinH * step);

  const pitch = Math.atan2(hBack - hFwd, step * 2);
  const roll = Math.atan2(hLeft - hRight, step * 2);
  return { pitch, roll };
}

export function getDistrictName(x: number, z: number): string {
  if (x >= 130 && Math.abs(z) <= 65) return 'Emerald Bay Island';
  if (isOnLighthousePeninsula(x, z) && x > 55) return 'Point Aurelia';
  if (x >= 55 && x <= 125 && z >= 28 && z <= 60) return 'Solara Marina';
  if (x >= 72) return 'Solara Bay';
  if (z <= -190) return x < -195 ? 'Redrock Rim' : 'Pinecrest Highlands';
  if (x <= -195) return 'Redrock Canyon';
  if (z >= 188) return 'Port Aurelia';
  if (x >= 24) return 'Golden Sands';
  if (x >= -24) return 'Paloma Boulevard';
  if (x >= -78) return 'Miramar Mile';
  if (z <= -65) return 'North Metro';
  return 'Solara Downtown';
}

export function isWaterLocked(x: number, z: number): boolean {
  const waterLimit = 64;
  return (
    x > waterLimit &&
    Math.abs(z) > 7.5 &&
    !isOnEmeraldIsland(x, z) &&
    !isOnMarinaPier(x, z) &&
    !isOnLighthousePeninsula(x, z)
  );
}

// Resolve circle (player / ped / bullet) vs Buildings + Prop Cylinders + World/Water bounds
export function resolveCircleRectCollisions(
  x: number,
  z: number,
  radius: number,
  buildings: BuildingCollider[],
  props: PropCollider[] = [],
): { x: number; z: number; hit: boolean } {
  let outX = x;
  let outZ = z;
  let hit = false;

  for (const b of buildings) {
    const closestX = Math.max(b.minX, Math.min(outX, b.maxX));
    const closestZ = Math.max(b.minZ, Math.min(outZ, b.maxZ));
    const dx = outX - closestX;
    const dz = outZ - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < radius * radius) {
      hit = true;
      if (distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        outX += (dx / dist) * push;
        outZ += (dz / dist) * push;
      } else {
        const dLeft = Math.abs(outX - b.minX);
        const dRight = Math.abs(b.maxX - outX);
        const dTop = Math.abs(outZ - b.minZ);
        const dBot = Math.abs(b.maxZ - outZ);
        const m = Math.min(dLeft, dRight, dTop, dBot);
        if (m === dLeft) outX = b.minX - radius;
        else if (m === dRight) outX = b.maxX + radius;
        else if (m === dTop) outZ = b.minZ - radius;
        else outZ = b.maxZ + radius;
      }
    }
  }

  for (const p of props) {
    const dx = outX - p.x;
    const dz = outZ - p.z;
    const minDist = radius + p.radius;
    const distSq = dx * dx + dz * dz;
    if (distSq < minDist * minDist) {
      hit = true;
      if (distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        const push = minDist - dist;
        outX += (dx / dist) * push;
        outZ += (dz / dist) * push;
      } else {
        outX += minDist;
      }
    }
  }

  if (outX < WORLD_BOUNDS.minX) {
    outX = WORLD_BOUNDS.minX;
    hit = true;
  } else if (outX > WORLD_BOUNDS.maxX) {
    outX = WORLD_BOUNDS.maxX;
    hit = true;
  }

  if (outZ < WORLD_BOUNDS.minZ) {
    outZ = WORLD_BOUNDS.minZ;
    hit = true;
  } else if (outZ > WORLD_BOUNDS.maxZ) {
    outZ = WORLD_BOUNDS.maxZ;
    hit = true;
  }

  if (isWaterLocked(outX, outZ)) {
    outX = 64;
    hit = true;
  }

  return { x: outX, z: outZ, hit };
}

// Exact 2D Oriented Bounding Box (OBB) vs Building AABB using 4-axis SAT
export function resolveVehicleOBBvsBuildings(
  x: number,
  z: number,
  heading: number,
  halfW: number,
  halfL: number,
  buildings: BuildingCollider[],
  props: PropCollider[] = [],
): { x: number; z: number; hit: boolean; normalX: number; normalZ: number } {
  let outX = x;
  let outZ = z;
  let hit = false;
  let bestNx = 0;
  let bestNz = 0;

  const sinH = Math.sin(heading);
  const cosH = Math.cos(heading);
  // Vehicle local axes: right = (cosH, -sinH), forward = (sinH, cosH)
  const rX = cosH;
  const rZ = -sinH;
  const fX = sinH;
  const fZ = cosH;

  // Vehicle bounding radius for fast broadphase culling
  const broadRad = Math.hypot(halfW, halfL);

  for (const b of buildings) {
    const bCx = (b.minX + b.maxX) * 0.5;
    const bCz = (b.minZ + b.maxZ) * 0.5;
    const bHalfW = (b.maxX - b.minX) * 0.5;
    const bHalfD = (b.maxZ - b.minZ) * 0.5;

    const dx = outX - bCx;
    const dz = outZ - bCz;

    // Fast broadphase AABB check
    if (Math.abs(dx) > bHalfW + broadRad || Math.abs(dz) > bHalfD + broadRad) {
      continue;
    }

    // 4 SAT axes: (1,0), (0,1), (rX,rZ), (fX,fZ)
    // Axis 1: World X
    const projVehX = Math.abs(rX) * halfW + Math.abs(fX) * halfL;
    const overlapX = bHalfW + projVehX - Math.abs(dx);
    if (overlapX <= 0) continue;

    // Axis 2: World Z
    const projVehZ = Math.abs(rZ) * halfW + Math.abs(fZ) * halfL;
    const overlapZ = bHalfD + projVehZ - Math.abs(dz);
    if (overlapZ <= 0) continue;

    // Axis 3: Vehicle Right
    const distR = dx * rX + dz * rZ;
    const projBldgR = Math.abs(rX) * bHalfW + Math.abs(rZ) * bHalfD;
    const overlapR = halfW + projBldgR - Math.abs(distR);
    if (overlapR <= 0) continue;

    // Axis 4: Vehicle Forward
    const distF = dx * fX + dz * fZ;
    const projBldgF = Math.abs(fX) * bHalfW + Math.abs(fZ) * bHalfD;
    const overlapF = halfL + projBldgF - Math.abs(distF);
    if (overlapF <= 0) continue;

    // Collision confirmed! Choose minimum overlap axis for MTV
    let minOverlap = overlapX;
    let nx = dx >= 0 ? 1 : -1;
    let nz = 0;

    if (overlapZ < minOverlap) {
      minOverlap = overlapZ;
      nx = 0;
      nz = dz >= 0 ? 1 : -1;
    }
    if (overlapR < minOverlap) {
      minOverlap = overlapR;
      const s = distR >= 0 ? 1 : -1;
      nx = rX * s;
      nz = rZ * s;
    }
    if (overlapF < minOverlap) {
      minOverlap = overlapF;
      const s = distF >= 0 ? 1 : -1;
      nx = fX * s;
      nz = fZ * s;
    }

    hit = true;
    outX += nx * minOverlap;
    outZ += nz * minOverlap;
    bestNx = nx;
    bestNz = nz;
  }

  // Also resolve vehicle OBB against static cylinder props (trees, boulders, cacti)
  for (const p of props) {
    const dx = p.x - outX;
    const dz = p.z - outZ;
    if (Math.abs(dx) > broadRad + p.radius || Math.abs(dz) > broadRad + p.radius) continue;

    const localR = dx * rX + dz * rZ;
    const localF = dx * fX + dz * fZ;
    const clampedR = Math.max(-halfW, Math.min(halfW, localR));
    const clampedF = Math.max(-halfL, Math.min(halfL, localF));
    const diffR = localR - clampedR;
    const diffF = localF - clampedF;
    const distSq = diffR * diffR + diffF * diffF;

    if (distSq < p.radius * p.radius) {
      hit = true;
      let pushR = 0;
      let pushF = 0;
      if (distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        const pen = p.radius - dist;
        pushR = -(diffR / dist) * pen;
        pushF = -(diffF / dist) * pen;
      } else {
        pushF = -(p.radius + halfL * 0.25);
      }
      const wx = rX * pushR + fX * pushF;
      const wz = rZ * pushR + fZ * pushF;
      outX += wx;
      outZ += wz;
      const len = Math.hypot(wx, wz) || 1;
      bestNx = wx / len;
      bestNz = wz / len;
    }
  }

  // World perimeter & deep-water guard
  const pad = Math.min(halfW, halfL);
  if (outX < WORLD_BOUNDS.minX + pad) {
    outX = WORLD_BOUNDS.minX + pad;
    hit = true;
    bestNx = 1;
    bestNz = 0;
  } else if (outX > WORLD_BOUNDS.maxX - pad) {
    outX = WORLD_BOUNDS.maxX - pad;
    hit = true;
    bestNx = -1;
    bestNz = 0;
  }
  if (outZ < WORLD_BOUNDS.minZ + pad) {
    outZ = WORLD_BOUNDS.minZ + pad;
    hit = true;
    bestNx = 0;
    bestNz = 1;
  } else if (outZ > WORLD_BOUNDS.maxZ - pad) {
    outZ = WORLD_BOUNDS.maxZ - pad;
    hit = true;
    bestNx = 0;
    bestNz = -1;
  }

  if (isWaterLocked(outX, outZ)) {
    outX = 64 - pad * 0.5;
    hit = true;
    bestNx = -1;
    bestNz = 0;
  }

  return { x: outX, z: outZ, hit, normalX: bestNx, normalZ: bestNz };
}

// Exact 2D OBB-vs-OBB collision + mass-weighted impulse response between two vehicles
export function resolveVehicleOBBvsOBB(a: VehicleState, b: VehicleState): { hit: boolean; impactSpeed: number } {
  const aHalfW = a.spec.width * 0.48;
  const aHalfL = a.spec.length * 0.48;
  const bHalfW = b.spec.width * 0.48;
  const bHalfL = b.spec.length * 0.48;

  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const maxR = Math.hypot(aHalfW, aHalfL) + Math.hypot(bHalfW, bHalfL);
  if (dx * dx + dz * dz > maxR * maxR) {
    return { hit: false, impactSpeed: 0 };
  }

  const sinA = Math.sin(a.heading);
  const cosA = Math.cos(a.heading);
  const aRX = cosA;
  const aRZ = -sinA;
  const aFX = sinA;
  const aFZ = cosA;

  const sinB = Math.sin(b.heading);
  const cosB = Math.cos(b.heading);
  const bRX = cosB;
  const bRZ = -sinB;
  const bFX = sinB;
  const bFZ = cosB;

  const axes: Array<[number, number]> = [
    [aRX, aRZ],
    [aFX, aFZ],
    [bRX, bRZ],
    [bFX, bFZ],
  ];

  let minOverlap = Infinity;
  let mtvX = 0;
  let mtvZ = 0;

  for (const [ax, az] of axes) {
    const centerDist = dx * ax + dz * az;
    const projA = Math.abs(aRX * ax + aRZ * az) * aHalfW + Math.abs(aFX * ax + aFZ * az) * aHalfL;
    const projB = Math.abs(bRX * ax + bRZ * az) * bHalfW + Math.abs(bFX * ax + bFZ * az) * bHalfL;
    const overlap = projA + projB - Math.abs(centerDist);
    if (overlap <= 0) {
      return { hit: false, impactSpeed: 0 };
    }
    if (overlap < minOverlap) {
      minOverlap = overlap;
      const sign = centerDist >= 0 ? 1 : -1;
      mtvX = ax * sign;
      mtvZ = az * sign;
    }
  }

  // Mass-weighted positional separation (so nothing passes through!)
  const invMassA = 1 / a.spec.mass;
  const invMassB = 1 / b.spec.mass;
  const totalInvMass = invMassA + invMassB;
  const ratioA = invMassA / totalInvMass;
  const ratioB = invMassB / totalInvMass;

  a.x -= mtvX * minOverlap * ratioA;
  a.z -= mtvZ * minOverlap * ratioA;
  b.x += mtvX * minOverlap * ratioB;
  b.z += mtvZ * minOverlap * ratioB;

  // World-space velocities of both vehicles
  const vAx = aFX * a.speed + aRX * a.lateralVel;
  const vAz = aFZ * a.speed + aRZ * a.lateralVel;
  const vBx = bFX * b.speed + bRX * b.lateralVel;
  const vBz = bFZ * b.speed + bRZ * b.lateralVel;

  const relVx = vBx - vAx;
  const relVz = vBz - vAz;
  const velAlongNormal = relVx * mtvX + relVz * mtvZ;

  // Separating already?
  if (velAlongNormal > 0) {
    return { hit: true, impactSpeed: 0 };
  }

  const restitution = 0.35;
  const j = (-(1 + restitution) * velAlongNormal) / totalInvMass;
  const impX = j * mtvX;
  const impZ = j * mtvZ;

  const newVAx = vAx - impX * invMassA;
  const newVAz = vAz - impZ * invMassA;
  const newVBx = vBx + impX * invMassB;
  const newVBz = vBz + impZ * invMassB;

  a.speed = newVAx * aFX + newVAz * aFZ;
  a.lateralVel = newVAx * aRX + newVAz * aRZ;
  b.speed = newVBx * bFX + newVBz * bFZ;
  b.lateralVel = newVBx * bRX + newVBz * bRZ;

  // Subtle glancing angular spin
  const impactSpeed = Math.abs(velAlongNormal);
  if (impactSpeed > 4) {
    const torqueSign = (aFX * mtvZ - aFZ * mtvX) >= 0 ? 1 : -1;
    a.angularVel += torqueSign * Math.min(2.4, impactSpeed * 0.08);
    b.angularVel -= torqueSign * Math.min(2.4, impactSpeed * 0.08);
  }

  return { hit: true, impactSpeed };
}

// Resolve a circle (on-foot player, ped, or projectile) against a vehicle OBB
export function resolveCircleVsVehicleOBB(
  cx: number,
  cz: number,
  radius: number,
  v: VehicleState,
): { x: number; z: number; hit: boolean } {
  const halfW = v.spec.width * 0.5;
  const halfL = v.spec.length * 0.5;
  const maxR = Math.hypot(halfW, halfL) + radius;
  const dx = cx - v.x;
  const dz = cz - v.z;
  if (dx * dx + dz * dz > maxR * maxR) {
    return { x: cx, z: cz, hit: false };
  }

  const sinH = Math.sin(v.heading);
  const cosH = Math.cos(v.heading);
  const rX = cosH;
  const rZ = -sinH;
  const fX = sinH;
  const fZ = cosH;

  const localR = dx * rX + dz * rZ;
  const localF = dx * fX + dz * fZ;

  const clampedR = Math.max(-halfW, Math.min(halfW, localR));
  const clampedF = Math.max(-halfL, Math.min(halfL, localF));

  const diffR = localR - clampedR;
  const diffF = localF - clampedF;
  const distSq = diffR * diffR + diffF * diffF;

  if (distSq >= radius * radius) {
    return { x: cx, z: cz, hit: false };
  }

  let pushR = 0;
  let pushF = 0;
  if (distSq > 1e-6) {
    const dist = Math.sqrt(distSq);
    const pen = radius - dist;
    pushR = (diffR / dist) * pen;
    pushF = (diffF / dist) * pen;
  } else {
    const dSide = halfW - Math.abs(localR);
    const dEnd = halfL - Math.abs(localF);
    if (dSide < dEnd) {
      pushR = (localR >= 0 ? 1 : -1) * (dSide + radius);
    } else {
      pushF = (localF >= 0 ? 1 : -1) * (dEnd + radius);
    }
  }

  return {
    x: cx + rX * pushR + fX * pushF,
    z: cz + rZ * pushR + fZ * pushF,
    hit: true,
  };
}

export interface VehicleInput {
  throttle: number; // -1..1
  steer: number; // -1..1
  handbrake: boolean;
}

export function stepVehiclePhysics(
  v: VehicleState,
  input: VehicleInput,
  dt: number,
  buildings: BuildingCollider[],
  props: PropCollider[] = [],
): { crashed: boolean; speedMph: number } {
  const { spec } = v;
  const clampedDt = Math.min(dt, 0.05);

  if (v.destroyed) {
    v.speed *= Math.max(0, 1 - 4.0 * clampedDt);
    v.lateralVel *= Math.max(0, 1 - 6.0 * clampedDt);
    v.angularVel *= Math.max(0, 1 - 5.0 * clampedDt);
    return { crashed: false, speedMph: 0 };
  }

  // Smooth steering curve with speed-sensitive attenuation
  const speedRatio = Math.min(1, Math.abs(v.speed) / spec.maxSpeed);
  const steerSensitivity = 1 - speedRatio * 0.42;
  const targetSteer = input.steer * 0.54 * steerSensitivity;
  v.steerAngle += (targetSteer - v.steerAngle) * Math.min(1, 12 * clampedDt);

  // Slope gravity resistance along vehicle heading
  const slope = terrainSlopeAt(v.x, v.z, v.heading);
  const slopeAccel = -Math.sin(slope.pitch) * 9.5;
  v.pitchAngle += (slope.pitch - v.pitchAngle) * Math.min(1, 10 * clampedDt);
  v.rollAngle += (slope.roll - v.rollAngle) * Math.min(1, 10 * clampedDt);

  // Longitudinal acceleration, braking & drag
  if (input.handbrake) {
    v.speed *= Math.max(0, 1 - 3.4 * clampedDt);
  } else if (input.throttle > 0) {
    v.speed += (spec.accel * input.throttle + slopeAccel) * clampedDt;
  } else if (input.throttle < 0) {
    if (v.speed > 1.5) {
      v.speed -= spec.accel * 2.1 * clampedDt;
    } else {
      v.speed += (spec.accel * 0.58 * input.throttle + slopeAccel) * clampedDt;
    }
  } else {
    v.speed += slopeAccel * 0.6 * clampedDt;
    v.speed *= Math.max(0, 1 - 1.15 * clampedDt);
  }

  v.speed = Math.max(-spec.maxSpeed * 0.35, Math.min(spec.maxSpeed, v.speed));

  // Steering yaw + residual impact angular velocity decay
  const moveFactor = Math.min(1, Math.abs(v.speed) / 3.2);
  const dirSign = v.speed >= -0.1 ? 1 : -1;
  const yawRate = input.steer * spec.turnSpeed * moveFactor * dirSign * (input.handbrake ? 1.38 : 1.0);
  v.heading += (yawRate + v.angularVel) * clampedDt;
  v.angularVel *= Math.max(0, 1 - 5.5 * clampedDt);

  // Lateral tire slip & progressive grip
  const targetLateral = input.handbrake
    ? -input.steer * Math.abs(v.speed) * 0.34
    : -input.steer * Math.abs(v.speed) * 0.085;
  v.lateralVel += (targetLateral - v.lateralVel) * Math.min(1, spec.grip * clampedDt);
  v.drifting = (input.handbrake && Math.abs(v.speed) > 9) || Math.abs(v.lateralVel) > 4.0;

  const sinH = Math.sin(v.heading);
  const cosH = Math.cos(v.heading);
  const rightX = cosH;
  const rightZ = -sinH;

  const vx = sinH * v.speed + rightX * v.lateralVel;
  const vz = cosH * v.speed + rightZ * v.lateralVel;
  const nextX = v.x + vx * clampedDt;
  const nextZ = v.z + vz * clampedDt;

  const col = resolveVehicleOBBvsBuildings(
    nextX,
    nextZ,
    v.heading,
    spec.width * 0.48,
    spec.length * 0.48,
    buildings,
    props,
  );

  let crashed = false;
  if (col.hit) {
    // Project velocity against wall normal: slide smoothly on glancing hits, bounce on head-on impacts!
    const vn = vx * col.normalX + vz * col.normalZ;
    if (vn < 0) {
      const impactMag = Math.abs(vn);
      const tx = -col.normalZ;
      const tz = col.normalX;
      const vt = vx * tx + vz * tz;

      const bounce = impactMag > 9 ? 0.28 : 0.05;
      const newVx = tx * vt * 0.92 + col.normalX * (-vn * bounce);
      const newVz = tz * vt * 0.92 + col.normalZ * (-vn * bounce);

      v.speed = newVx * sinH + newVz * cosH;
      v.lateralVel = newVx * rightX + newVz * rightZ;

      if (impactMag > 8) {
        crashed = true;
        v.health = Math.max(0, v.health - Math.round((impactMag - 6) * 1.4));
      }
    }
  }

  v.x = col.x;
  v.z = col.z;
  v.wheelSpin += (v.speed * clampedDt) / 0.35;

  const speedMph = Math.round(Math.abs(v.speed) * 2.237);
  return { crashed, speedMph };
}

export function stepWantedSystem(
  wantedHeat: number,
  wantedLevel: number,
  policeInSight: boolean,
  dt: number,
): { wantedHeat: number; wantedLevel: number; cooldownProgress: number } {
  let heat = wantedHeat;
  if (wantedLevel > 0 && !policeInSight) {
    heat = Math.max(0, heat - dt * 4.5);
  }
  const nextLevel =
    heat <= 0
      ? 0
      : heat < 22
        ? 1
        : heat < 45
          ? 2
          : heat < 68
            ? 3
            : heat < 88
              ? 4
              : 5;

  const cooldownProgress = nextLevel > 0 && !policeInSight ? 1 - (heat % 22) / 22 : 0;
  return {
    wantedHeat: heat,
    wantedLevel: nextLevel,
    cooldownProgress: Math.max(0, Math.min(1, cooldownProgress)),
  };
}

export function speedToGear(speedMph: number, reverse: boolean): string {
  if (reverse) return 'R';
  if (speedMph < 2) return 'N';
  if (speedMph < 22) return '1';
  if (speedMph < 44) return '2';
  if (speedMph < 70) return '3';
  if (speedMph < 96) return '4';
  return '5';
}

export function computeJoystickVector(
  dx: number,
  dy: number,
  maxRadius: number,
  deadzone = 0.14,
): { x: number; y: number; clampedDx: number; clampedDy: number; magnitude: number } {
  if (maxRadius <= 0) {
    return { x: 0, y: 0, clampedDx: 0, clampedDy: 0, magnitude: 0 };
  }
  const dist = Math.hypot(dx, dy);
  if (dist < 1e-6) {
    return { x: 0, y: 0, clampedDx: 0, clampedDy: 0, magnitude: 0 };
  }
  const clampedDist = Math.min(dist, maxRadius);
  const clampedDx = (dx / dist) * clampedDist;
  const clampedDy = (dy / dist) * clampedDist;
  const normMag = clampedDist / maxRadius;
  if (normMag <= deadzone) {
    return { x: 0, y: 0, clampedDx, clampedDy, magnitude: 0 };
  }
  const scaledMag = (normMag - deadzone) / (1 - deadzone);
  return {
    x: (dx / dist) * scaledMag || 0,
    y: (-dy / dist) * scaledMag || 0,
    clampedDx: clampedDx || 0,
    clampedDy: clampedDy || 0,
    magnitude: scaledMag,
  };
}

export function computeCameraRelativeMoveAngle(
  camYaw: number,
  forwardInput: number,
  strafeInput: number,
): number {
  return camYaw + Math.atan2(-strafeInput, forwardInput);
}

export function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * (1 - Math.exp(-lambda * Math.min(dt, 0.05)));
}
