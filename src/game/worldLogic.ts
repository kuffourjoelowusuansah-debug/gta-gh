import { issModuleAt } from './issModel';
import { LANDMARKS } from './landmarks';
import { CANYONS, PEAKS, VALLEYS, biomeAt, carvedCentre, reliefFor, toCarved, type CarvedLine } from './biomes';
import { countryAt } from './borders';
import type {
  BuildingCollider,
  CityTeleportTarget,
  CollectibleItem,
  PropCollider,
  RoadSegment,
  StuntRamp,
  VehicleKind,
  VehicleSpec,
  VehicleState,
  WeaponId,
  WeaponSpec,
  WorldRealm,
} from './types';
import {
  CITY_FOOTPRINT_HALF,
  CORE_DISTRICTS,
  CORE_WORLD_BOXES,
  GHANA_TOWN_IDS,
  HOME_REGION_BOX,
  PLACED_GEO_CITIES,
  coreDistrictAtSource,
  isOverLand,
  landFactorAt,
  relocateCorePoint,
  toCoreSource,
} from './earthGeo';
import { AIRPORT_SITES, CITY_PLANS, NETWORK_ROADS, highwayRoute } from './roadNet';
import type { CityCulture } from './earthGeo';

// Open World Coordinate System (meters)
//   X: West (-) to East (+), Z: North (-) to South (+)
//   One true-scale map of the whole planet (earthGeo.ts): Accra Central is the origin and
//   every city, in Ghana or abroad, sits at its real latitude/longitude, joined by a
//   generated highway network. Hand-authored content for the Kumasi, Tamale and Takoradi
//   districts is written in authoring coordinates and moved there by relocateCorePoint().

interface SatelliteCitySeed {
  id: string;
  name: string;
  country?: string;
  region: string;
  biome: CityTeleportTarget['biome'];
  color: string;
  x: number;
  z: number;
  description: string;
  isSpaceport?: boolean;
  isTown?: boolean;
  culture?: CityCulture;
  tier?: 1 | 2 | 3;
}

const SATELLITE_CITY_SEEDS: SatelliteCitySeed[] = [
  // Southern Coast & Greater Accra Metro (14)
  { id: 'kasoa', name: 'Kasoa', region: 'Central · Metro', biome: 'coast', color: '#38bdf8', x: -1200, z: 1000, description: 'Bustling western gateway markets, estates & community churches.' },
  { id: 'winneba', name: 'Winneba', region: 'Central · Coast', biome: 'coast', color: '#0ea5e9', x: -2300, z: 2000, description: 'Coastal fishing quarters, university hills & parish chapels.' },
  { id: 'cape-coast', name: 'Cape Coast', region: 'Central · Capital', biome: 'coast', color: '#0284c7', x: -3400, z: 3200, description: 'Historic seaside avenues, castles, cathedrals & residential ridges.' },
  { id: 'elmina', name: 'Elmina', region: 'Central · Harbour', biome: 'coast', color: '#06b6d4', x: -4500, z: 3200, description: 'Atlantic harbourfront homes, bay markets & twin-tower church.' },
  { id: 'mankessim', name: 'Mankessim', region: 'Central · Market', biome: 'coast', color: '#f59e0b', x: -2300, z: 3200, description: 'Major coastal junction hub packed with shops, homes & buses.' },
  { id: 'saltpond', name: 'Saltpond', region: 'Central · Coast', biome: 'coast', color: '#38bdf8', x: -3400, z: 4400, description: 'Breezy Atlantic streets, colonial bungalows & chapel square.' },
  { id: 'axim', name: 'Axim', region: 'Western · Coast', biome: 'coast', color: '#14b8a6', x: -5600, z: 4400, description: 'Lush palm coastline neighborhoods & maritime trading depot.' },
  { id: 'tarkwa', name: 'Tarkwa', region: 'Western · Mining', biome: 'coast', color: '#eab308', x: -4500, z: 2000, description: 'Goldfield boomtown with banks, crew houses & hilltop parish.' },
  { id: 'prestea', name: 'Prestea', region: 'Western · Goldfields', biome: 'coast', color: '#d97706', x: -5600, z: 2000, description: 'Rainforest mining blocks, markets & community residences.' },
  { id: 'madina', name: 'Madina', region: 'Greater Accra · North', biome: 'coast', color: '#fb7185', x: 1200, z: -1000, description: 'Dense northern Accra market grid, chapels & apartment homes.' },
  { id: 'east-legon', name: 'East Legon', region: 'Greater Accra · Estates', biome: 'coast', color: '#f43f5e', x: 1200, z: 1000, description: 'Tree-lined villas, restaurants, banks & modern cathedrals.' },
  { id: 'dansoman', name: 'Dansoman', region: 'Greater Accra · West', biome: 'coast', color: '#fb923c', x: -1200, z: 2000, description: 'Sprawling family estates, corner markets & lively avenues.' },
  { id: 'spintex', name: 'Spintex', region: 'Greater Accra · Commerce', biome: 'coast', color: '#22c55e', x: 2300, z: 1000, description: 'Commercial showrooms, residential terraces & highway eateries.' },
  { id: 'prampram', name: 'Prampram', region: 'Greater Accra · Beach', biome: 'coast', color: '#2dd4bf', x: 3400, z: 2000, description: 'Sunlit seaside homes, coastal chapels & ocean boulevard.' },

  // Volta & Eastern Ridge (12)
  { id: 'ada-foah', name: 'Ada Foah', region: 'Greater Accra · Estuary', biome: 'volta', color: '#14b8a6', x: 4500, z: 2000, description: 'Volta estuary palm avenues, river lodges & island parish.' },
  { id: 'sogakope', name: 'Sogakope', region: 'Volta · Crossing', biome: 'volta', color: '#10b981', x: 3400, z: 1000, description: 'Volta riverside resorts, chop bars & bustling crossing square.' },
  { id: 'keta', name: 'Keta', region: 'Volta · Lagoon', biome: 'volta', color: '#06b6d4', x: 5600, z: 2000, description: 'Lagoonfront residences, cathedral spires & fort plazas.' },
  { id: 'akatsi', name: 'Akatsi', region: 'Volta · South', biome: 'volta', color: '#22c55e', x: 4500, z: 1000, description: 'Southern Volta market town lined with homes & chapels.' },
  { id: 'aflao', name: 'Aflao', region: 'Volta · Border', biome: 'volta', color: '#eab308', x: 5600, z: 1000, description: 'Eastern border trade metropolis, customs depot & busy plazas.' },
  { id: 'ho', name: 'Ho', region: 'Volta · Capital', biome: 'volta', color: '#10b981', x: 3400, z: -1000, description: 'Oxygen City nestled against mountain slopes with churches & banks.' },
  { id: 'hohoe', name: 'Hohoe', region: 'Volta · Highlands', biome: 'volta', color: '#059669', x: 4500, z: -2000, description: 'Highland forest town near scenic cascades, homes & schools.' },
  { id: 'kpando', name: 'Kpando', region: 'Volta · Lakefront', biome: 'volta', color: '#0d9488', x: 2300, z: -2000, description: 'Volta Lake hillside town with cozy houses & ridge church.' },
  { id: 'akosombo', name: 'Akosombo', region: 'Eastern · Dam Ridge', biome: 'volta', color: '#0ea5e9', x: 1200, z: -2000, description: 'Hydroelectric gorge overlooks, terraced estates & chapel.' },
  { id: 'koforidua', name: 'Koforidua', region: 'Eastern · Capital', biome: 'volta', color: '#16a34a', x: -1200, z: -1000, description: 'Bead-market capital surrounded by emerald hills & churches.' },
  { id: 'nkawkaw', name: 'Nkawkaw', region: 'Eastern · Scarp', biome: 'volta', color: '#84cc16', x: -2300, z: -1000, description: 'Kwahu escarpment corridor town full of restaurants & homes.' },
  { id: 'mpraeso', name: 'Mpraeso', region: 'Eastern · Kwahu', biome: 'volta', color: '#65a30d', x: -1200, z: -2000, description: 'Cool mountain-crest town with villas, churches & lodges.' },

  // Ashanti, Bono & Forest Belt (12)
  { id: 'obuasi', name: 'Obuasi', region: 'Ashanti · Gold City', biome: 'forest', color: '#f59e0b', x: -3400, z: 1000, description: 'Famous gold-mining metropolis with fortified banks & estates.' },
  { id: 'ejisu', name: 'Ejisu', region: 'Ashanti · Heritage', biome: 'forest', color: '#16a34a', x: -2300, z: 0, description: 'Historic Ashanti corridor town with bustling market & homes.' },
  { id: 'konongo', name: 'Konongo', region: 'Ashanti · East', biome: 'forest', color: '#22c55e', x: -1200, z: 0, description: 'Highway transit town along the Kumasi-Accra trunk road.' },
  { id: 'mampong', name: 'Mampong', region: 'Ashanti · Scarp', biome: 'forest', color: '#15803d', x: -2300, z: -2000, description: 'Lush scarp ridge town with stone churches & leafy neighborhoods.' },
  { id: 'bekwai', name: 'Bekwai', region: 'Ashanti · South', biome: 'forest', color: '#4ade80', x: -4500, z: 1000, description: 'Quiet forest crossroads town rich with family houses & diners.' },
  { id: 'dunkwa', name: 'Dunkwa-on-Offin', region: 'Central · River', biome: 'forest', color: '#ca8a04', x: -3400, z: 2000, description: 'Offin river commercial depot, houses & parish cathedral.' },
  { id: 'sefwi-wiawso', name: 'Sefwi Wiawso', region: 'Western North · Hills', biome: 'forest', color: '#16a34a', x: -5600, z: 1000, description: 'Hilltop cocoa capital towering above emerald forest roads.' },
  { id: 'goaso', name: 'Goaso', region: 'Ahafo · Capital', biome: 'forest', color: '#059669', x: -5600, z: 0, description: 'Ahafo timber & cocoa crossroads with lively residential blocks.' },
  { id: 'sunyani', name: 'Sunyani', region: 'Bono · Capital', biome: 'forest', color: '#10b981', x: -4500, z: -1000, description: 'Clean boulevard city of palms, civic towers & community churches.' },
  { id: 'berekum', name: 'Berekum', region: 'Bono · West', biome: 'forest', color: '#22c55e', x: -5600, z: -1000, description: 'Western Bono town known for vibrant markets & neighborhood homes.' },
  { id: 'techiman', name: 'Techiman', region: 'Bono East · Crossroads', biome: 'forest', color: '#f97316', x: -3400, z: -2000, description: 'Central Ghana mega-market & regional highway interchange.' },
  { id: 'wenchi', name: 'Wenchi', region: 'Bono · North', biome: 'forest', color: '#84cc16', x: -4500, z: -2000, description: 'Northern forest border town lined with red-roof homes & church.' },

  // Northern & Upper Savanna (12)
  { id: 'kintampo', name: 'Kintampo', region: 'Bono East · Falls', biome: 'savanna', color: '#f59e0b', x: -2300, z: -3200, description: 'Heart-of-Ghana plateau hub with highway diners & lodges.' },
  { id: 'damongo', name: 'Damongo', region: 'Savannah · Capital', biome: 'savanna', color: '#ea580c', x: -3400, z: -3200, description: 'Gateway to Mole savanna plains, red-earth homes & parish church.' },
  { id: 'bole', name: 'Bole', region: 'Savannah · West', biome: 'savanna', color: '#d97706', x: -5600, z: -3200, description: 'Western savanna frontier outpost with mosques, homes & markets.' },
  { id: 'salaga', name: 'Salaga', region: 'Savannah · East', biome: 'savanna', color: '#b45309', x: 1200, z: -3200, description: 'Historic caravan crossroads with baobab plazas & clay villas.' },
  { id: 'yendi', name: 'Yendi', region: 'Northern · East', biome: 'savanna', color: '#f97316', x: 3400, z: -3200, description: 'Royal Dagbon city of palace grounds, churches & market stalls.' },
  { id: 'bimbilla', name: 'Bimbilla', region: 'Northern · Nanumba', biome: 'savanna', color: '#eab308', x: 4500, z: -3200, description: 'Eastern savanna farming hub with spacious residential compounds.' },
  { id: 'dambai', name: 'Dambai', region: 'Oti · Capital', biome: 'savanna', color: '#f59e0b', x: 2300, z: -3200, description: 'Oti riverside capital with ferry plaza, houses & chapels.' },
  { id: 'wa', name: 'Wa', region: 'Upper West · Capital', biome: 'savanna', color: '#dc2626', x: -5600, z: -4400, description: 'Upper West capital blending mud-brick palaces, banks & churches.' },
  { id: 'tumu', name: 'Tumu', region: 'Upper West · North', biome: 'savanna', color: '#f97316', x: -3400, z: -5600, description: 'Far-north savanna crossroads town surrounded by baobab groves.' },
  { id: 'bolgatanga', name: 'Bolgatanga', region: 'Upper East · Capital', biome: 'savanna', color: '#ef4444', x: 1200, z: -4400, description: 'Red-granite savanna hub famous for crafts, churches & markets.' },
  { id: 'navrongo', name: 'Navrongo', region: 'Upper East · Plains', biome: 'savanna', color: '#f59e0b', x: -1200, z: -4400, description: 'Historic mud-earth cathedral city on the northern plains.' },
  { id: 'bawku', name: 'Bawku', region: 'Upper East · Frontier', biome: 'savanna', color: '#e11d48', x: 4500, z: -5600, description: 'Northeastern border trade town bustling with markets & patrols.' },
];

// Ghana's towns take their real position from earthGeo.ts (the x/z above are ignored).
const PLACED_BY_ID = new Map(PLACED_GEO_CITIES.map((c) => [c.id, c]));
const SATELLITE_CITIES: SatelliteCitySeed[] = SATELLITE_CITY_SEEDS.map((c) => {
  const placed = PLACED_BY_ID.get(c.id);
  return placed ? { ...c, x: placed.x, z: placed.z, culture: 'west-africa', tier: 1 } : c;
});

// International cities placed from their real latitude/longitude (earthGeo.ts)
const CULTURE_LABEL: Record<CityCulture, string> = {
  'west-africa': 'West Africa',
  'north-africa': 'North Africa',
  'east-africa': 'Central & East Africa',
  'southern-africa': 'Southern Africa',
  europe: 'Europe',
  'north-america': 'North America',
  'latin-america': 'Latin America',
  'middle-east': 'Middle East & Central Asia',
  'south-asia': 'South Asia',
  'east-asia': 'East Asia',
  'southeast-asia': 'Southeast Asia',
  oceania: 'Oceania',
};

const INTERNATIONAL_CITIES: SatelliteCitySeed[] = PLACED_GEO_CITIES.filter((c) => !GHANA_TOWN_IDS.has(c.id)).map((c) => ({
  id: c.id,
  name: c.name,
  country: c.country,
  region: `${c.country} · ${CULTURE_LABEL[c.culture]}`,
  biome: c.biome,
  color: c.color,
  x: c.x,
  z: c.z,
  description: c.description,
  isSpaceport: c.isSpaceport,
  isTown: c.isTown,
  culture: c.culture,
  tier: c.tier,
}));

export const ALL_SATELLITE_CITIES: SatelliteCitySeed[] = [...SATELLITE_CITIES, ...INTERNATIONAL_CITIES];

/** Playable Earth extent: every placed city plus a margin of open country around the edge. */
export const WORLD_BOUNDS = (() => {
  let minX = -6500;
  let maxX = 6500;
  let minZ = -6500;
  let maxZ = 6500;
  for (const c of INTERNATIONAL_CITIES) {
    minX = Math.min(minX, c.x);
    maxX = Math.max(maxX, c.x);
    minZ = Math.min(minZ, c.z);
    maxZ = Math.max(maxZ, c.z);
  }
  const pad = 1800;
  return {
    minX: Math.floor((minX - pad) / 100) * 100,
    maxX: Math.ceil((maxX + pad) / 100) * 100,
    minZ: Math.floor((minZ - pad) / 100) * 100,
    maxZ: Math.ceil((maxZ + pad) / 100) * 100,
  };
})();

// Coarse bucket grid so per-vertex terrain queries only look at nearby cities.
const CITY_CELL = 1000;
const cityCells = new Map<string, SatelliteCitySeed[]>();
for (const c of ALL_SATELLITE_CITIES) {
  const cx0 = Math.floor((c.x - CITY_FOOTPRINT_HALF) / CITY_CELL);
  const cx1 = Math.floor((c.x + CITY_FOOTPRINT_HALF) / CITY_CELL);
  const cz0 = Math.floor((c.z - CITY_FOOTPRINT_HALF) / CITY_CELL);
  const cz1 = Math.floor((c.z + CITY_FOOTPRINT_HALF) / CITY_CELL);
  for (let ix = cx0; ix <= cx1; ix++) {
    for (let iz = cz0; iz <= cz1; iz++) {
      const k = `${ix},${iz}`;
      const list = cityCells.get(k);
      if (list) list.push(c);
      else cityCells.set(k, [c]);
    }
  }
}

/** Architecture / population culture of the closest city (Ghana's home region is West African). */
export function nearestCityCulture(x: number, z: number): CityCulture {
  if (toCoreSource(x, z)) return 'west-africa';
  let best: SatelliteCitySeed | null = null;
  let bestD = Infinity;
  for (const c of ALL_SATELLITE_CITIES) {
    const d = (c.x - x) ** 2 + (c.z - z) ** 2;
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return best?.culture ?? 'west-africa';
}

/** The satellite / world city whose block (±CITY_FOOTPRINT_HALF) contains this point, if any. */
export function cityBlockAt(x: number, z: number, halfSize = CITY_FOOTPRINT_HALF): SatelliteCitySeed | null {
  const list = cityCells.get(`${Math.floor(x / CITY_CELL)},${Math.floor(z / CITY_CELL)}`);
  if (!list) return null;
  for (const c of list) {
    if (Math.abs(x - c.x) <= halfSize && Math.abs(z - c.z) <= halfSize) return c;
  }
  return null;
}

const AUTHORED_WORLD_CITIES: CityTeleportTarget[] = [
  { id: 'accra', name: 'Accra Central', country: 'Ghana', region: 'Greater Accra · Capital', biome: 'coast', color: '#f59e0b', x: 8, z: 8, heading: -0.4, description: 'Osu Oxford St, Makola Market, Black Star Sq & residential suburbs' },
  { id: 'kumasi', name: 'Kumasi', country: 'Ghana', region: 'Ashanti · Capital', biome: 'forest', color: '#eab308', x: -320, z: 16, heading: 0, description: 'Adum, Kejetia Mega-Market, Manhyia & leafy suburbs' },
  { id: 'tamale', name: 'Tamale', country: 'Ghana', region: 'Northern · Capital', biome: 'savanna', color: '#f97316', x: 12, z: -428, heading: Math.PI, description: 'Northern Savanna Metropolis, Central Mosque & Jubilee Park' },
  { id: 'takoradi', name: 'Takoradi', country: 'Ghana', region: 'Western · Harbour', biome: 'coast', color: '#06b6d4', x: -332, z: 352, heading: Math.PI / 2, description: 'Western Rail, Market Circle, Harbour & oil depot avenues' },
  { id: 'tema', name: 'Tema', country: 'Ghana', region: 'Greater Accra · Port', biome: 'coast', color: '#3b82f6', x: 372, z: 292, heading: 0, description: 'Industrial & Container City along the Atlantic motorway' },
  { id: 'aburi', name: 'Aburi Highlands', country: 'Ghana', region: 'Eastern · Mountains', biome: 'volta', color: '#10b981', x: 372, z: -252, heading: 0, description: 'Akuapem Mountain Ridge, Botanical Gardens & Adomi Bridge' },
  ...ALL_SATELLITE_CITIES.map((c) => ({
    id: c.id,
    name: c.name,
    country: c.country ?? 'Ghana',
    region: c.region,
    biome: c.biome,
    color: c.color,
    x: c.x,
    z: c.z,
    heading: 0,
    description: c.description,
    isSpaceport: c.isSpaceport,
    isTown: c.isTown,
    tier: c.tier,
  })),
  {
    id: 'manhyia',
    name: 'Manhyia',
    country: 'Ghana',
    region: 'Ashanti · Royal Palace',
    biome: 'forest',
    color: '#f59e0b',
    x: -410,
    z: -90,
    heading: -Math.PI / 2,
    description: 'Manhyia Heritage Hall, St. Cyprian Cathedral & Kejetia North',
  },
  {
    id: 'kotoka-airport',
    name: 'Kotoka Int. Airport',
    country: 'Ghana',
    region: 'Greater Accra · Aviation',
    biome: 'coast',
    color: '#38bdf8',
    x: 480,
    z: -35,
    heading: 0,
    description: 'Open International Terminal 3, Wide Runway 03/21, Skyhawks & Skybus Jets',
  },
  {
    id: 'kotoka-spaceport',
    name: 'Black Star Spaceport',
    country: 'Ghana',
    region: 'Greater Accra · Orbital Launchpad',
    biome: 'coast',
    color: '#60a5fa',
    x: 560,
    z: -245,
    heading: 0,
    description: 'Board the Black Star Orbital Rocket here to launch to the ISS or the Moon!',
    isSpaceport: true,
  },
  {
    id: 'kumasi-airport',
    name: 'Kumasi Airport',
    country: 'Ghana',
    region: 'Ashanti · Aviation',
    biome: 'forest',
    color: '#38bdf8',
    x: -560,
    z: 140,
    heading: 0,
    description: 'Ashanti Regional Terminal, Open Runway & Skyhawk Fleet',
  },
  {
    id: 'tamale-airport',
    name: 'Tamale Int. Airport',
    country: 'Ghana',
    region: 'Northern · Aviation',
    biome: 'savanna',
    color: '#38bdf8',
    x: -260,
    z: -560,
    heading: 0,
    description: 'Northern International Runway, Open Apron & Jetliners',
  },
  {
    id: 'volta-marina',
    name: 'Volta Boat Marina',
    country: 'Ghana',
    region: 'Volta · Harbor & River',
    biome: 'volta',
    color: '#06b6d4',
    x: 220,
    z: -30,
    heading: Math.PI / 2,
    description: 'Volta River Pier, Docked Speedboats, Black Star Ferries & Open Water Swimming',
  },
];

/** Every travel destination on Earth; hand-built districts are moved to their real place. */
export const WORLD_CITIES: CityTeleportTarget[] = AUTHORED_WORLD_CITIES.map((c) => ({ ...c, ...relocateCorePoint(c.x, c.z) }));

export const GHANA_CITIES: CityTeleportTarget[] = WORLD_CITIES;

export const WEAPON_ORDER: WeaponId[] = ['fists', 'pistol', 'smg', 'shotgun', 'rifle', 'bomb'];

export const WEAPON_SPECS: Record<WeaponId, WeaponSpec> = {
  fists: {
    id: 'fists',
    name: 'Fists',
    damage: 34,
    fireInterval: 0.32,
    range: 3.0,
    pellets: 1,
    spread: 0,
    projectileSpeed: 0,
    isMelee: true,
  },
  pistol: {
    id: 'pistol',
    name: '9mm Tactical Pistol',
    damage: 36,
    fireInterval: 0.24,
    range: 88,
    pellets: 1,
    spread: 0.016,
    projectileSpeed: 108,
    isMelee: false,
  },
  smg: {
    id: 'smg',
    name: 'Vector Micro SMG',
    damage: 20,
    fireInterval: 0.082,
    range: 78,
    pellets: 1,
    spread: 0.044,
    projectileSpeed: 104,
    isMelee: false,
  },
  shotgun: {
    id: 'shotgun',
    name: 'Breacher Shotgun',
    damage: 24,
    fireInterval: 0.62,
    range: 52,
    pellets: 6,
    spread: 0.105,
    projectileSpeed: 94,
    isMelee: false,
  },
  rifle: {
    id: 'rifle',
    name: 'Apex Carbine Rifle',
    damage: 30,
    fireInterval: 0.11,
    range: 118,
    pellets: 1,
    spread: 0.02,
    projectileSpeed: 128,
    isMelee: false,
  },
  bomb: {
    id: 'bomb',
    name: 'C4 Demolition Bomb',
    damage: 350,
    fireInterval: 1.2,
    range: 160,
    pellets: 1,
    spread: 0,
    projectileSpeed: 55,
    isMelee: false,
  },
};

export const VEHICLE_SPECS: Record<VehicleKind, VehicleSpec> = {
  banshee: {
    kind: 'banshee',
    name: 'Phantom V8 Roadster',
    bodyColor: 0xe11d48,
    accentColor: 0x181c24,
    maxSpeed: 38,
    accel: 10.5,
    turnSpeed: 2.6,
    grip: 7.6,
    length: 4.5,
    width: 1.98,
    height: 1.24,
    mass: 1360,
  },
  cheetah: {
    kind: 'cheetah',
    name: 'Vortex GT Supercar',
    bodyColor: 0xf59e0b,
    accentColor: 0x111827,
    maxSpeed: 42,
    accel: 11.5,
    turnSpeed: 2.8,
    grip: 8.4,
    length: 4.6,
    width: 2.04,
    height: 1.16,
    mass: 1280,
  },
  cruiser: {
    kind: 'cruiser',
    name: 'Ranger 4x4 SUV',
    bodyColor: 0x059669,
    accentColor: 0x1f2937,
    maxSpeed: 31,
    accel: 8,
    turnSpeed: 2.25,
    grip: 7.0,
    length: 4.85,
    width: 2.12,
    height: 1.66,
    mass: 2280,
  },
  interceptor: {
    kind: 'interceptor',
    name: 'Police Patrol Car',
    bodyColor: 0x1e3a8a,
    accentColor: 0xf8fafc,
    maxSpeed: 40,
    accel: 10.5,
    turnSpeed: 2.68,
    grip: 7.8,
    length: 4.7,
    width: 2.0,
    height: 1.38,
    mass: 1750,
    isPolice: true,
  },
  airplane: {
    kind: 'airplane',
    name: 'Skyhawk Propeller Plane',
    bodyColor: 0xf8fafc,
    accentColor: 0x0284c7,
    maxSpeed: 84,
    accel: 17,
    turnSpeed: 3.2,
    grip: 9.4,
    length: 7.5,
    width: 9.0,
    height: 2.6,
    mass: 1950,
    isAircraft: true,
  },
  jetliner: {
    kind: 'jetliner',
    name: 'Skybus Jetliner',
    bodyColor: 0xf8fafc,
    accentColor: 0xdc2626,
    maxSpeed: 98,
    accel: 16.5,
    turnSpeed: 2.65,
    grip: 9.0,
    length: 20,
    width: 14,
    height: 5.6,
    mass: 4800,
    isAircraft: true,
  },
  boat: {
    kind: 'boat',
    name: 'Coastal Speedboat',
    bodyColor: 0xf8fafc,
    accentColor: 0x0284c7,
    maxSpeed: 22,
    accel: 6,
    turnSpeed: 2.8,
    grip: 6.8,
    length: 5.4,
    width: 2.2,
    height: 1.4,
    mass: 1150,
    isWatercraft: true,
  },
  ship: {
    kind: 'ship',
    name: 'Harbour Ferry',
    bodyColor: 0xb91c1c,
    accentColor: 0xf8fafc,
    maxSpeed: 12,
    accel: 2.4,
    turnSpeed: 1.7,
    grip: 5.2,
    length: 10.6,
    width: 3.6,
    height: 3.4,
    mass: 6200,
    isWatercraft: true,
  },
  sedan: {
    kind: 'sedan',
    name: 'Meridian Sedan',
    bodyColor: 0x38bdf8,
    accentColor: 0xe2e8f0,
    maxSpeed: 31,
    accel: 7.5,
    turnSpeed: 2.35,
    grip: 6.9,
    length: 4.5,
    width: 1.92,
    height: 1.4,
    mass: 1520,
  },
  taxi: {
    kind: 'taxi',
    name: 'City Taxi',
    bodyColor: 0xfacc15,
    accentColor: 0x111827,
    maxSpeed: 31,
    accel: 7.6,
    turnSpeed: 2.5,
    grip: 7.1,
    length: 4.4,
    width: 1.88,
    height: 1.38,
    mass: 1420,
  },
  trotro: {
    kind: 'trotro',
    name: 'Trotro Minibus',
    bodyColor: 0xf8fafc,
    accentColor: 0xdc2626,
    maxSpeed: 25,
    accel: 5.6,
    turnSpeed: 2.05,
    grip: 6.4,
    length: 5.3,
    width: 2.1,
    height: 2.18,
    mass: 2650,
  },
  okada: {
    kind: 'okada',
    name: 'Street Bike 250',
    bodyColor: 0x22c55e,
    accentColor: 0x111827,
    maxSpeed: 28,
    accel: 7.5,
    turnSpeed: 3.4,
    grip: 8.5,
    length: 2.3,
    width: 0.88,
    height: 1.15,
    mass: 220,
    isMotorcycle: true,
  },
  superbike: {
    kind: 'superbike',
    name: 'Velocity Superbike',
    bodyColor: 0xd97706,
    accentColor: 0x18181b,
    maxSpeed: 46,
    accel: 12,
    turnSpeed: 3.6,
    grip: 9.0,
    length: 2.2,
    width: 0.84,
    height: 1.12,
    mass: 195,
    isMotorcycle: true,
  },
  rocket: {
    kind: 'rocket',
    name: 'Orbital Rocket',
    bodyColor: 0xf8fafc,
    accentColor: 0xf59e0b,
    maxSpeed: 120,
    accel: 45,
    turnSpeed: 1.4,
    grip: 8.0,
    length: 4.8,
    width: 4.8,
    height: 18.5,
    mass: 18000,
    isSpacecraft: true,
    spacecraftRole: 'rocket',
  },
  rover: {
    kind: 'rover',
    name: 'Artemis Lunar Rover',
    bodyColor: 0xf8fafc,
    accentColor: 0xf59e0b,
    maxSpeed: 38,
    accel: 24,
    turnSpeed: 2.9,
    grip: 6.4,
    length: 3.9,
    width: 2.25,
    height: 1.75,
    mass: 680,
    isSpacecraft: true,
    spacecraftRole: 'rover',
  },
  ufo: {
    kind: 'ufo',
    name: 'Xenon Alien Saucer',
    bodyColor: 0x94a3b8,
    accentColor: 0x22d3ee,
    maxSpeed: 96,
    accel: 68,
    turnSpeed: 3.5,
    grip: 10.5,
    length: 6.2,
    width: 6.2,
    height: 2.1,
    mass: 1400,
    isAircraft: true,
    isSpacecraft: true,
    spacecraftRole: 'ufo',
  },
};

// Hand-authored core roads (authoring coordinates; see splitAuthoredCoreRoads).
const AUTHORED_CORE_ROADS: RoadSegment[] = [
  // 1. North-South Ghana Spine & Accra Metro Grid
  { x1: 0, z1: -5900, x2: 0, z2: 5900, width: 15, lanes: 2, name: 'Trans-Ghana North-South Spine' },
  { x1: -80, z1: -220, x2: -80, z2: 240, width: 14, lanes: 2, name: 'Osu Oxford Street' },
  { x1: -155, z1: -220, x2: -155, z2: 240, width: 14, lanes: 2, name: 'Ring Road Central' },
  { x1: 90, z1: -220, x2: 90, z2: 240, width: 14, lanes: 2, name: 'Black Star Avenue' },
  { x1: -165, z1: -180, x2: 165, z2: -180, width: 12, lanes: 2, name: 'Cantonments Residential Ave' },
  { x1: -165, z1: 228, x2: 165, z2: 228, width: 12, lanes: 2, name: 'Labadi Beach Residential Rd' },

  // 2. East-West Trans-Ghana Highways
  { x1: -5900, z1: 0, x2: 160, z2: 0, width: 15, lanes: 2, name: 'Accra-Kumasi-Bono Highway' },
  { x1: -160, z1: -80, x2: 424, z2: -80, width: 14, lanes: 2, name: 'Adomi-Aburi-Airport Terminal Rd' },
  { x1: -160, z1: 80, x2: 160, z2: 80, width: 13, lanes: 2, name: 'Makola Market Boulevard' },
  { x1: -160, z1: 160, x2: 430, z2: 160, width: 15, lanes: 2, name: 'Accra-Tema Motorway' },

  // Airport Runways, Open Aprons & Marina Piers
  { x1: 480, z1: -290, x2: 480, z2: 200, width: 44, lanes: 2, name: 'Kotoka Int. Runway 03/21' },
  { x1: 428, z1: -40, x2: 480, z2: -40, width: 32, lanes: 2, name: 'Kotoka Open Apron Taxiway' },
  { x1: 446, z1: -95, x2: 446, z2: 115, width: 26, lanes: 2, name: 'Kotoka Terminal Gate Apron' },
  { x1: -560, z1: 80, x2: -560, z2: 430, width: 38, lanes: 2, name: 'Kumasi Airport Runway' },
  { x1: -560, z1: 120, x2: -520, z2: 120, width: 24, lanes: 2, name: 'Kumasi Airport Apron' },
  { x1: -260, z1: -700, x2: -260, z2: -320, width: 38, lanes: 2, name: 'Tamale Int. Runway' },
  { x1: -260, z1: -560, x2: -215, z2: -560, width: 24, lanes: 2, name: 'Tamale Airport Apron' },

  // 3. Kumasi Mega-City Grid (West: X in -540..-240, Z in -240..+240)
  { x1: -320, z1: -240, x2: -320, z2: 520, width: 15, lanes: 2, name: 'Adum-Takoradi Express' },
  { x1: -410, z1: -240, x2: -410, z2: 240, width: 14, lanes: 2, name: 'Kejetia Market Spine' },
  { x1: -500, z1: -240, x2: -500, z2: 240, width: 13, lanes: 2, name: 'Manhyia Palace Avenue' },
  { x1: -540, z1: -90, x2: -240, z2: -90, width: 13, lanes: 2, name: 'Prempeh II Street' },
  { x1: -540, z1: 90, x2: -240, z2: 90, width: 13, lanes: 2, name: 'Bantama High Street' },
  { x1: -540, z1: 180, x2: 0, z2: 180, width: 14, lanes: 2, name: 'Kumasi South Ring' },
  { x1: -540, z1: -185, x2: -240, z2: -185, width: 12, lanes: 2, name: 'Kumasi North Estates Rd' },

  // 4. Tamale Northern Savanna Grid (North: Z in -560..-280)
  { x1: -190, z1: -340, x2: 190, z2: -340, width: 14, lanes: 2, name: 'Tamale Ring South' },
  { x1: -190, z1: -440, x2: 190, z2: -440, width: 14, lanes: 2, name: 'Central Mosque Avenue' },
  { x1: -190, z1: -520, x2: 190, z2: -520, width: 13, lanes: 2, name: 'Bolga Northern Road' },
  { x1: -110, z1: -550, x2: -110, z2: -260, width: 13, lanes: 2, name: 'Jubilee Park Drive' },
  { x1: 110, z1: -550, x2: 110, z2: -260, width: 13, lanes: 2, name: 'Tamale Market Street' },

  // 5. Takoradi Western Hub & Southern Corridor
  { x1: -520, z1: 340, x2: -220, z2: 340, width: 14, lanes: 2, name: 'Takoradi Market Circle Rd' },
  { x1: -520, z1: 440, x2: 510, z2: 440, width: 15, lanes: 2, name: 'Takoradi-Tema Corridor' },
  { x1: -430, z1: 280, x2: -430, z2: 540, width: 14, lanes: 2, name: 'Sekondi Rail Boulevard' },
  { x1: -240, z1: 280, x2: -240, z2: 540, width: 13, lanes: 2, name: 'Western Oil Depot Rd' },

  // 6. Aburi Highlands & Tema Industrial City
  { x1: 360, z1: -480, x2: 360, z2: 520, width: 15, lanes: 2, name: 'Eastern Volta-Tema Express' },
  { x1: 480, z1: 212, x2: 480, z2: 520, width: 14, lanes: 2, name: 'Tema Container Parkway' },
  { x1: 320, z1: 290, x2: 520, z2: 290, width: 14, lanes: 2, name: 'Tema Refinery Avenue' },
  { x1: 320, z1: -250, x2: 440, z2: -250, width: 13, lanes: 2, name: 'Aburi Botanical Ridge' },
  { x1: 320, z1: -390, x2: 500, z2: -390, width: 12, lanes: 2, name: 'Akuapem Crest Drive' },

  // 8. Kotoka Spaceport Pad Road
  { x1: 480, z1: -245, x2: 590, z2: -245, width: 24, lanes: 2, name: 'Black Star Spaceport Launch Apron' },

];

/**
 * Cut every authored road at the district edges: pieces inside a district move with it,
 * pieces inside Greater Accra stay, and anything else (old regional corridors that ran
 * between the districts) is dropped: the real-geography network replaces it. Runways are
 * moved whole with the district their midpoint is in.
 */
function splitAuthoredCoreRoads(roads: RoadSegment[]): RoadSegment[] {
  const out: RoadSegment[] = [];
  const inHome = (x: number, z: number) =>
    x >= HOME_REGION_BOX.minX && x <= HOME_REGION_BOX.maxX && z >= HOME_REGION_BOX.minZ && z <= HOME_REGION_BOX.maxZ;
  for (const r of roads) {
    if (r.width > 30) {
      const p = relocateCorePoint((r.x1 + r.x2) * 0.5, (r.z1 + r.z2) * 0.5);
      const dx = p.x - (r.x1 + r.x2) * 0.5;
      const dz = p.z - (r.z1 + r.z2) * 0.5;
      out.push({ ...r, x1: r.x1 + dx, x2: r.x2 + dx, z1: r.z1 + dz, z2: r.z2 + dz });
      continue;
    }
    const horizontal = r.z1 === r.z2;
    const lo = horizontal ? Math.min(r.x1, r.x2) : Math.min(r.z1, r.z2);
    const hi = horizontal ? Math.max(r.x1, r.x2) : Math.max(r.z1, r.z2);
    const cuts = new Set<number>([lo, hi]);
    const edges = [HOME_REGION_BOX, ...CORE_DISTRICTS.map((d) => d.src)];
    for (const b of edges) {
      for (const v of horizontal ? [b.minX, b.maxX] : [b.minZ, b.maxZ]) if (v > lo && v < hi) cuts.add(v);
    }
    const sorted = [...cuts].sort((m, n) => m - n);
    let cur: { from: number; to: number; key: string } | null = null;
    const flush = () => {
      if (!cur || cur.to - cur.from < 4) return;
      const d = CORE_DISTRICTS.find((k) => k.id === cur!.key);
      const ox = d ? d.dx : 0;
      const oz = d ? d.dz : 0;
      out.push(
        horizontal
          ? { ...r, x1: cur.from + ox, x2: cur.to + ox, z1: r.z1 + oz, z2: r.z2 + oz }
          : { ...r, x1: r.x1 + ox, x2: r.x2 + ox, z1: cur.from + oz, z2: cur.to + oz },
      );
    };
    for (let i = 0; i + 1 < sorted.length; i++) {
      const m = (sorted[i] + sorted[i + 1]) * 0.5;
      const mx = horizontal ? m : r.x1;
      const mz = horizontal ? r.z1 : m;
      const d = coreDistrictAtSource(mx, mz);
      const key = d ? d.id : inHome(mx, mz) ? 'home' : 'drop';
      if (cur && cur.key === key) cur.to = sorted[i + 1];
      else {
        if (cur && cur.key !== 'drop') flush();
        cur = { from: sorted[i], to: sorted[i + 1], key };
      }
    }
    if (cur && cur.key !== 'drop') flush();
  }
  return out;
}

// Short links from the hand-built cores to their highway exits (see earthGeo buildNetwork).
const CORE_EXIT_LINKS: RoadSegment[] = [
  { x1: 0, z1: -560, x2: 0, z2: -290, width: 15, lanes: 2, name: 'Accra North Road' },
  { x1: 360, z1: -560, x2: 360, z2: -480, width: 15, lanes: 2, name: 'Akuapem Highway' },
  (() => {
    const k = CORE_DISTRICTS.find((d) => d.id === 'kumasi')!;
    return { x1: -320 + k.dx, z1: -360 + k.dz, x2: -320 + k.dx, z2: -240 + k.dz, width: 15, lanes: 2, name: 'Kumasi North Road' };
  })(),
];

export const ROAD_SEGMENTS: RoadSegment[] = [
  ...splitAuthoredCoreRoads(AUTHORED_CORE_ROADS),
  ...CORE_EXIT_LINKS,
  // 7. Every city's own street plan (roadNet.ts)
  ...[...CITY_PLANS.values()].flatMap((p) => p.streets),
  // 8. City main streets, airport roads and the curving highways between cities
  ...NETWORK_ROADS,
];

// Bucketed road index (500 m cells) so "is this point on any road?" stays cheap across 1,000+ segments.
const ROAD_CELL = 500;
const roadCells = new Map<string, RoadSegment[]>();
for (const seg of ROAD_SEGMENTS) {
  // Highways shape the land up to 260 m away, streets only their own kerb
  const pad = seg.name.endsWith('Highway') ? 270 : 60;
  const c0 = Math.floor((Math.min(seg.x1, seg.x2) - pad) / ROAD_CELL);
  const c1 = Math.floor((Math.max(seg.x1, seg.x2) + pad) / ROAD_CELL);
  const r0 = Math.floor((Math.min(seg.z1, seg.z2) - pad) / ROAD_CELL);
  const r1 = Math.floor((Math.max(seg.z1, seg.z2) + pad) / ROAD_CELL);
  for (let c = c0; c <= c1; c++) {
    for (let r = r0; r <= r1; r++) {
      const k = `${c},${r}`;
      const list = roadCells.get(k);
      if (list) list.push(seg);
      else roadCells.set(k, [seg]);
    }
  }
}

/** Road segments whose padded bounds may touch this point. */
export function roadSegmentsNear(x: number, z: number): RoadSegment[] {
  return roadCells.get(`${Math.floor(x / ROAD_CELL)},${Math.floor(z / ROAD_CELL)}`) ?? [];
}

/** Every road segment within r metres (by its bounds). */
export function roadsWithin(x: number, z: number, r: number): RoadSegment[] {
  const out = new Set<RoadSegment>();
  for (let c = Math.floor((x - r) / ROAD_CELL); c <= Math.floor((x + r) / ROAD_CELL); c++) {
    for (let k = Math.floor((z - r) / ROAD_CELL); k <= Math.floor((z + r) / ROAD_CELL); k++) {
      for (const s of roadCells.get(`${c},${k}`) ?? []) {
        if (Math.max(s.x1, s.x2) < x - r || Math.min(s.x1, s.x2) > x + r || Math.max(s.z1, s.z2) < z - r || Math.min(s.z1, s.z2) > z + r) continue;
        out.add(s);
      }
    }
  }
  return [...out];
}

/** True when a building footprint (plus a pavement) stays off every road. */
export function footprintClearOfRoads(x: number, z: number, hx: number, hz: number, pad = 3.2): boolean {
  for (const s of roadSegmentsNear(x, z)) {
    const m = s.width * 0.5 + pad;
    if (Math.max(s.x1, s.x2) + m < x - hx || Math.min(s.x1, s.x2) - m > x + hx || Math.max(s.z1, s.z2) + m < z - hz || Math.min(s.z1, s.z2) - m > z + hz) continue;
    if (s.x1 === s.x2 || s.z1 === s.z2) return false;
    // Separating axis across the slanted road: does the box reach into its strip?
    const dx = s.x2 - s.x1;
    const dz = s.z2 - s.z1;
    const l = Math.hypot(dx, dz) || 1;
    const nx = -dz / l;
    const nz = dx / l;
    if (Math.abs((x - s.x1) * nx + (z - s.z1) * nz) <= m + Math.abs(nx) * hx + Math.abs(nz) * hz) return false;
  }
  return true;
}

/** Distance (m) from the point to the nearest road edge in its cell, or Infinity. */
export function distanceToNearestRoadEdge(x: number, z: number): number {
  let best = Infinity;
  for (const seg of roadSegmentsNear(x, z)) {
    // far outside this road's bounds: it cannot be the nearest
    const reach = best + seg.width * 0.5;
    if (Math.min(seg.x1, seg.x2) - x > reach || x - Math.max(seg.x1, seg.x2) > reach || Math.min(seg.z1, seg.z2) - z > reach || z - Math.max(seg.z1, seg.z2) > reach) continue;
    const sdx = seg.x2 - seg.x1;
    const sdz = seg.z2 - seg.z1;
    const lenSq = sdx * sdx + sdz * sdz || 1;
    const t = Math.max(0, Math.min(1, ((x - seg.x1) * sdx + (z - seg.z1) * sdz) / lenSq));
    const px = seg.x1 + sdx * t;
    const pz = seg.z1 + sdz * t;
    const d = Math.hypot(x - px, z - pz) - seg.width * 0.5;
    if (d < best) best = d;
  }
  return best;
}

const SEABED_Y = -4.2;
const OCEAN_SURFACE_Y = -0.36;

const HOME_MIN_X = Math.min(...CORE_WORLD_BOXES.map((b) => b.minX));
const HOME_MAX_X = Math.max(...CORE_WORLD_BOXES.map((b) => b.maxX));
const HOME_MIN_Z = Math.min(...CORE_WORLD_BOXES.map((b) => b.minZ));
const HOME_MAX_Z = Math.max(...CORE_WORLD_BOXES.map((b) => b.maxZ));
function isInHomeRegion(x: number, z: number): boolean {
  if (x < HOME_MIN_X || x > HOME_MAX_X || z < HOME_MIN_Z || z > HOME_MAX_Z) return false;
  for (const b of CORE_WORLD_BOXES) if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) return true;
  return false;
}

/**
 * Coast / ocean shaping outside the home region. Returns null on dry land, otherwise the
 * ground height of the beach slope or seabed. Highways across the sea stay on raised causeways.
 */
function oceanGroundAt(x: number, z: number): number | null {
  if (isInHomeRegion(x, z)) return null;
  const land = landFactorAt(x, z);
  if (land >= 0.72) return null;
  const roadGap = distanceToNearestRoadEdge(x, z);
  if (roadGap <= 1.2) return 0.14; // causeway deck
  const beach = smoothstep(0.2, 0.72, land);
  const seabed = SEABED_Y + beach * (0.14 - SEABED_Y);
  // Causeway embankment shoulders slope down into the water
  if (roadGap < 9) {
    const t = roadGap / 9;
    return Math.max(seabed, 0.14 - t * (0.14 - SEABED_Y) * 0.9);
  }
  return seabed;
}

/** Open sea or Volta River water deep enough to swim or sail in. */
export function isInWaterAt(x: number, z: number): boolean {
  if (isInVoltaWater(x, z)) return true;
  const g = oceanGroundAt(x, z);
  return g !== null && g < OCEAN_SURFACE_Y - 0.25;
}

const AUTHORED_STUNT_RAMPS: StuntRamp[] = [
  { id: 'ramp-accra', x: 45, z: -40, heading: 0, width: 5.5, length: 9, height: 2.4 },
  { id: 'ramp-kumasi', x: -365, z: -45, heading: Math.PI / 2, width: 5.5, length: 9, height: 2.5 },
  { id: 'ramp-tamale', x: 55, z: -390, heading: 0, width: 6.0, length: 10, height: 2.6 },
  { id: 'ramp-takoradi', x: -160, z: 440, heading: Math.PI / 2, width: 6.0, length: 10, height: 2.5 },
  { id: 'ramp-tema', x: 420, z: 225, heading: Math.PI, width: 5.8, length: 9, height: 2.4 },
];

function authored_createInitialCollectibles(): CollectibleItem[] {
  const items: Array<{ id: string; x: number; z: number; label: string; value: number; yOffset?: number }> = [
    { id: 'gc-1', x: 118, z: 0, label: 'Black Star Arch Plaza', value: 750 },
    { id: 'gc-2', x: -80, z: 45, label: 'Osu Nightlife Strip', value: 600 },
    { id: 'gc-3', x: -45, z: 80, label: 'Makola Market Core', value: 650 },
    { id: 'gc-4', x: -155, z: 0, label: 'Kwame Nkrumah Circle', value: 750 },
    { id: 'gc-5', x: 245, z: -80, label: 'Adomi Bridge Crown', value: 1200 },
    { id: 'gc-6', x: -410, z: 0, label: 'Kejetia Mega-Market', value: 900 },
    { id: 'gc-7', x: -465, z: -125, label: 'Manhyia Heritage Grounds', value: 1000 },
    { id: 'gc-8', x: 0, z: -440, label: 'Tamale Central Mosque Sq', value: 1000 },
    { id: 'gc-9', x: -65, z: -385, label: 'Tamale Jubilee Park', value: 850 },
    { id: 'gc-10', x: -332, z: 340, label: 'Takoradi Market Circle', value: 900 },
    { id: 'gc-11', x: 420, z: 290, label: 'Tema Container Terminal', value: 950 },
    { id: 'gc-12', x: 425, z: -250, label: 'Aburi Botanical Summit', value: 1250 },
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


// ---------------------------------------------------------------------------
// City character: every city gets a skyline and street look from its real counterpart
// ---------------------------------------------------------------------------

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rand01(n: number): number {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export interface CityLook {
  /** Share of lots that are built on (0..1). */
  density: number;
  /** Chance that a central lot holds a tower. */
  towerChance: number;
  tower: [number, number];
  mid: [number, number];
  midStyles: BuildingCollider['style'][];
  lotHalf: [number, number];
  glass: number[];
  glassTrim: number;
  walls?: number[];
  roofs?: number[];
}

const BASE_LOOKS: Record<CityCulture, CityLook> = {
  'west-africa': { density: 0.62, towerChance: 0.12, tower: [34, 70], mid: [6, 18], midStyles: ['house', 'shops', 'apartment', 'house'], lotHalf: [12, 17], glass: [0x3b4d63, 0x1e3a5f], glassTrim: 0x38bdf8 },
  'north-africa': { density: 0.85, towerChance: 0.06, tower: [30, 60], mid: [10, 22], midStyles: ['apartment', 'shops', 'apartment', 'villa'], lotHalf: [14, 18], glass: [0x4b5563, 0x6b7280], glassTrim: 0xfbbf24 },
  'east-africa': { density: 0.66, towerChance: 0.14, tower: [36, 80], mid: [6, 20], midStyles: ['house', 'apartment', 'shops', 'house'], lotHalf: [12, 17], glass: [0x1e3a5f, 0x334155], glassTrim: 0x7dd3fc },
  'southern-africa': { density: 0.6, towerChance: 0.16, tower: [40, 95], mid: [6, 16], midStyles: ['house', 'villa', 'shops', 'apartment'], lotHalf: [13, 18], glass: [0x334155, 0x475569], glassTrim: 0x93c5fd },
  europe: { density: 0.95, towerChance: 0.03, tower: [40, 90], mid: [14, 24], midStyles: ['apartment', 'townhouse', 'shops', 'apartment'], lotHalf: [16, 19], glass: [0x52606d, 0x3f4a55], glassTrim: 0xcbd5e1 },
  'north-america': { density: 0.8, towerChance: 0.4, tower: [60, 150], mid: [10, 30], midStyles: ['apartment', 'shops', 'skyscraper', 'house'], lotHalf: [14, 19], glass: [0x1e3a5f, 0x334155, 0x0f2a44], glassTrim: 0x60a5fa },
  'latin-america': { density: 0.92, towerChance: 0.1, tower: [36, 80], mid: [6, 15], midStyles: ['townhouse', 'house', 'shops', 'apartment'], lotHalf: [11, 16], glass: [0x334155, 0x475569], glassTrim: 0x5eead4 },
  'middle-east': { density: 0.7, towerChance: 0.22, tower: [60, 160], mid: [7, 16], midStyles: ['villa', 'apartment', 'shops', 'villa'], lotHalf: [14, 19], glass: [0x6b5b3e, 0x3f4f5f, 0x8a7350], glassTrim: 0xfcd34d },
  'south-asia': { density: 0.95, towerChance: 0.1, tower: [40, 90], mid: [10, 26], midStyles: ['apartment', 'shops', 'apartment', 'townhouse'], lotHalf: [12, 16], glass: [0x334155, 0x1f2937], glassTrim: 0x34d399 },
  'east-asia': { density: 0.95, towerChance: 0.45, tower: [55, 140], mid: [18, 40], midStyles: ['apartment', 'skyscraper', 'shops', 'apartment'], lotHalf: [13, 18], glass: [0x23394d, 0x2f4858, 0x1f3b4d], glassTrim: 0x67e8f9 },
  'southeast-asia': { density: 0.9, towerChance: 0.32, tower: [50, 130], mid: [12, 30], midStyles: ['apartment', 'shops', 'skyscraper', 'townhouse'], lotHalf: [13, 17], glass: [0x1f3b4d, 0x22424f], glassTrim: 0x5eead4 },
  oceania: { density: 0.7, towerChance: 0.28, tower: [50, 120], mid: [7, 18], midStyles: ['house', 'apartment', 'shops', 'house'], lotHalf: [14, 19], glass: [0x1e3a5f, 0x334155], glassTrim: 0x7dd3fc },
};

// Cities with a skyline everyone knows
const CITY_LOOK_OVERRIDES: Record<string, Partial<CityLook>> = {
  'new-york': { density: 1, towerChance: 0.9, tower: [90, 220], mid: [24, 50], midStyles: ['apartment', 'artdeco', 'skyscraper'], glass: [0x23344a, 0x3a4a5c, 0x4a5568] },
  chicago: { density: 0.95, towerChance: 0.7, tower: [80, 190], mid: [18, 40] },
  toronto: { towerChance: 0.6, tower: [70, 150] },
  'hong-kong': { density: 1, towerChance: 0.9, tower: [90, 200], mid: [40, 70], lotHalf: [10, 14] },
  shanghai: { density: 1, towerChance: 0.75, tower: [80, 210] },
  tokyo: { density: 1, towerChance: 0.6, tower: [60, 160], mid: [20, 45], lotHalf: [10, 15] },
  seoul: { towerChance: 0.6, mid: [28, 50] },
  singapore: { towerChance: 0.7, tower: [70, 180] },
  dubai: { density: 0.8, towerChance: 0.6, tower: [100, 260], glass: [0x3d4f63, 0x6b5b3e, 0x2f4f5f] },
  doha: { towerChance: 0.5, tower: [80, 180] },
  london: { density: 1, towerChance: 0.12, tower: [60, 140], mid: [12, 20], midStyles: ['townhouse', 'apartment', 'shops'], walls: [0x8b4a3a, 0x9a5a44, 0xb98c6e, 0xd8cbb4, 0x7a4636], roofs: [0x3f3f46, 0x4b5563] },
  paris: { density: 1, towerChance: 0, mid: [18, 22], midStyles: ['apartment', 'apartment', 'shops'], lotHalf: [17, 19], walls: [0xefe5cf, 0xe8dcc0, 0xf2ead8, 0xe0d4b8], roofs: [0x5b6470, 0x4b5563] },
  rome: { towerChance: 0, mid: [12, 20], walls: [0xd99a5b, 0xe0b07a, 0xc8743c, 0xeac48f], roofs: [0xa3482c] },
  barcelona: { towerChance: 0.02, mid: [18, 24], walls: [0xe9dcc4, 0xd9c3a5, 0xf1e5d1] },
  amsterdam: { towerChance: 0, mid: [12, 16], midStyles: ['townhouse', 'townhouse', 'shops'], lotHalf: [9, 13], walls: [0x6b3a2a, 0x8b4a3a, 0x2f2f2f, 0xe8e2d4] },
  moscow: { towerChance: 0.12, mid: [20, 36], walls: [0xe8d8c0, 0xd4c4a8, 0xbfa58a, 0xf0e6d6] },
  'los-angeles': { density: 0.7, towerChance: 0.18, tower: [60, 120], mid: [6, 14], midStyles: ['house', 'villa', 'shops', 'house'] },
  'rio': { density: 1, towerChance: 0.15, mid: [6, 30], midStyles: ['house', 'townhouse', 'apartment'], walls: [0xf4a261, 0xe76f51, 0x2a9d8f, 0xe9c46a, 0xf1faee, 0xffb703] },
  'sao-paulo': { density: 1, towerChance: 0.45, tower: [50, 120], mid: [24, 50] },
  'mexico-city': { towerChance: 0.12, mid: [8, 20] },
  mumbai: { density: 1, towerChance: 0.3, tower: [50, 130], mid: [14, 30] },
  lagos: { density: 0.85, towerChance: 0.22, tower: [40, 90] },
  nairobi: { towerChance: 0.25, tower: [40, 100] },
  johannesburg: { towerChance: 0.35, tower: [50, 120] },
  cairo: { density: 1, towerChance: 0.05, mid: [14, 30], walls: [0xc9a978, 0xd9bf8f, 0xb8956a, 0xe8d4b0] },
  sydney: { towerChance: 0.5, tower: [60, 140] },
  'kuala-lumpur': { towerChance: 0.6, tower: [70, 170] },
  bangkok: { towerChance: 0.45, tower: [60, 140] },
};

export const CULTURE_PALETTES: Record<CityCulture, { walls: number[]; accents: number[] }> = {
  'west-africa': { walls: [0xf3e9d2, 0xe9d8a6, 0xfde68a, 0xd6ccc2, 0xffd6a5, 0xcfe1b9], accents: [0xb45309, 0x7c2d12, 0x334155] },
  'north-africa': { walls: [0xe8d4b0, 0xd9bf8f, 0xf2e6cf, 0xc9a978, 0xf5f0e6], accents: [0x0d9488, 0x92400e] },
  'east-africa': { walls: [0xf3e9d2, 0xe7e5e4, 0xfef3c7, 0xd6d3d1, 0xbae6fd], accents: [0x991b1b, 0x334155] },
  'southern-africa': { walls: [0xf5f5f4, 0xe7e5e4, 0xfde68a, 0xd6d3d1, 0xfecaca], accents: [0x7f1d1d, 0x1f2937] },
  europe: { walls: [0xe7dcc8, 0xd9c3a5, 0xb4553f, 0x9a4a36, 0xf1ece2, 0xc9b79c, 0xcbd5e1], accents: [0x7a3b2e, 0x3f4a55] },
  'north-america': { walls: [0xb9a58c, 0x9c6b54, 0xd6d3cc, 0xe8e2d4, 0x94a3b8], accents: [0x374151, 0x7f1d1d] },
  'latin-america': { walls: [0xf4a261, 0xe76f51, 0x2a9d8f, 0xe9c46a, 0xf1faee, 0xa78bfa, 0x93c5fd], accents: [0x9a3412, 0x1e3a8a] },
  'middle-east': { walls: [0xe8d4b0, 0xd9bf8f, 0xf2e6cf, 0xc9a978, 0xf5f5f4], accents: [0x92400e, 0x0f766e] },
  'south-asia': { walls: [0xf5deb3, 0xe9c46a, 0xd4a373, 0xfefae0, 0x8ecae6, 0xffb4a2], accents: [0x9a3412, 0x065f46] },
  'east-asia': { walls: [0xd4d4d8, 0xe5e7eb, 0xa8a29e, 0xf5f5f4, 0xcbd5e1], accents: [0x1f2937, 0x7f1d1d] },
  'southeast-asia': { walls: [0xf5f5f4, 0xfef9c3, 0xd1fae5, 0xe0f2fe, 0xfde2e4], accents: [0x9a3412, 0x1f2937] },
  oceania: { walls: [0xf5f5f4, 0xe7e5e4, 0xfde68a, 0xd6d3cc, 0xbfdbfe], accents: [0x374151, 0x7f1d1d] },
};

/** How a city's blocks look: its culture's architecture, plus its own famous skyline. */
export function cityLookFor(city: { id: string; culture?: CityCulture; tier?: 1 | 2 | 3; country?: string }): CityLook {
  const base = BASE_LOOKS[city.culture ?? 'west-africa'];
  const tier = city.tier ?? 1;
  // Smaller towns are less dense and lower than the regional capitals
  const scaled: CityLook = {
    ...base,
    density: base.density * (tier === 1 ? 0.7 : tier === 2 ? 0.9 : 1),
    towerChance: base.towerChance * (tier === 1 ? 0.15 : tier === 2 ? 0.6 : 1),
    tower: [base.tower[0] * (tier === 3 ? 1 : 0.75), base.tower[1] * (tier === 3 ? 1 : tier === 2 ? 0.7 : 0.5)],
    mid: [base.mid[0], base.mid[1] * (tier === 1 ? 0.7 : 1)],
  };
  return { ...scaled, ...(CITY_LOOK_OVERRIDES[city.id] ?? {}) };
}

function authored_createWorldBuildings(): BuildingCollider[] {
  const buildings: BuildingCollider[] = [];

  const addB = (b: BuildingCollider) => {
    buildings.push(b);
  };

  // --- 1. ACCRA CENTRAL (Osu, Makola, Independence Square) ---
  // Black Star Independence Arch Monument (east plaza at x=120..136, z=-10..10 — road ends at x=160 or x=90)
  addB({
    id: 'black-star-arch',
    minX: 122,
    maxX: 140,
    minZ: -12,
    maxZ: 12,
    height: 20,
    style: 'arch',
    color: 0xf8fafc,
    accentColor: 0xf59e0b,
    label: 'Black Star Arch',
  });

  // Osu Oxford Street Enterables & Commercial Blocks (x in [-62..-20] and [-136..-98])
  const accraSlots: Array<{
    id: string;
    x1: number;
    x2: number;
    z1: number;
    z2: number;
    h: number;
    style: BuildingCollider['style'];
    col: number;
    acc: number;
    label?: string;
    enterable?: boolean;
    shopType?: BuildingCollider['shopType'];
    dx?: number;
    dz?: number;
  }> = [
    {
      id: 'osu-armory',
      x1: -56,
      x2: -22,
      z1: -62,
      z2: -22,
      h: 16,
      style: 'artdeco',
      col: 0xfde68a,
      acc: 0xef4444,
      label: 'Osu Armory & Tactical',
      enterable: true,
      shopType: 'armory',
      dx: -18,
      dz: -42,
    },
    {
      id: 'osu-club',
      x1: -56,
      x2: -22,
      z1: 20,
      z2: 60,
      h: 18,
      style: 'artdeco',
      col: 0xfbcfe8,
      acc: 0xec4899,
      label: 'Gold Star Nightclub',
      enterable: true,
      shopType: 'club',
      dx: -18,
      dz: 40,
    },
    {
      id: 'accra-bank',
      x1: -58,
      x2: -22,
      z1: 100,
      z2: 140,
      h: 36,
      style: 'skyscraper',
      col: 0x3b4d63,
      acc: 0xfbbf24,
      label: 'Accra Commercial Bank',
      enterable: true,
      shopType: 'bank',
      dx: -18,
      dz: 120,
    },
    {
      id: 'accra-chopbar',
      x1: 22,
      x2: 58,
      z1: 22,
      z2: 58,
      h: 9,
      style: 'diner',
      col: 0xfef3c7,
      acc: 0x16a34a,
      label: 'Osu Jollof & Grill Restaurant',
      enterable: true,
      shopType: 'chopbar',
      dx: 18,
      dz: 40,
    },
    {
      id: 'osu-garage',
      x1: 22,
      x2: 56,
      z1: 102,
      z2: 138,
      h: 9,
      style: 'warehouse',
      col: 0x475569,
      acc: 0x22c55e,
      label: 'Osu Auto Respray',
      enterable: false,
      shopType: 'garage',
      dx: 18,
      dz: 120,
    },
    {
      id: 'accra-safehouse',
      x1: 22,
      x2: 58,
      z1: -144,
      z2: -102,
      h: 14,
      style: 'villa',
      col: 0xfef9c3,
      acc: 0xf59e0b,
      label: 'Cantonments Penthouse',
      enterable: true,
      shopType: 'safehouse',
      dx: 18,
      dz: -122,
    },
    // Accra Skyline Towers
    { id: 'accra-twr-1', x1: -134, x2: -100, z1: -62, z2: -20, h: 46, style: 'skyscraper', col: 0x334155, acc: 0x06b6d4 },
    { id: 'accra-twr-2', x1: -134, x2: -100, z1: 20, z2: 62, h: 52, style: 'skyscraper', col: 0x475569, acc: 0xf59e0b },
    { id: 'accra-twr-3', x1: -134, x2: -100, z1: 100, z2: 140, h: 38, style: 'skyscraper', col: 0x475569, acc: 0x10b981 },
    { id: 'accra-twr-4', x1: -134, x2: -100, z1: -142, z2: -102, h: 42, style: 'skyscraper', col: 0x3b4d63, acc: 0x38bdf8 },
    { id: 'accra-twr-5', x1: -56, x2: -22, z1: -142, z2: -102, h: 34, style: 'artdeco', col: 0xa8e6cf, acc: 0xf59e0b },
    { id: 'accra-twr-6', x1: 22, x2: 60, z1: -62, z2: -22, h: 28, style: 'skyscraper', col: 0x475569, acc: 0xe11d48 },
    { id: 'accra-mkt-1', x1: -100, x2: -88, z1: 28, z2: 52, h: 6, style: 'market', col: 0xb45309, acc: 0xfacc15, label: 'Makola Pavilion' },
    { id: 'accra-east-1', x1: 112, x2: 150, z1: -142, z2: -104, h: 24, style: 'artdeco', col: 0xe0f2fe, acc: 0x14b8a6 },
    { id: 'accra-east-2', x1: 112, x2: 150, z1: 102, z2: 142, h: 30, style: 'skyscraper', col: 0x3b4d63, acc: 0x22c55e },
  ];

  for (const s of accraSlots) {
    addB({
      id: s.id,
      minX: s.x1,
      maxX: s.x2,
      minZ: s.z1,
      maxZ: s.z2,
      height: s.h,
      style: s.style,
      color: s.col,
      accentColor: s.acc,
      label: s.label,
      enterable: s.enterable,
      shopType: s.shopType,
      doorX: s.dx,
      doorZ: s.dz,
    });
  }

  // --- KOTOKA, KUMASI & TAMALE OPEN INTERNATIONAL AIRPORT COMPLEXES ---
  addB({
    id: 'kotoka-terminal-3',
    minX: 372,
    maxX: 422,
    minZ: -95,
    maxZ: 15,
    height: 18,
    style: 'modern',
    color: 0x38bdf8,
    accentColor: 0x0284c7,
    label: 'Kotoka International Airport Terminal 3',
    enterable: false,
  });
  addB({
    id: 'kotoka-control-tower',
    minX: 392,
    maxX: 408,
    minZ: 28,
    maxZ: 44,
    height: 36,
    style: 'monument',
    color: 0xf8fafc,
    accentColor: 0xef4444,
    label: 'Kotoka Air Traffic Control Tower',
    enterable: false,
  });
  addB({
    id: 'kotoka-hangar-1',
    minX: 360,
    maxX: 405,
    minZ: 68,
    maxZ: 118,
    height: 14,
    style: 'industrial',
    color: 0x64748b,
    accentColor: 0xf59e0b,
    label: 'Skyhawk Aviation Hangar A',
    enterable: false,
  });
  addB({
    id: 'kumasi-terminal',
    minX: -522,
    maxX: -492,
    minZ: 90,
    maxZ: 150,
    height: 14,
    style: 'modern',
    color: 0x38bdf8,
    accentColor: 0xf59e0b,
    label: 'Kumasi Airport Terminal',
    enterable: false,
  });
  addB({
    id: 'tamale-terminal',
    minX: -222,
    maxX: -194,
    minZ: -595,
    maxZ: -530,
    baseY: 0.14,
    height: 14,
    style: 'modern',
    color: 0xf8fafc,
    accentColor: 0x059669,
    label: 'Tamale Int. Airport Terminal',
    enterable: false,
  });

  // --- 2. KUMASI (Adum & Kejetia Mega-City, X in [-540..-240], Z in [-160..+160]) ---
  const kumasiBlocks: Array<{
    id: string;
    x1: number;
    x2: number;
    z1: number;
    z2: number;
    h: number;
    style: BuildingCollider['style'];
    col: number;
    acc: number;
    label?: string;
    enterable?: boolean;
    shopType?: BuildingCollider['shopType'];
    dx?: number;
    dz?: number;
  }> = [
    {
      id: 'kumasi-bank',
      x1: -302,
      x2: -260,
      z1: -66,
      z2: -22,
      h: 42,
      style: 'skyscraper',
      col: 0x3b4d63,
      acc: 0xf59e0b,
      label: 'Adum Gold Exchange Bank',
      enterable: true,
      shopType: 'bank',
      dx: -316,
      dz: -44,
    },
    {
      id: 'kumasi-armory',
      x1: -302,
      x2: -260,
      z1: 22,
      z2: 66,
      h: 16,
      style: 'artdeco',
      col: 0xfecdd3,
      acc: 0xef4444,
      label: 'Adum Tactical Armory',
      enterable: true,
      shopType: 'armory',
      dx: -316,
      dz: 44,
    },
    {
      id: 'kumasi-chopbar',
      x1: -390,
      x2: -344,
      z1: 22,
      z2: 64,
      h: 10,
      style: 'diner',
      col: 0xfef3c7,
      acc: 0xeab308,
      label: 'Kejetia Royal Restaurant',
      enterable: true,
      shopType: 'chopbar',
      dx: -338,
      dz: 42,
    },
    {
      id: 'kumasi-garage',
      x1: -390,
      x2: -344,
      z1: 112,
      z2: 154,
      h: 9,
      style: 'warehouse',
      col: 0x475569,
      acc: 0x22c55e,
      label: 'Adum Auto Respray',
      shopType: 'garage',
      dx: -338,
      dz: 132,
    },
    {
      id: 'kumasi-palace',
      x1: -482,
      x2: -432,
      z1: -152,
      z2: -108,
      h: 18,
      style: 'palace',
      col: 0xfef3c7,
      acc: 0xd97706,
      label: 'Manhyia Heritage Hall',
      enterable: true,
      shopType: 'safehouse',
      dx: -426,
      dz: -130,
    },
    { id: 'kumasi-twr-1', x1: -390, x2: -344, z1: -66, z2: -22, h: 48, style: 'skyscraper', col: 0x3b4d63, acc: 0xf59e0b },
    { id: 'kumasi-twr-2', x1: -390, x2: -344, z1: -152, z2: -110, h: 36, style: 'skyscraper', col: 0x475569, acc: 0x10b981 },
    { id: 'kumasi-twr-3', x1: -480, x2: -434, z1: -66, z2: -22, h: 30, style: 'artdeco', col: 0xfde68a, acc: 0x059669 },
    { id: 'kumasi-mkt-1', x1: -480, x2: -434, z1: 22, z2: 66, h: 8, style: 'market', col: 0xc2410c, acc: 0xfacc15, label: 'Kejetia Central Hall' },
    { id: 'kumasi-twr-4', x1: -480, x2: -434, z1: 112, z2: 154, h: 26, style: 'artdeco', col: 0xe2e8f0, acc: 0xec4899 },
    { id: 'kumasi-twr-5', x1: -302, x2: -258, z1: -152, z2: -110, h: 38, style: 'skyscraper', col: 0x475569, acc: 0x38bdf8 },
    { id: 'kumasi-twr-6', x1: -302, x2: -258, z1: 112, z2: 154, h: 34, style: 'skyscraper', col: 0x3b4d63, acc: 0xf43f5e },
  ];
  for (const s of kumasiBlocks) {
    addB({
      id: s.id,
      minX: s.x1,
      maxX: s.x2,
      minZ: s.z1,
      maxZ: s.z2,
      height: s.h,
      style: s.style,
      color: s.col,
      accentColor: s.acc,
      label: s.label,
      enterable: s.enterable,
      shopType: s.shopType,
      doorX: s.dx,
      doorZ: s.dz,
    });
  }

  // --- 3. TAMALE (Northern Savanna Metropolis, Z in [-550..-320]) ---
  const tamaleBlocks: Array<{
    id: string;
    x1: number;
    x2: number;
    z1: number;
    z2: number;
    h: number;
    style: BuildingCollider['style'];
    col: number;
    acc: number;
    label?: string;
    enterable?: boolean;
    shopType?: BuildingCollider['shopType'];
    dx?: number;
    dz?: number;
  }> = [
    {
      id: 'tamale-mosque',
      x1: -88,
      x2: -24,
      z1: -498,
      z2: -458,
      h: 22,
      style: 'mosque',
      col: 0xfef9c3,
      acc: 0x16a34a,
      label: 'Tamale Central Mosque',
    },
    {
      id: 'tamale-chopbar',
      x1: 24,
      x2: 72,
      z1: -420,
      z2: -362,
      h: 10,
      style: 'diner',
      col: 0xfed7aa,
      acc: 0xd97706,
      label: 'Tamale Savanna Restaurant',
      enterable: true,
      shopType: 'chopbar',
      dx: 18,
      dz: -390,
    },
    {
      id: 'tamale-safehouse',
      x1: 24,
      x2: 74,
      z1: -502,
      z2: -458,
      h: 14,
      style: 'villa',
      col: 0xfef3c7,
      acc: 0xb45309,
      label: 'Tamale Savanna Lodge',
      enterable: true,
      shopType: 'safehouse',
      dx: 18,
      dz: -480,
    },
    {
      id: 'tamale-armory',
      x1: -88,
      x2: -26,
      z1: -418,
      z2: -362,
      h: 15,
      style: 'artdeco',
      col: 0xfdba74,
      acc: 0xdc2626,
      label: 'Northern Armory Depot',
      enterable: true,
      shopType: 'armory',
      dx: -18,
      dz: -390,
    },
    { id: 'tamale-civic-1', x1: -174, x2: -132, z1: -420, z2: -362, h: 24, style: 'artdeco', col: 0xfef3c7, acc: 0xf59e0b },
    { id: 'tamale-civic-2', x1: -174, x2: -132, z1: -502, z2: -458, h: 20, style: 'market', col: 0xc2410c, acc: 0xfacc15 },
    { id: 'tamale-twr-1', x1: 132, x2: 176, z1: -420, z2: -362, h: 32, style: 'skyscraper', col: 0x334155, acc: 0xf59e0b },
    { id: 'tamale-twr-2', x1: 132, x2: 176, z1: -502, z2: -458, h: 26, style: 'artdeco', col: 0xfde68a, acc: 0x059669 },
  ];
  for (const s of tamaleBlocks) {
    addB({
      id: s.id,
      minX: s.x1,
      maxX: s.x2,
      minZ: s.z1,
      maxZ: s.z2,
      baseY: baseTerrainHeightAt((s.x1 + s.x2) * 0.5, (s.z1 + s.z2) * 0.5),
      height: s.h,
      style: s.style,
      color: s.col,
      accentColor: s.acc,
      label: s.label,
      enterable: s.enterable,
      shopType: s.shopType,
      doorX: s.dx,
      doorZ: s.dz,
    });
  }

  // --- 4. TAKORADI (Western Rail & Market Hub, X in [-520..-240], Z in [+280..+500]) ---
  const takoradiBlocks: Array<{
    id: string;
    x1: number;
    x2: number;
    z1: number;
    z2: number;
    h: number;
    style: BuildingCollider['style'];
    col: number;
    acc: number;
    label?: string;
    enterable?: boolean;
    shopType?: BuildingCollider['shopType'];
    dx?: number;
    dz?: number;
  }> = [
    {
      id: 'tadi-club',
      x1: -405,
      x2: -355,
      z1: 362,
      z2: 416,
      h: 16,
      style: 'artdeco',
      col: 0xfbcfe8,
      acc: 0x06b6d4,
      label: 'Takoradi Harbour Lounge',
      enterable: true,
      shopType: 'club',
      dx: -348,
      dz: 390,
    },
    {
      id: 'tadi-garage',
      x1: -305,
      x2: -260,
      z1: 362,
      z2: 416,
      h: 10,
      style: 'warehouse',
      col: 0x334155,
      acc: 0x22c55e,
      label: 'Takoradi Auto Respray',
      shopType: 'garage',
      dx: -312,
      dz: 390,
    },
    {
      id: 'tadi-bank',
      x1: -405,
      x2: -355,
      z1: 282,
      z2: 322,
      h: 36,
      style: 'skyscraper',
      col: 0x3b4d63,
      acc: 0x38bdf8,
      label: 'Western Oil & Trust Bank',
      enterable: true,
      shopType: 'bank',
      dx: -348,
      dz: 302,
    },
    { id: 'tadi-mkt', x1: -502, x2: -454, z1: 362, z2: 416, h: 9, style: 'market', col: 0xb45309, acc: 0xfacc15, label: 'Takoradi Market Circle' },
    {
      id: 'tadi-rest',
      x1: -502,
      x2: -454,
      z1: 282,
      z2: 322,
      h: 11,
      style: 'diner',
      col: 0xfef3c7,
      acc: 0xf97316,
      label: 'Takoradi Harbour Restaurant',
      enterable: true,
      shopType: 'chopbar',
      dx: -448,
      dz: 302,
    },
    { id: 'tadi-wh-2', x1: -305, x2: -260, z1: 282, z2: 322, h: 28, style: 'skyscraper', col: 0x475569, acc: 0xf59e0b },
    { id: 'tadi-c1', x1: -405, x2: -365, z1: 462, z2: 492, h: 7, style: 'container', col: 0xdc2626, acc: 0xffffff },
    { id: 'tadi-c2', x1: -305, x2: -265, z1: 462, z2: 492, h: 7, style: 'container', col: 0x0284c7, acc: 0xffffff },
  ];
  for (const s of takoradiBlocks) {
    addB({
      id: s.id,
      minX: s.x1,
      maxX: s.x2,
      minZ: s.z1,
      maxZ: s.z2,
      height: s.h,
      style: s.style,
      color: s.col,
      accentColor: s.acc,
      label: s.label,
      enterable: s.enterable,
      shopType: s.shopType,
      doorX: s.dx,
      doorZ: s.dz,
    });
  }

  // --- 5. TEMA INDUSTRIAL & CONTAINER CITY (East-South: X in [+310..+530], Z in [+180..+480]) ---
  const temaBlocks: Array<{
    id: string;
    x1: number;
    x2: number;
    z1: number;
    z2: number;
    h: number;
    style: BuildingCollider['style'];
    col: number;
    acc: number;
    label?: string;
    enterable?: boolean;
    shopType?: BuildingCollider['shopType'];
    dx?: number;
    dz?: number;
  }> = [
    {
      id: 'tema-armory',
      x1: 388,
      x2: 446,
      z1: 186,
      z2: 242,
      h: 12,
      style: 'warehouse',
      col: 0x3b4d63,
      acc: 0xef4444,
      label: 'Tema Heavy Armory',
      enterable: true,
      shopType: 'armory',
      dx: 382,
      dz: 214,
    },
    { id: 'tema-wh-1', x1: 388, x2: 454, z1: 318, z2: 392, h: 14, style: 'warehouse', col: 0x475569, acc: 0xf59e0b },
    {
      id: 'tema-rest',
      x1: 300,
      x2: 342,
      z1: 186,
      z2: 244,
      h: 12,
      style: 'diner',
      col: 0xfef3c7,
      acc: 0x06b6d4,
      label: 'Tema Waterfront Restaurant',
      enterable: true,
      shopType: 'chopbar',
      dx: 348,
      dz: 215,
    },
    { id: 'tema-c1', x1: 522, x2: 560, z1: 250, z2: 280, h: 6.5, style: 'container', col: 0xea580c, acc: 0xffffff },
    { id: 'tema-c2', x1: 522, x2: 560, z1: 290, z2: 320, h: 9.5, style: 'container', col: 0x0284c7, acc: 0xffffff },
    { id: 'tema-c3', x1: 522, x2: 560, z1: 335, z2: 365, h: 6.5, style: 'container', col: 0x16a34a, acc: 0xffffff },
    { id: 'tema-c4', x1: 522, x2: 560, z1: 375, z2: 405, h: 9.5, style: 'container', col: 0xb91c1c, acc: 0xffffff },
  ];
  for (const s of temaBlocks) {
    addB({
      id: s.id,
      minX: s.x1,
      maxX: s.x2,
      minZ: s.z1,
      maxZ: s.z2,
      height: s.h,
      style: s.style,
      color: s.col,
      accentColor: s.acc,
      label: s.label,
      enterable: s.enterable,
      shopType: s.shopType,
      doorX: s.dx,
      doorZ: s.dz,
    });
  }

  // --- 6. ABURI HIGHLANDS (East-North: X in [+310..+520], Z in [-460..-100]) ---
  const aburiBlocks: Array<{
    id: string;
    x1: number;
    x2: number;
    z1: number;
    z2: number;
    h: number;
    style: BuildingCollider['style'];
    col: number;
    acc: number;
    label?: string;
    enterable?: boolean;
    shopType?: BuildingCollider['shopType'];
    dx?: number;
    dz?: number;
  }> = [
    {
      id: 'aburi-safehouse',
      x1: 392,
      x2: 444,
      z1: -346,
      z2: -292,
      h: 13,
      style: 'villa',
      col: 0xf8fafc,
      acc: 0x16a34a,
      label: 'Aburi Mountain Sanctuary',
      enterable: true,
      shopType: 'safehouse',
      dx: 386,
      dz: -318,
    },
    { id: 'aburi-lodge-1', x1: 392, x2: 438, z1: -206, z2: -158, h: 11, style: 'lodge', col: 0xd6b588, acc: 0xf59e0b },
    { id: 'aburi-lodge-2', x1: 310, x2: 344, z1: -346, z2: -298, h: 11, style: 'lodge', col: 0xd6b588, acc: 0x10b981 },
    { id: 'aburi-ridge-rock', x1: 538, x2: 576, z1: -340, z2: -290, h: 20, style: 'mesa', col: 0x7c2d12, acc: 0xb45309 },
  ];
  for (const s of aburiBlocks) {
    addB({
      id: s.id,
      minX: s.x1,
      maxX: s.x2,
      minZ: s.z1,
      maxZ: s.z2,
      baseY: baseTerrainHeightAt((s.x1 + s.x2) * 0.5, (s.z1 + s.z2) * 0.5),
      height: s.h,
      style: s.style,
      color: s.col,
      accentColor: s.acc,
      label: s.label,
      enterable: s.enterable,
      shopType: s.shopType,
      doorX: s.dx,
      doorZ: s.dz,
    });
  }

  // --- CORE 6 CITIES: RESIDENTIAL HOMES & ENTERABLE COMMUNITY CHURCHES ---
  const coreSuburbs: Array<{
    id: string;
    x1: number;
    x2: number;
    z1: number;
    z2: number;
    h: number;
    style: 'house' | 'church';
    col: number;
    acc: number;
    label?: string;
    enterable?: boolean;
    shopType?: BuildingCollider['shopType'];
    dx?: number;
    dz?: number;
  }> = [
    // Accra Church + Suburb Homes (Cantonments & Labadi residential rows)
    { id: 'accra-church', x1: 22, x2: 58, z1: 182, z2: 214, h: 17, style: 'church', col: 0xf8fafc, acc: 0xf59e0b, label: 'Holy Trinity Cathedral · Accra', enterable: true, shopType: 'church', dx: 18, dz: 198 },
    { id: 'accra-house-1', x1: -56, x2: -24, z1: 186, z2: 212, h: 7, style: 'house', col: 0xfef3c7, acc: 0xb45309, label: 'Osu Family Home' },
    { id: 'accra-house-2', x1: -134, x2: -100, z1: 186, z2: 212, h: 7.5, style: 'house', col: 0xe0f2fe, acc: 0x0369a1, label: 'Ring Road Residence' },
    { id: 'accra-house-3', x1: 112, x2: 148, z1: 186, z2: 212, h: 7, style: 'house', col: 0xdcfce7, acc: 0x15803d, label: 'Labadi Villa Home' },
    { id: 'accra-house-4', x1: -56, x2: -24, z1: -214, z2: -194, h: 7, style: 'house', col: 0xffedd5, acc: 0xc2410c, label: 'Cantonments Home' },
    { id: 'accra-house-5', x1: -134, x2: -100, z1: -214, z2: -194, h: 7.5, style: 'house', col: 0xfef9c3, acc: 0xd97706, label: 'Airport Residential Home' },
    { id: 'accra-house-6', x1: 112, x2: 148, z1: -214, z2: -194, h: 7, style: 'house', col: 0xfce7f3, acc: 0xbe185d, label: 'Ridge Terrace House' },
    { id: 'accra-house-7', x1: -56, x2: -24, z1: 244, z2: 268, h: 6.5, style: 'house', col: 0xf1f5f9, acc: 0x0f766e, label: 'Osu South Residence' },
    { id: 'accra-house-8', x1: 22, x2: 58, z1: 244, z2: 268, h: 6.5, style: 'house', col: 0xfde68a, acc: 0x9a3412, label: 'Seaview Family Home' },

    // Kumasi Church + Suburb Homes
    { id: 'kumasi-church', x1: -390, x2: -346, z1: -234, z2: -198, h: 17, style: 'church', col: 0xf8fafc, acc: 0xeab308, label: 'St. Cyprian Cathedral · Kumasi', enterable: true, shopType: 'church', dx: -338, dz: -216 },
    { id: 'kumasi-house-1', x1: -302, x2: -262, z1: -232, z2: -200, h: 7.2, style: 'house', col: 0xfef3c7, acc: 0x9a3412, label: 'Adum Estate Home' },
    { id: 'kumasi-house-2', x1: -480, x2: -436, z1: -232, z2: -200, h: 7, style: 'house', col: 0xdcfce7, acc: 0x166534, label: 'Manhyia Garden House' },
    { id: 'kumasi-house-3', x1: -390, x2: -346, z1: 196, z2: 226, h: 7, style: 'house', col: 0xe0f2fe, acc: 0x0284c7, label: 'Bantama Family Home' },
    { id: 'kumasi-house-4', x1: -480, x2: -436, z1: 196, z2: 226, h: 7, style: 'house', col: 0xffedd5, acc: 0xc2410c, label: 'Kejetia Suburb Home' },

    // Tamale Church + Savanna Homes
    { id: 'tamale-church', x1: 24, x2: 68, z1: -306, z2: -268, h: 16, style: 'church', col: 0xfef9c3, acc: 0xd97706, label: 'Cathedral of Peace · Tamale', enterable: true, shopType: 'church', dx: 18, dz: -286 },
    { id: 'tamale-house-1', x1: -86, x2: -42, z1: -306, z2: -272, h: 6.5, style: 'house', col: 0xfed7aa, acc: 0x9a3412, label: 'Savanna Courtyard Home' },
    { id: 'tamale-house-2', x1: -174, x2: -132, z1: -568, z2: -536, h: 6.5, style: 'house', col: 0xfef3c7, acc: 0xb45309, label: 'Tamale North Compound' },
    { id: 'tamale-house-3', x1: 132, x2: 176, z1: -568, z2: -536, h: 6.5, style: 'house', col: 0xffedd5, acc: 0xc2410c, label: 'Jubilee Estates Home' },

    // Takoradi Church + Harbour Homes
    { id: 'tadi-church', x1: -502, x2: -454, z1: 458, z2: 496, h: 16, style: 'church', col: 0xf8fafc, acc: 0x0ea5e9, label: 'Star of the Sea Church · Takoradi', enterable: true, shopType: 'church', dx: -446, dz: 476 },
    { id: 'tadi-house-1', x1: -405, x2: -362, z1: 514, z2: 544, h: 7, style: 'house', col: 0xe0f2fe, acc: 0x0369a1, label: 'Sekondi Hill House' },
    { id: 'tadi-house-2', x1: -305, x2: -262, z1: 514, z2: 544, h: 7, style: 'house', col: 0xfef3c7, acc: 0xb45309, label: 'Beach Road Residence' },

    // Tema Church + Community Homes
    { id: 'tema-church', x1: 300, x2: 344, z1: 318, z2: 364, h: 16, style: 'church', col: 0xf8fafc, acc: 0x22c55e, label: 'Good Shepherd Parish · Tema', enterable: true, shopType: 'church', dx: 350, dz: 340 },
    { id: 'tema-house-1', x1: 388, x2: 432, z1: 458, z2: 490, h: 7, style: 'house', col: 0xf1f5f9, acc: 0x0284c7, label: 'Tema Community 1 House' },
    { id: 'tema-house-2', x1: 300, x2: 344, z1: 458, z2: 490, h: 7, style: 'house', col: 0xfef3c7, acc: 0xd97706, label: 'Tema Community 2 House' },

    // Aburi Ridge Church + Mountain Homes
    { id: 'aburi-church', x1: 306, x2: 344, z1: -206, z2: -164, h: 15, style: 'church', col: 0xf8fafc, acc: 0x16a34a, label: 'Akuapem Ridge Chapel', enterable: true, shopType: 'church', dx: 350, dz: -185 },
    { id: 'aburi-house-1', x1: 392, x2: 436, z1: -446, z2: -412, h: 7, style: 'house', col: 0xdcfce7, acc: 0x15803d, label: 'Botanical Ridge Home' },
  ];

  for (const s of coreSuburbs) {
    addB({
      id: s.id,
      minX: s.x1,
      maxX: s.x2,
      minZ: s.z1,
      maxZ: s.z2,
      baseY: baseTerrainHeightAt((s.x1 + s.x2) * 0.5, (s.z1 + s.z2) * 0.5),
      height: s.h,
      style: s.style,
      color: s.col,
      accentColor: s.acc,
      label: s.label,
      enterable: s.enterable,
      shopType: s.shopType,
      doorX: s.dx,
      doorZ: s.dz,
    });
  }

  // --- 8. 50 EXPANDED CITIES (Houses, Churches, Commercial Towers, Markets, Restaurants, Banks) ---
  const housePalette: Array<[number, number]> = [
    [0xfef3c7, 0xb45309],
    [0xe0f2fe, 0x0369a1],
    [0xdcfce7, 0x15803d],
    [0xffedd5, 0xc2410c],
    [0xfce7f3, 0x9d174d],
    [0xf1f5f9, 0x334155],
    [0xfef9c3, 0xa16207],
  ];

  // Real-world architecture palettes: [facade colours], [roof / trim accents]

  // 20 ring slots in a band 234-290 m out from the centre, leaving the central avenues clear
  const RING_SLOTS: Array<{ ox: number; oz: number; inner: boolean; corner: boolean }> = [];
  for (const side of [-1, 1]) {
    for (const o of [-250, -170, -90, 90, 170, 250]) {
      RING_SLOTS.push({ ox: o, oz: side * 262, inner: Math.abs(o) === 90, corner: Math.abs(o) === 250 });
    }
    for (const o of [-170, -90, 90, 170]) {
      RING_SLOTS.push({ ox: side * 262, oz: o, inner: Math.abs(o) === 90, corner: false });
    }
  }

  /** Largest square house plot at this spot that keeps off the streets, or 0 when there is no room. */
  const plotHalf = (x: number, z: number, want: number): number => {
    for (const k of [1, 0.82, 0.66, 0.5]) {
      const h = want * k;
      if (h >= Math.min(9, want * 0.8) && footprintClearOfRoads(x, z, h, h)) return h;
    }
    return 0;
  };

  const addTownRing = (city: SatelliteCitySeed, idx: number) => {
    const culture: CityCulture = city.culture ?? 'west-africa';
    const tier = city.tier ?? 1;
    const pal = CULTURE_PALETTES[culture];
    RING_SLOTS.forEach((slot, si) => {
      const h = (idx * 131 + si * 977) % 1000; // deterministic 0..999
      const bx = city.x + slot.ox;
      const bz = city.z + slot.oz;
      const ringLook = cityLookFor(city);
      const wall = (ringLook.walls ?? pal.walls)[(idx + si) % (ringLook.walls ?? pal.walls).length];
      const accent = (ringLook.roofs ?? pal.accents)[(idx + si) % (ringLook.roofs ?? pal.accents).length];
      let style: BuildingCollider['style'] = 'house';
      let height = 8;
      let half = 26;
      let label = `${city.name} Residence`;

      const look = cityLookFor(city);
      if (slot.inner && tier >= 2 && (h % 100) / 100 < look.towerChance) {
        style = 'skyscraper';
        half = 24;
        height = look.tower[0] + ((h % 97) / 97) * (look.tower[1] - look.tower[0]) * 0.8;
        label = `${city.name} Financial Tower`;
      } else if (look.walls && !slot.corner) {
        // Cities with a signature street look (Paris, London, Rome, ...) keep it out to the edge
        style = look.midStyles[si % look.midStyles.length];
        height = look.mid[0] + ((h % 89) / 89) * (look.mid[1] - look.mid[0]);
        label = `${city.name} ${style === 'shops' ? 'Shops' : 'Apartments'}`;
      } else if (culture === 'europe') {
        if (slot.inner) {
          style = 'shops';
          height = 13 + (h % 3) * 3;
          label = `${city.name} High Street`;
        } else if (slot.corner || h % 3 === 0) {
          style = tier >= 2 ? 'apartment' : 'townhouse';
          height = tier >= 2 ? 18 + (h % 4) * 3 : 11;
          label = style === 'apartment' ? `${city.name} Apartments` : `${city.name} Terrace`;
        } else {
          style = 'townhouse';
          height = 10 + (h % 3);
          label = `${city.name} Terrace`;
        }
      } else if (slot.inner) {
        style = h % 2 === 0 ? 'shops' : 'apartment';
        height = style === 'shops' ? 10 + (h % 3) * 3 : 15 + (h % 5) * 3 + (tier - 1) * 6;
        label = style === 'shops' ? `${city.name} Shopping Street` : `${city.name} Apartments`;
      } else if (slot.corner) {
        style = culture === 'middle-east' && tier >= 2 ? 'villa' : 'house';
        height = style === 'villa' ? 9 : 6.5 + (h % 3) * 0.8;
        half = 22;
        label = `${city.name} Residence`;
      } else {
        const r = h % 4;
        if (tier >= 2 && r < 2) {
          style = 'apartment';
          height = 12 + (h % 6) * 3 + (tier - 1) * 6 + (culture === 'east-asia' ? 15 : 0);
          label = `${city.name} Apartments`;
        } else if (r === 2) {
          style = 'shops';
          height = 7.5 + (h % 2) * 3;
          label = `${city.name} Corner Shops`;
        } else {
          style = 'house';
          height = 6.5 + (h % 3) * 0.8;
          half = 22;
          label = `${city.name} Residence`;
        }
      }

      if (style === 'house') half = 8 + (h % 3);
      else if (style === 'villa') half = 11 + (h % 3);
      else half = Math.min(half, 20);
      half = plotHalf(bx, bz, half);
      if (!half) return;
      addB({
        id: `${city.id}-ring-${si}`,
        minX: bx - half,
        maxX: bx + half,
        minZ: bz - half,
        maxZ: bz + half,
        baseY: baseTerrainHeightAt(bx, bz),
        height,
        style,
        color: style === 'skyscraper' ? ringLook.glass[si % ringLook.glass.length] : wall,
        accentColor: style === 'skyscraper' ? ringLook.glassTrim : accent,
        label,
        culture,
      });
    });
  };

  // Lots between the central avenues (x = cx, z = cz) and the loop roads (±115).
  const INFILL_LOTS: Array<{ ox: number; oz: number; core: boolean }> = [];
  for (const ox of [-185, -140, 140, 185]) for (const oz of [-190, -150, -80, -40, 40, 80, 150, 190]) INFILL_LOTS.push({ ox, oz, core: false });
  for (const ox of [-80, -40, 40, 80]) for (const oz of [-185, -140, 140, 185]) INFILL_LOTS.push({ ox, oz, core: Math.abs(ox) === 40 });

  const addCityInfill = (city: SatelliteCitySeed, idx: number) => {
    const look = cityLookFor(city);
    const pal = CULTURE_PALETTES[city.culture ?? 'west-africa'];
    const seed = hashString(city.id);
    INFILL_LOTS.forEach((lot, li) => {
      const r = rand01(seed + li * 7919);
      const r2 = rand01(seed * 3 + li * 104729);
      if (r > look.density) return;
      // Distance from the centre in "lots": towers cluster in the middle
      const centrality = 1 - Math.min(1, (Math.abs(lot.ox) + Math.abs(lot.oz)) / 380);
      const towerOdds = look.towerChance * (0.35 + centrality * 1.3);
      const jitterX = (rand01(seed + li * 31) - 0.5) * 4;
      const jitterZ = (rand01(seed + li * 37) - 0.5) * 4;
      // Lots sit between roads: never wider than 17 m from their centre
      let half = Math.min(17, look.lotHalf[0] + rand01(seed + li * 41) * (look.lotHalf[1] - look.lotHalf[0]));
      const bx = city.x + lot.ox + jitterX;
      const bz = city.z + lot.oz + jitterZ;
      half = plotHalf(bx, bz, half);
      if (!half) return;
      let style: BuildingCollider['style'];
      let height: number;
      let color: number;
      let accent: number;
      let label: string;
      if (r2 < towerOdds) {
        style = 'skyscraper';
        height = look.tower[0] + rand01(seed + li * 53) * (look.tower[1] - look.tower[0]) * (0.5 + centrality * 0.7);
        color = look.glass[li % look.glass.length];
        accent = look.glassTrim;
        label = `${city.name} Tower`;
      } else {
        style = look.midStyles[li % look.midStyles.length];
        height = look.mid[0] + rand01(seed + li * 59) * (look.mid[1] - look.mid[0]);
        if (style === 'house' || style === 'villa') height = Math.min(height, 9);
        color = look.walls ? look.walls[(li + idx) % look.walls.length] : pal.walls[(li + idx) % pal.walls.length];
        accent = look.roofs ? look.roofs[li % look.roofs.length] : pal.accents[li % pal.accents.length];
        if (style === 'house') half = Math.min(half, 9);
        else if (style === 'villa') half = Math.min(half, 12);
        label = style === 'skyscraper' ? `${city.name} Offices` : style === 'shops' ? `${city.name} Shops` : style === 'house' || style === 'villa' ? `${city.name} Residence` : `${city.name} Apartments`;
      }
      addB({
        id: `${city.id}-blk-${li}`,
        minX: bx - half,
        maxX: bx + half,
        minZ: bz - half,
        maxZ: bz + half,
        baseY: baseTerrainHeightAt(bx, bz),
        height: Math.round(height * 10) / 10,
        style,
        color,
        accentColor: accent,
        label,
        culture: city.culture,
      });
    });
  };

  ALL_SATELLITE_CITIES.forEach((city, idx) => {
    const cx = city.x;
    const cz = city.z;
    const bY = baseTerrainHeightAt(cx, cz);

    // 1. Iconic City Church / Mosque / Launchpad Tower
    if (city.isSpaceport) {
      addB({
        id: `${city.id}-launchpad`,
        minX: cx + 22,
        maxX: cx + 52,
        minZ: cz - 46,
        maxZ: cz - 14,
        baseY: bY,
        height: 24,
        style: 'launchpad',
        color: 0xe2e8f0,
        accentColor: 0xf59e0b,
        label: `${city.name} Launch Complex`,
      });
    } else if (city.culture === 'middle-east' || city.culture === 'north-africa' || city.culture === 'south-asia') {
      addB({
        id: `${city.id}-church`,
        minX: cx + 22,
        maxX: cx + 68,
        minZ: cz - 78,
        maxZ: cz - 32,
        baseY: bY,
        height: 18,
        style: 'mosque',
        color: 0xf5f0e6,
        accentColor: city.culture === 'south-asia' ? 0xea580c : 0x0d9488,
        label: city.culture === 'south-asia' ? `${city.name} Heritage Temple & Mosque` : `${city.name} Grand Mosque`,
      });
    } else if (city.culture === 'east-asia' || city.culture === 'southeast-asia') {
      addB({
        id: `${city.id}-church`,
        minX: cx + 22,
        maxX: cx + 68,
        minZ: cz - 78,
        maxZ: cz - 32,
        baseY: bY,
        height: 16,
        style: 'palace',
        color: 0xb91c1c,
        accentColor: city.culture === 'southeast-asia' ? 0xeab308 : 0x1f2937,
        label: city.culture === 'southeast-asia' ? `${city.name} Royal Temple` : `${city.name} Heritage Temple`,
      });
    } else {
      addB({
        id: `${city.id}-church`,
        minX: cx + 22,
        maxX: cx + 68,
        minZ: cz - 78,
        maxZ: cz - 32,
        baseY: bY,
        height: 17,
        style: 'church',
        color: 0xf8fafc,
        accentColor: city.biome === 'savanna' ? 0xd97706 : city.biome === 'forest' ? 0x16a34a : 0x0ea5e9,
        label: city.culture === 'europe' || city.culture === 'latin-america' ? `${city.name} Cathedral` : `${city.name} Grace Cathedral`,
        enterable: true,
        shopType: 'church',
        doorX: cx + 16,
        doorZ: cz - 55,
      });
    }

    // 2. Enterable Regional Restaurant OR Commercial Bank / Armory
    const lowRiseCity = cityLookFor(city).towerChance < 0.08;
    const useBank = idx % 3 === 1;
    const useArmory = idx % 4 === 2;
    addB({
      id: `${city.id}-diner`,
      minX: cx - 72,
      maxX: cx - 22,
      minZ: cz + 24,
      maxZ: cz + 72,
      baseY: bY,
      height: 10,
      style: 'diner',
      color: 0xfef3c7,
      accentColor: 0x16a34a,
      label: `${city.name} Restaurant`,
      culture: city.culture,
      enterable: true,
      shopType: 'chopbar',
      doorX: cx - 16,
      doorZ: cz + 48,
    });

    addB({
      id: `${city.id}-civic`,
      minX: cx - 74,
      maxX: cx - 22,
      minZ: cz - 82,
      maxZ: cz - 26,
      baseY: bY,
      height: lowRiseCity ? 22 : useBank ? 36 : city.country && city.country !== 'Ghana' ? 32 : 26,
      style: lowRiseCity ? 'artdeco' : useBank || (city.country && city.country !== 'Ghana') ? 'skyscraper' : city.biome === 'savanna' ? 'mosque' : 'artdeco',
      color: useBank ? 0x3b4d63 : 0xfde68a,
      accentColor: useBank ? 0xf59e0b : 0xef4444,
      label: useBank ? `${city.name} Commercial Bank` : useArmory ? `${city.name} Tactical Post` : `${city.name} Civic Plaza`,
      culture: city.culture,
      enterable: useBank || useArmory,
      shopType: useBank ? 'bank' : useArmory ? 'armory' : undefined,
      ...(useBank || useArmory ? { doorX: cx - 16, doorZ: cz - 54 } : {}),
    });

    // 3. Real-world landmark (Eiffel Tower, Big Ben, ...) or Central Market Hall / Skyscraper
    const landmark = LANDMARKS.find((l) => l.cityId === city.id);
    if (landmark) {
      addB({
        id: `${city.id}-landmark`,
        minX: cx + 22,
        maxX: cx + 76,
        minZ: cz + 24,
        maxZ: cz + 78,
        baseY: bY,
        height: landmark.height,
        style: 'landmark',
        landmark: landmark.kind,
        color: 0xe7dcc4,
        accentColor: 0xeab308,
        label: `${landmark.name} · ${city.name}`,
      });
    } else addB({
      id: `${city.id}-center`,
      minX: cx + 22,
      maxX: cx + 76,
      minZ: cz + 24,
      maxZ: cz + 78,
      baseY: bY,
      height: idx % 2 === 0 && !city.country ? 12 : lowRiseCity ? 20 : 34,
      style: idx % 2 === 0 && !city.country ? 'market' : lowRiseCity ? 'shops' : 'skyscraper',
      color: idx % 2 === 0 && !city.country ? 0xc2410c : 0x475569,
      accentColor: 0xfacc15,
      label: `${city.name} Central Plaza`,
      culture: city.culture,
    });

    // Small towns stop here: their houses are streamed in along the lanes (countryside.ts)
    if (city.isTown) return;

    // 4. Dense blocks between the avenues, shaped by the city's real skyline (see cityLookFor)
    addCityInfill(city, idx);

    // 5. Outer ring of town blocks (20 per city), styled by the city's real-world architecture
    addTownRing(city, idx);
  });

  // Black Star Orbital Spaceport Gantry beside Kotoka Airport
  addB({
    id: 'kotoka-spaceport-gantry',
    minX: 540,
    maxX: 562,
    minZ: -272,
    maxZ: -248,
    baseY: 0.14,
    height: 26,
    style: 'launchpad',
    color: 0xe2e8f0,
    accentColor: 0xf59e0b,
    label: 'Black Star Spaceport Launchpad',
  });

  return buildings;
}

/** Evenly spread places on the pavement beside a city's streets (trees, lamps, benches). */
export function kerbSpots(cityId: string, every: number, max: number, phase: number): Array<[number, number]> {
  const plan = CITY_PLANS.get(cityId);
  if (!plan) return [];
  const all: Array<[number, number]> = [];
  let run = every * (0.4 + phase * 0.5);
  let side = 1;
  for (const s of plan.streets) {
    const l = Math.hypot(s.x2 - s.x1, s.z2 - s.z1);
    const nx = -(s.z2 - s.z1) / (l || 1);
    const nz = (s.x2 - s.x1) / (l || 1);
    for (; run < l; run += every) {
      side = -side;
      const o = (s.width * 0.5 + 1.5) * side;
      const x = s.x1 + ((s.x2 - s.x1) * run) / l + nx * o;
      const z = s.z1 + ((s.z2 - s.z1) * run) / l + nz * o;
      if (distanceToNearestRoadEdge(x, z) > 1.1) all.push([x, z]);
    }
    run -= l;
  }
  if (all.length <= max) return all;
  return Array.from({ length: max }, (_, i) => all[Math.floor((i * all.length) / max)]);
}

function authored_createWorldProps(): PropCollider[] {
  const props: PropCollider[] = [];
  let pid = 0;

  const isClearOfRoads = (x: number, z: number) => {
    // Keep all 3 airport runways & open aprons completely free of trees/poles
    if (x >= 425 && x <= 535 && z >= -340 && z <= 240) return false;
    if (x >= -605 && x <= -515 && z >= 60 && z <= 450) return false;
    if (x >= -305 && x <= -215 && z >= -720 && z <= -300) return false;

    return distanceToNearestRoadEdge(x, z) > 3.2;
  };

  // Accra & Kumasi Tropical Boulevard Palms
  for (let z = -150; z <= 150; z += 30) {
    if (Math.abs(z) < 15 || Math.abs(z - 80) < 15 || Math.abs(z + 80) < 15) continue;
    props.push({ id: `palm-${pid++}`, x: 11.5, z, radius: 0.42, height: 7.2, kind: 'palm' });
    props.push({ id: `palm-${pid++}`, x: -11.5, z, radius: 0.42, height: 7.2, kind: 'palm' });
    props.push({ id: `palm-${pid++}`, x: -308, z, radius: 0.42, height: 7.2, kind: 'palm' });
  }

  // Makola Market, Kejetia Market, Tamale & Takoradi Market Stalls + Traders!
  const stallSpots: Array<[number, number, string]> = [
    [-64, 66, 'Makola Waakye & Jollof'],
    [-64, 94, 'Makola Kente Cloth'],
    [-96, 66, 'Makola MoMo & Gear'],
    [-96, 94, 'Makola Spices & Fruit'],
    [-424, -14, 'Kejetia Fresh Tilapia'],
    [-424, 14, 'Kejetia Kente Weavers'],
    [-396, -14, 'Kejetia Tactical Surplus'],
    [-396, 14, 'Kejetia Herbal Tonic'],
    [-20, -356, 'Tamale Shea & Grill'],
    [20, -356, 'Tamale Leather & Gear'],
    [-446, 326, 'Takoradi Market Stall'],
    [-414, 326, 'Takoradi Grill & Provisions'],
  ];
  for (const [sx, sz, label] of stallSpots) {
    props.push({ id: `stall-${pid++}`, x: sx, z: sz, radius: 1.4, height: 2.8, kind: 'stall', label });
  }

  // MoMo / Telecom Kiosks across core cities
  const kiosks: Array<[number, number, string]> = [
    [-12, 16, 'Accra MoMo Kiosk'],
    [13, -18, 'Osu Top-Up Stand'],
    [-338, 22, 'Adum MoMo Booth'],
    [-16, -424, 'Tamale MoMo Stand'],
    [-346, 355, 'Takoradi MoMo Hub'],
    [344, 275, 'Tema Port Kiosk'],
  ];
  for (const [kx, kz, label] of kiosks) {
    props.push({ id: `kiosk-${pid++}`, x: kx, z: kz, radius: 0.85, height: 2.5, kind: 'kiosk', label });
  }

  // Aburi Highlands Lush Pines & Mountain Trees
  for (let x = 305; x <= 535; x += 26) {
    for (let z = -470; z <= 50; z += 30) {
      const px = x + ((x * 13 + z * 7) % 9);
      const pz = z + ((x * 5 + z * 11) % 9);
      if (!isClearOfRoads(px, pz)) continue;
      if (px >= 386 && px <= 450 && pz >= -352 && pz <= -150) continue;
      if (px >= 304 && px <= 350 && pz >= -352 && pz <= -292) continue;
      props.push({ id: `pine-${pid++}`, x: px, z: pz, radius: 0.65, height: 8.5, kind: 'pine' });
    }
  }

  // Tamale & Western Savanna Baobabs + Boulders
  for (let x = -220; x <= 190; x += 44) {
    for (let z = -555; z <= -255; z += 44) {
      const bx = x + ((x * 7 + z * 13) % 12);
      const bz = z + ((x * 11 + z * 3) % 12);
      if (!isClearOfRoads(bx, bz)) continue;
      if (Math.abs(bx) < 95 && bz < -355 && bz > -510) continue;
      props.push({
        id: `bao-${pid++}`,
        x: bx,
        z: bz,
        radius: 1.15,
        height: 9.5,
        kind: (pid % 3 === 0 ? 'boulder' : 'baobab'),
      });
    }
  }

  // Rural Savannah Corridor Trees between Accra and Kumasi
  for (let z = -200; z <= 220; z += 34) {
    for (const x of [-212, -192, -555]) {
      if (!isClearOfRoads(x, z)) continue;
      props.push({ id: `baobab-cor-${pid++}`, x, z, radius: 1.0, height: 9.0, kind: 'baobab' });
    }
  }

  // Props across all Ghana + International Cities (biome trees, market stalls, kiosks)
  for (const city of ALL_SATELLITE_CITIES) {
    const treeKind: PropCollider['kind'] =
      city.biome === 'savanna' ? 'baobab' : city.biome === 'volta' ? 'pine' : 'palm';

    props.push({ id: `stall-${pid++}`, x: city.x + 14, z: city.z + 16, radius: 1.4, height: 2.8, kind: 'stall', label: `${city.name} Market Stall` });
    const kioskName = !city.country || city.culture === 'west-africa' ? 'MoMo Kiosk' : 'News Kiosk';
    props.push({ id: `kiosk-${pid++}`, x: city.x - 14, z: city.z - 16, radius: 0.85, height: 2.5, kind: 'kiosk', label: `${city.name} ${kioskName}` });

    for (const spot of kerbSpots(city.id, 34, 12, 0)) {
      props.push({
        id: `tree-${pid++}`,
        x: spot[0],
        z: spot[1],
        radius: treeKind === 'baobab' ? 1.0 : 0.55,
        height: treeKind === 'baobab' ? 9.2 : 7.8,
        kind: treeKind,
      });
    }
  }

  return props;
}

function authored_createInitialVehicles(): VehicleState[] {
  const make = (
    id: string,
    kind: VehicleKind,
    x: number,
    z: number,
    heading: number,
    isNpcTraffic = false,
    isPoliceChaser = false,
    npcTargetIdx = 0,
    hasDriver = isNpcTraffic || isPoliceChaser,
    driverPersonality: 'civilian' | 'armed' | 'police' = isPoliceChaser ? 'police' : 'civilian',
  ): VehicleState => ({
    id,
    spec: VEHICLE_SPECS[kind],
    x,
    y: VEHICLE_SPECS[kind].isWatercraft ? -0.36 : groundHeightAt(x, z),
    z,
    vy: 0,
    heading,
    speed: 0,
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
    health: 130,
    destroyed: false,
    respawnTimer: 0,
    hasDriver,
    driverEliminated: !hasDriver,
    driverHp: driverPersonality === 'police' ? 140 : driverPersonality === 'armed' ? 120 : 90,
    driverPersonality,
  });

  const atCity = (id: string, kind: VehicleKind, cityId: string, ox: number, oz: number, heading = 0): VehicleState => {
    const c = ALL_SATELLITE_CITIES.find((sc) => sc.id === cityId);
    return make(id, kind, (c?.x ?? 0) + ox, (c?.z ?? 0) + oz, heading);
  };

  return [
    // Hero & Starter Parked Cars and Motorcycles across all cities
    make('hero-banshee', 'banshee', 5.5, 11, 0),
    make('accra-police-parked', 'interceptor', -5.5, 11, 0),
    make('hero-cheetah', 'cheetah', -5.5, -16, Math.PI),
    make('accra-taxi-parked', 'taxi', -74, 18, 0),
    make('accra-okada-parked', 'okada', 9.5, -18, 0),
    make('kumasi-cruiser', 'cruiser', -325, 16, 0),
    make('kumasi-superbike-parked', 'superbike', -314, 16, 0),
    make('tamale-cruiser', 'cruiser', 6, -420, Math.PI),
    make('tamale-okada-parked', 'okada', -8, -420, Math.PI),
    make('takoradi-police', 'interceptor', -326, 344, Math.PI / 2),
    make('tema-trotro-parked', 'trotro', 366, 286, 0),
    make('aburi-cheetah', 'cheetah', 366, -246, 0),

    // Kotoka International Airport & Regional Airport Fleets (Parked + Live Scheduled Departures/Arrivals)
    make('kotoka-plane-runway', 'airplane', 480, -28, 0),
    make('kotoka-jet-gate1', 'jetliner', 448, -68, Math.PI / 2),
    make('kotoka-plane-apron', 'airplane', 448, 12, Math.PI / 2),
    make('kotoka-plane-hangar', 'airplane', 432, 78, Math.PI / 2),
    make('kotoka-ai-flight-1', 'jetliner', 480, -180, 0, true, false, 0, true, 'civilian'),
    make('kotoka-ai-flight-2', 'airplane', 480, 120, Math.PI, true, false, 1, true, 'civilian'),
    make('kumasi-plane-runway', 'airplane', -560, 145, 0),
    make('kumasi-jet-gate', 'jetliner', -538, 118, -Math.PI / 2),
    make('kumasi-ai-flight', 'airplane', -560, 260, Math.PI, true, false, 2, true, 'civilian'),
    make('tamale-plane-runway', 'airplane', -260, -545, 0),
    make('tamale-jet-gate', 'jetliner', -236, -572, -Math.PI / 2),

    // Volta Boat Marina & River Watercraft (Speedboats & Black Star Ferry Ships)
    make('volta-boat-marina-1', 'boat', 228.5, -27.5, 0),
    make('volta-boat-marina-2', 'boat', 229.5, -36, Math.PI),
    make('volta-ship-marina-1', 'ship', 240, -48, 0),
    make('volta-boat-south-1', 'boat', 246, 105, Math.PI),
    make('volta-ship-cruise-1', 'ship', 245, 40, 0, true, false, 0, true, 'civilian'),
    make('volta-boat-cruise-2', 'boat', 242, -160, Math.PI, true, false, 1, true, 'civilian'),
    make('volta-ship-north', 'ship', 245, -500, 0),
    make('volta-boat-south-lake', 'boat', 245, 540, Math.PI),

    // Live Moving Ghanaian Traffic (Taxis, Trotros, Sedans, SUVs, Okadas, Sports, GPS Police)
    make('traf-accra-taxi-1', 'taxi', 3.5, -90, 0, true, false, 0, true, 'civilian'),
    make('traf-accra-okada-1', 'okada', 3.5, -30, 0, true, false, 0, true, 'civilian'),
    make('traf-accra-trotro-1', 'trotro', -3.5, 90, Math.PI, true, false, 2, true, 'civilian'),
    make('traf-accra-sedan-1', 'sedan', -76.5, -60, 0, true, false, 1, true, 'civilian'),
    make('traf-accra-gps-1', 'interceptor', -151.5, 50, 0, true, false, 3, true, 'police'),
    make('traf-hwy-kumasi-1', 'trotro', -140, 3.5, -Math.PI / 2, true, false, 3, true, 'civilian'),
    make('traf-hwy-kumasi-2', 'taxi', -260, -3.5, Math.PI / 2, true, false, 5, true, 'civilian'),
    make('traf-kumasi-1', 'taxi', -316.5, -70, 0, true, false, 6, true, 'civilian'),
    make('traf-kumasi-okada', 'okada', -316.5, 30, 0, true, false, 6, true, 'civilian'),
    make('traf-kumasi-2', 'cruiser', -406.5, 70, Math.PI, true, false, 7, true, 'civilian'),
    make('traf-kumasi-gps', 'interceptor', -323.5, 130, 0, true, false, 8, true, 'police'),
    make('traf-tamale-1', 'trotro', 3.5, -340, Math.PI, true, false, 9, true, 'civilian'),
    make('traf-tamale-2', 'cruiser', 60, -440, -Math.PI / 2, true, false, 10, true, 'civilian'),
    make('traf-takoradi-1', 'taxi', -320, 440, Math.PI / 2, true, false, 11, true, 'civilian'),
    make('traf-takoradi-2', 'trotro', -426, 360, 0, true, false, 11, true, 'civilian'),
    make('traf-tema-1', 'cruiser', 363.5, 220, 0, true, false, 13, true, 'civilian'),
    make('traf-tema-gps', 'interceptor', 120, 160, Math.PI / 2, true, false, 14, true, 'police'),
    make('traf-aburi-1', 'banshee', 356.5, -180, Math.PI, true, false, 15, true, 'civilian'),

    // Rideable Orbital Launch Rockets at Ghana & International Spaceports
    make('rocket-kotoka', 'rocket', 575, -245, 0),
    atCity('rocket-usa', 'rocket', 'cape-canaveral', 35, 15),
    atCity('rocket-paris', 'rocket', 'paris', 35, 15),
    atCity('rocket-tokyo', 'rocket', 'tokyo', 35, 15),

    // Parked vehicles on the kerbs of major international cities' central avenues
    atCity('nyc-taxi', 'taxi', 'new-york', 15, 40),
    atCity('nyc-cheetah', 'cheetah', 'new-york', -15, -40, Math.PI),
    atCity('tokyo-superbike', 'superbike', 'tokyo', 15, 40),
    atCity('london-banshee', 'banshee', 'london', 15, 40),
    atCity('london-taxi', 'taxi', 'london', -15, -40, Math.PI),
    atCity('lagos-trotro', 'trotro', 'lagos', 15, 40),
    atCity('dubai-cheetah', 'cheetah', 'dubai', 15, 40),
    atCity('nairobi-cruiser', 'cruiser', 'nairobi', 15, 40),
    atCity('la-banshee', 'banshee', 'los-angeles', 15, 40),
    atCity('sydney-cruiser', 'cruiser', 'sydney', 15, 40),
    atCity('rio-sedan', 'sedan', 'rio', 15, 40),
    atCity('mumbai-taxi', 'taxi', 'mumbai', 15, 40),
  ];
}

export function isOnRoad(x: number, z: number): boolean {
  return distanceToNearestRoadEdge(x, z) <= 0;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

const TRUNK_X_CORRIDORS = [-5600, -4500, -3400, -2300, -1200, 0, 1200, 2300, 3400, 4500, 5600];
const TRUNK_Z_CORRIDORS = [-5600, -4400, -3200, -2000, -1000, 0, 1000, 2000, 3200, 4400];

// Smooth landscape elevation across Savanna, Urban Plains, Volta River, Airports & Aburi Highlands
function authoredBaseTerrainHeightAt(x: number, z: number): number {
  // Keep Kotoka, Kumasi, and Tamale International Airport runways & aprons completely level!
  if (
    (x >= 452 && x <= 515 && z >= -305 && z <= 215) ||
    (x >= 420 && x <= 465 && z >= -120 && z <= 135)
  ) {
    return 0.14;
  }
  if (x >= -605 && x <= -490 && z >= 65 && z <= 445) return 0.14;
  if (x >= -305 && x <= -190 && z >= -715 && z <= -305) return 0.14;

  let h = 0.14;

  // Aburi Highlands & Akuapem Ridge (North of Kotoka: X in 285..530, Z <= -120)
  const eastFactor = smoothstep(285, 355, x) * smoothstep(-100, -185, z);
  if (eastFactor > 0 && x < 720 && z > -650) {
    const ridgeWave =
      4.2 +
      Math.sin(x * 0.022) * 2.2 +
      Math.cos(z * 0.025) * 2.0 +
      Math.sin((x - z) * 0.015) * 1.4;
    const distToRoad = Math.min(
      Math.abs(x - 360),
      Math.abs(x - 480),
      Math.abs(z - -250),
      Math.abs(z - -390),
      Math.abs(z - -80),
    );
    const roadFlat = smoothstep(8, 28, distToRoad);
    h += eastFactor * (2.6 + ridgeWave * (0.28 + 0.72 * roadFlat));
  }

  // Tamale & Northern Savanna gentle rolling red-earth plateaus (Z <= -220)
  const northFactor = smoothstep(-220, -300, z);
  if (northFactor > 0) {
    // Smoothly flatten along all regional trunk highways and inside satellite town grids
    let distToTrunk = Math.min(
      Math.abs(z - -340),
      Math.abs(z - -440),
      Math.abs(z - -520),
    );
    for (let i = 0; i < TRUNK_X_CORRIDORS.length; i++) {
      const d = Math.abs(x - TRUNK_X_CORRIDORS[i]);
      if (d < distToTrunk) distToTrunk = d;
    }
    for (let i = 0; i < TRUNK_Z_CORRIDORS.length; i++) {
      const d = Math.abs(z - TRUNK_Z_CORRIDORS[i]);
      if (d < distToTrunk) distToTrunk = d;
    }

    const inSatellitePlaza = cityBlockAt(x, z) !== null;

    if (inSatellitePlaza) {
      h += northFactor * 0.42;
    } else {
      const savannaWave = 1.05 + Math.sin(x * 0.024) * 0.8 + Math.cos(z * 0.028) * 0.7;
      const roadFlat = smoothstep(10, 30, distToTrunk);
      h += northFactor * (0.42 + savannaWave * roadFlat);
    }
  }

  return h;
}

function authoredIsVoltaBridgeDeck(x: number, z: number): boolean {
  if (x >= 205 && x <= 285) {
    if (Math.abs(z - -80) <= 8.0) return true; // Adomi Arch Bridge
    if (Math.abs(z - 160) <= 8.5) return true; // Lower Volta Bridge
    if (Math.abs(z - 440) <= 8.5) return true; // Southern Volta Causeway
    // Regional Trans-Highway Bridges over Volta
    for (const bz of [-5600, -4400, -3200, -2000, -1000, 1000, 2000, 3200, 4400]) {
      if (Math.abs(z - bz) <= 9.5) return true;
    }
  }
  return false;
}

function authoredIsInVoltaWater(x: number, z: number): boolean {
  // Winding Volta River channel around X=245 +/- 28 (keep pier clear)
  if (x <= 224 && Math.abs(z - -30) <= 5.5) return false;
  const riverCenterX = 245 + Math.sin(z * 0.012) * 16;
  return Math.abs(x - riverCenterX) < 28 && !authoredIsVoltaBridgeDeck(x, z);
}

function authoredGroundHeightAt(x: number, z: number, wx: number, wz: number): number {
  // 1. Stunt Ramps
  for (const ramp of AUTHORED_STUNT_RAMPS) {
    const dx = x - ramp.x;
    const dz = z - ramp.z;
    const cos = Math.cos(-ramp.heading);
    const sin = Math.sin(-ramp.heading);
    const localX = dx * cos - dz * sin;
    const localZ = dx * sin + dz * cos;
    if (Math.abs(localX) <= ramp.width * 0.5 && Math.abs(localZ) <= ramp.length * 0.5) {
      const base = authoredBaseTerrainHeightAt(ramp.x, ramp.z);
      const t = (localZ + ramp.length * 0.5) / ramp.length;
      return Math.max(base, base + t * ramp.height);
    }
  }

  // 1b. Volta Boat Marina Timber Pier & T-Jetty Deck
  if (
    (x >= 200 && x <= 226 && Math.abs(z - -30) <= 3.9) ||
    (x >= 221.8 && x <= 226.2 && z >= -43 && z <= -17)
  ) {
    return 0.44;
  }

  // 2. Adomi Arch Bridge (Z = -80), Lower Volta Bridges & Regional Crossings
  if (x >= 205 && x <= 285) {
    if (Math.abs(z - -80) <= 8.0) {
      const t = (x - 205) / 80;
      return 0.25 + Math.sin(t * Math.PI) * 3.4;
    }
    if (Math.abs(z - 160) <= 8.5 || Math.abs(z - 440) <= 8.5) {
      const t = (x - 205) / 80;
      return 0.2 + Math.sin(t * Math.PI) * 2.1;
    }
    for (const bz of [-5600, -4400, -3200, -2000, -1000, 1000, 2000, 3200, 4400]) {
      if (Math.abs(z - bz) <= 9.5) {
        const t = (x - 205) / 80;
        return authoredBaseTerrainHeightAt(x, z) + Math.sin(t * Math.PI) * 2.4;
      }
    }
  }

  // 3. Volta River bed
  const riverCenterX = 245 + Math.sin(z * 0.012) * 16;
  if (Math.abs(x - riverCenterX) < 30) {
    const d = Math.abs(x - riverCenterX) / 30;
    return -1.8 * (1 - d * d) + 0.14 * d * d;
  }

  // 4. Flat paved road surface in major flat city centers
  if (x >= -190 && x <= 190 && z >= -190 && z <= 190) {
    return isOnRoad(wx, wz) ? 0.0 : 0.14;
  }
  if (x <= -210 && x >= -600 && z >= -190 && z <= 520) {
    return isOnRoad(wx, wz) ? 0.0 : 0.14;
  }
  if (x >= 285 && x <= 580 && z >= 140 && z <= 560) {
    return isOnRoad(wx, wz) ? 0.0 : 0.2;
  }

  // 5. Real-world coastlines: beaches slope into the open ocean outside the home region
  const sea = oceanGroundAt(wx, wz);
  let land = authoredBaseTerrainHeightAt(x, z);
  // high ground comes down to the river in a bank, not a sheer wall
  const fromRiver = Math.abs(x - riverCenterX) - 30;
  if (land > 0.6 && fromRiver < 46) land = 0.14 + (land - 0.14) * smoothstep(0, 46, fromRiver);
  return sea !== null ? Math.min(sea, land) : land;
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

export function getDistrictDetails(x: number, z: number): { district: string; country: string } {
  // Core 6 metropolitan areas (exact district precision)
  const coreSrc = toCoreSource(x, z);
  if (coreSrc) {
    const { x, z } = coreSrc;
    if (x >= -620 && x <= 620 && z >= -720 && z <= 570) {
    if (x >= 530 && x <= 610 && z >= -285 && z <= -205) return { district: 'Black Star Spaceport · Accra', country: 'Ghana' };
    if (x >= 200 && x <= 285 && Math.abs(z - -30) < 18) return { district: 'Volta Boat Marina · Adomi', country: 'Ghana' };
    if (x >= 205 && x <= 285 && Math.abs(z - -80) < 20) return { district: 'Adomi Bridge · Volta', country: 'Ghana' };
    if (
      (x >= 445 && x <= 530 && z >= -295 && z <= 220) ||
      (x >= 355 && x <= 445 && z >= -110 && z <= 140)
    ) {
      return { district: 'Kotoka Int. Airport · Accra', country: 'Ghana' };
    }
    if (x >= -605 && x <= -495 && z >= 65 && z <= 440) return { district: 'Kumasi Int. Airport', country: 'Ghana' };
    if (x >= -305 && x <= -195 && z >= -710 && z <= -310) return { district: 'Tamale Int. Airport', country: 'Ghana' };
    if (x >= 285 && z < 120) return { district: 'Aburi Highlands', country: 'Ghana' };
    if (x >= 285 && z >= 120) return { district: 'Tema Industrial City', country: 'Ghana' };
    if (z <= -240) {
      if (z <= -430) return { district: 'Tamale Central', country: 'Ghana' };
      return { district: 'Tamale Savanna', country: 'Ghana' };
    }
    if (x <= -210 && z >= 230) {
      if (x <= -380) return { district: 'Takoradi Market Circle', country: 'Ghana' };
      return { district: 'Takoradi Metro', country: 'Ghana' };
    }
    if (x <= -210) {
      if (x <= -385 && Math.abs(z) < 95) return { district: 'Kejetia · Kumasi', country: 'Ghana' };
      if (x <= -420 && z < -80) return { district: 'Manhyia · Kumasi', country: 'Ghana' };
      return { district: 'Adum · Kumasi', country: 'Ghana' };
    }
    if (x >= 70 && Math.abs(z) < 60) return { district: 'Independence Sq · Accra', country: 'Ghana' };
    if (x >= -110 && x <= -20 && z >= 45 && z <= 130) return { district: 'Makola Market · Accra', country: 'Ghana' };
    if (x >= -115 && x <= 30) return { district: 'Osu Oxford St · Accra', country: 'Ghana' };
    if (x >= -190 && x < -115) return { district: 'Circle Central · Accra', country: 'Ghana' };
    return { district: 'Greater Accra Metro', country: 'Ghana' };
  }
  }

  // Nearest of all Ghana + International cities
  let nearest: CityTeleportTarget = WORLD_CITIES[0];
  let bestDistSq = Infinity;
  for (let i = 0; i < WORLD_CITIES.length; i++) {
    const c = WORLD_CITIES[i];
    const dSq = (x - c.x) * (x - c.x) + (z - c.z) * (z - c.z);
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      nearest = c;
    }
  }
  // real borders decide the country (tiny countries missing from the map fall back to the nearest city's)
  const country = bestDistSq <= 420 * 420 ? (nearest.country ?? 'Ghana') : (countryAt(x, z) ?? nearest.country ?? 'Ghana');
  if (bestDistSq <= 420 * 420) {
    return { district: nearest.name, country };
  }
  if (!isInHomeRegion(x, z) && !isOverLand(x, z)) {
    const onCauseway = distanceToNearestRoadEdge(x, z) <= 2;
    const far = bestDistSq > 3000 * 3000;
    return {
      district: onCauseway ? `Ocean Causeway · near ${nearest.name}` : far ? `Open Ocean · nearest port ${nearest.name}` : `Coastal Waters · off ${nearest.name}`,
      country: far ? 'International Waters' : country,
    };
  }
  const dist = Math.sqrt(bestDistSq);
  if (dist < 1300) return { district: `${nearest.name} Suburbs`, country };
  if (distanceToNearestRoadEdge(x, z) < 12) return { district: `${nearest.name} Highway`, country };
  // Out in the wild: name the landscape
  const relief = reliefInfoAt(x, z);
  if (relief.canyon > 0) return { district: `Canyon country · near ${nearest.name}`, country };
  if (relief.valley > 0) return { district: `River valley · near ${nearest.name}`, country };
  const lat = 5.556 - z / 2000;
  const lon = -0.197 + x / 2000;
  const BIOME_NAMES: Record<string, string> = {
    ice: 'Ice fields',
    tundra: 'Tundra',
    boreal: 'Boreal forest',
    temperate: 'Countryside',
    mediterranean: 'Hill country',
    steppe: 'Steppe',
    savanna: 'Savanna',
    desert: 'Desert',
    redDesert: 'Outback',
    rainforest: 'Rainforest',
  };
  return { district: `${BIOME_NAMES[biomeAt(lat, lon)]} · near ${nearest.name}`, country };
}

export function getDistrictName(x: number, z: number): string {
  // Keep exact historical return strings inside core Ghana
  const coreSrc = toCoreSource(x, z);
  if (coreSrc) {
    const { x, z } = coreSrc;
    if (x >= -620 && x <= 580 && z >= -720 && z <= 570) {
    if (x >= 530 && x <= 610 && z >= -285 && z <= -205) return 'Black Star Spaceport · Accra';
    if (x >= 200 && x <= 285 && Math.abs(z - -30) < 18) return 'Volta Boat Marina · Adomi';
    if (x >= 205 && x <= 285 && Math.abs(z - -80) < 20) return 'Adomi Bridge · Volta';
    if (
      (x >= 445 && x <= 530 && z >= -295 && z <= 220) ||
      (x >= 355 && x <= 445 && z >= -110 && z <= 140)
    ) {
      return 'Kotoka Int. Airport · Accra';
    }
    if (x >= -605 && x <= -495 && z >= 65 && z <= 440) return 'Kumasi Int. Airport';
    if (x >= -305 && x <= -195 && z >= -710 && z <= -310) return 'Tamale Int. Airport';
    if (x >= 285 && z < 120) return 'Aburi Highlands';
    if (x >= 285 && z >= 120) return 'Tema Industrial City';
    if (z <= -240) {
      if (z <= -430) return 'Tamale Central';
      return 'Tamale Savanna';
    }
    if (x <= -210 && z >= 230) {
      if (x <= -380) return 'Takoradi Market Circle';
      return 'Takoradi Metro';
    }
    if (x <= -210) {
      if (x <= -385 && Math.abs(z) < 95) return 'Kejetia · Kumasi';
      if (x <= -420 && z < -80) return 'Manhyia · Kumasi';
      return 'Adum · Kumasi';
    }
    if (x >= 70 && Math.abs(z) < 60) return 'Independence Sq · Accra';
    if (x >= -110 && x <= -20 && z >= 45 && z <= 130) return 'Makola Market · Accra';
    if (x >= -115 && x <= 30) return 'Osu Oxford St · Accra';
    if (x >= -190 && x < -115) return 'Circle Central · Accra';
    return 'Greater Accra Metro';
  }
  }

  return getDistrictDetails(x, z).district;
}

// Fast overflow-safe Spatial Hash Grid so collision queries stay O(1) across 700+ buildings and 800+ props
export interface SpatialIndex {
  cellSize: number;
  buildingCells: Map<number, BuildingCollider[]>;
  propCells: Map<number, PropCollider[]>;
  buildings: BuildingCollider[];
  props: PropCollider[];
}

function cellKey(cx: number, cz: number): number {
  return (cx + 4096) * 8192 + (cz + 4096);
}

/** The buildings registered in one index cell. */
export const buildingsInCell = (index: SpatialIndex, cx: number, cz: number): BuildingCollider[] => index.buildingCells.get(cellKey(cx, cz)) ?? [];

const spatialCache = new WeakMap<BuildingCollider[], SpatialIndex>();

export function buildSpatialIndex(buildings: BuildingCollider[], props: PropCollider[]): SpatialIndex {
  const cellSize = 96;
  const buildingCells = new Map<number, BuildingCollider[]>();
  const propCells = new Map<number, PropCollider[]>();

  for (const b of buildings) {
    const minCx = Math.floor(b.minX / cellSize);
    const maxCx = Math.floor(b.maxX / cellSize);
    const minCz = Math.floor(b.minZ / cellSize);
    const maxCz = Math.floor(b.maxZ / cellSize);
    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const k = cellKey(cx, cz);
        let list = buildingCells.get(k);
        if (!list) {
          list = [];
          buildingCells.set(k, list);
        }
        list.push(b);
      }
    }
  }

  for (const p of props) {
    const cx = Math.floor(p.x / cellSize);
    const cz = Math.floor(p.z / cellSize);
    const k = cellKey(cx, cz);
    let list = propCells.get(k);
    if (!list) {
      list = [];
      propCells.set(k, list);
    }
    list.push(p);
  }

  return { cellSize, buildingCells, propCells, buildings, props };
}

/** Add streamed-in colliders (countryside houses, tree trunks) to a live spatial index. */
export function addCollidersToIndex(index: SpatialIndex, buildings: BuildingCollider[], props: PropCollider[]) {
  const cs = index.cellSize;
  for (const b of buildings) {
    for (let cx = Math.floor(b.minX / cs); cx <= Math.floor(b.maxX / cs); cx++) {
      for (let cz = Math.floor(b.minZ / cs); cz <= Math.floor(b.maxZ / cs); cz++) {
        const k = cellKey(cx, cz);
        const list = index.buildingCells.get(k);
        if (list) list.push(b);
        else index.buildingCells.set(k, [b]);
      }
    }
  }
  for (const p of props) {
    const k = cellKey(Math.floor(p.x / cs), Math.floor(p.z / cs));
    const list = index.propCells.get(k);
    if (list) list.push(p);
    else index.propCells.set(k, [p]);
  }
}

/** True when any indexed building overlaps the rectangle (grown by pad). */
export function anyBuildingOverlaps(index: SpatialIndex, minX: number, maxX: number, minZ: number, maxZ: number, pad = 0): boolean {
  const cs = index.cellSize;
  for (let cx = Math.floor((minX - pad) / cs); cx <= Math.floor((maxX + pad) / cs); cx++) {
    for (let cz = Math.floor((minZ - pad) / cs); cz <= Math.floor((maxZ + pad) / cs); cz++) {
      const list = index.buildingCells.get(cellKey(cx, cz));
      if (!list) continue;
      for (const b of list) {
        if (b.minX - pad < maxX && b.maxX + pad > minX && b.minZ - pad < maxZ && b.maxZ + pad > minZ) return true;
      }
    }
  }
  return false;
}

/** Remove colliders previously added with addCollidersToIndex. */
export function removeCollidersFromIndex(index: SpatialIndex, buildings: BuildingCollider[], props: PropCollider[]) {
  const cs = index.cellSize;
  const bset = new Set(buildings);
  const pset = new Set(props);
  const touched = new Set<number>();
  for (const b of buildings) {
    for (let cx = Math.floor(b.minX / cs); cx <= Math.floor(b.maxX / cs); cx++) {
      for (let cz = Math.floor(b.minZ / cs); cz <= Math.floor(b.maxZ / cs); cz++) touched.add(cellKey(cx, cz));
    }
  }
  for (const k of touched) {
    const list = index.buildingCells.get(k);
    if (!list) continue;
    const kept = list.filter((b) => !bset.has(b));
    if (kept.length) index.buildingCells.set(k, kept);
    else index.buildingCells.delete(k);
  }
  const ptouched = new Set<number>();
  for (const p of props) ptouched.add(cellKey(Math.floor(p.x / cs), Math.floor(p.z / cs)));
  for (const k of ptouched) {
    const list = index.propCells.get(k);
    if (!list) continue;
    const kept = list.filter((p) => !pset.has(p));
    if (kept.length) index.propCells.set(k, kept);
    else index.propCells.delete(k);
  }
}

function getCachedIndex(buildings: BuildingCollider[], props: PropCollider[]): SpatialIndex | null {
  if (buildings.length < 24 && props.length < 24) return null;
  let idx = spatialCache.get(buildings);
  if (!idx || idx.props !== props) {
    idx = buildSpatialIndex(buildings, props);
    spatialCache.set(buildings, idx);
  }
  return idx;
}

const _seenBuildings = new Set<string>();

// Resolve circle (player / ped / bullet) vs Buildings + Prop Cylinders + World/Water bounds
export function resolveCircleRectCollisions(
  x: number,
  z: number,
  radius: number,
  buildings: BuildingCollider[],
  props: PropCollider[] = [],
  spatial?: SpatialIndex,
): { x: number; z: number; hit: boolean } {
  let outX = x;
  let outZ = z;
  let hit = false;

  const index = spatial ?? getCachedIndex(buildings, props);

  if (index) {
    const cs = index.cellSize;
    const cx = Math.floor(outX / cs);
    const cz = Math.floor(outZ / cs);
    _seenBuildings.clear();

    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const k = cellKey(cx + dx, cz + dz);
        const cellB = index.buildingCells.get(k);
        if (cellB) {
          for (let i = 0; i < cellB.length; i++) {
            const b = cellB[i];
            if (_seenBuildings.has(b.id)) continue;
            _seenBuildings.add(b.id);
            const closestX = Math.max(b.minX, Math.min(outX, b.maxX));
            const closestZ = Math.max(b.minZ, Math.min(outZ, b.maxZ));
            const rx = outX - closestX;
            const rz = outZ - closestZ;
            const distSq = rx * rx + rz * rz;
            if (distSq < radius * radius) {
              hit = true;
              if (distSq > 1e-6) {
                const dist = Math.sqrt(distSq);
                const push = radius - dist;
                outX += (rx / dist) * push;
                outZ += (rz / dist) * push;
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
        }
        const cellP = index.propCells.get(k);
        if (cellP) {
          for (let i = 0; i < cellP.length; i++) {
            const p = cellP[i];
            const px = outX - p.x;
            const pz = outZ - p.z;
            const minDist = radius + p.radius;
            const distSq = px * px + pz * pz;
            if (distSq < minDist * minDist) {
              hit = true;
              if (distSq > 1e-6) {
                const dist = Math.sqrt(distSq);
                const push = minDist - dist;
                outX += (px / dist) * push;
                outZ += (pz / dist) * push;
              } else {
                outX += minDist;
              }
            }
          }
        }
      }
    }
  } else {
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
  spatial?: SpatialIndex,
  altitude = 0,
): { x: number; z: number; hit: boolean; normalX: number; normalZ: number } {
  let outX = x;
  let outZ = z;
  let hit = false;
  let bestNx = 0;
  let bestNz = 0;

  const sinH = Math.sin(heading);
  const cosH = Math.cos(heading);
  const rX = cosH;
  const rZ = -sinH;
  const fX = sinH;
  const fZ = cosH;
  const broadRad = Math.hypot(halfW, halfL);

  const checkBuilding = (b: BuildingCollider) => {
    const topY = (b.baseY ?? 0) + b.height;
    if (altitude >= topY + 0.5) return;
    const bCx = (b.minX + b.maxX) * 0.5;
    const bCz = (b.minZ + b.maxZ) * 0.5;
    const bHalfW = (b.maxX - b.minX) * 0.5;
    const bHalfD = (b.maxZ - b.minZ) * 0.5;
    const dx = outX - bCx;
    const dz = outZ - bCz;

    if (Math.abs(dx) > bHalfW + broadRad || Math.abs(dz) > bHalfD + broadRad) return;

    const projVehX = Math.abs(rX) * halfW + Math.abs(fX) * halfL;
    const overlapX = bHalfW + projVehX - Math.abs(dx);
    if (overlapX <= 0) return;

    const projVehZ = Math.abs(rZ) * halfW + Math.abs(fZ) * halfL;
    const overlapZ = bHalfD + projVehZ - Math.abs(dz);
    if (overlapZ <= 0) return;

    const distR = dx * rX + dz * rZ;
    const projBldgR = Math.abs(rX) * bHalfW + Math.abs(rZ) * bHalfD;
    const overlapR = halfW + projBldgR - Math.abs(distR);
    if (overlapR <= 0) return;

    const distF = dx * fX + dz * fZ;
    const projBldgF = Math.abs(fX) * bHalfW + Math.abs(fZ) * bHalfD;
    const overlapF = halfL + projBldgF - Math.abs(distF);
    if (overlapF <= 0) return;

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
  };

  const checkProp = (p: PropCollider) => {
    const dx = p.x - outX;
    const dz = p.z - outZ;
    if (Math.abs(dx) > broadRad + p.radius || Math.abs(dz) > broadRad + p.radius) return;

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
  };

  const index = spatial ?? getCachedIndex(buildings, props);
  if (index) {
    const cs = index.cellSize;
    const cx = Math.floor(outX / cs);
    const cz = Math.floor(outZ / cs);
    _seenBuildings.clear();
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const k = cellKey(cx + dx, cz + dz);
        const cellB = index.buildingCells.get(k);
        if (cellB) {
          for (let i = 0; i < cellB.length; i++) {
            const b = cellB[i];
            if (_seenBuildings.has(b.id)) continue;
            _seenBuildings.add(b.id);
            checkBuilding(b);
          }
        }
        const cellP = altitude > 2.2 ? undefined : index.propCells.get(k);
        if (cellP) {
          for (let i = 0; i < cellP.length; i++) checkProp(cellP[i]);
        }
      }
    }
  } else {
    for (const b of buildings) checkBuilding(b);
    if (altitude <= 2.2) {
      for (const p of props) checkProp(p);
    }
  }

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

  const invMassA = 1 / a.spec.mass;
  const invMassB = 1 / b.spec.mass;
  const totalInvMass = invMassA + invMassB;
  const ratioA = invMassA / totalInvMass;
  const ratioB = invMassB / totalInvMass;

  a.x -= mtvX * minOverlap * ratioA;
  a.z -= mtvZ * minOverlap * ratioA;
  b.x += mtvX * minOverlap * ratioB;
  b.z += mtvZ * minOverlap * ratioB;

  const vAx = aFX * a.speed + aRX * a.lateralVel;
  const vAz = aFZ * a.speed + aRZ * a.lateralVel;
  const vBx = bFX * b.speed + bRX * b.lateralVel;
  const vBz = bFZ * b.speed + bRZ * b.lateralVel;

  const relVx = vBx - vAx;
  const relVz = vBz - vAz;
  const velAlongNormal = relVx * mtvX + relVz * mtvZ;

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

  const impactSpeed = Math.abs(velAlongNormal);
  if (impactSpeed > 4) {
    const torqueSign = aFX * mtvZ - aFZ * mtvX >= 0 ? 1 : -1;
    a.angularVel += torqueSign * Math.min(2.4, impactSpeed * 0.08);
    b.angularVel -= torqueSign * Math.min(2.4, impactSpeed * 0.08);
  }

  return { hit: true, impactSpeed };
}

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
  throttle: number;
  steer: number;
  handbrake: boolean;
  /** The player's own vehicle: extra grip and quicker steering, so street corners can be taken at speed. */
  assist?: boolean;
  /** The player's driving sensitivity from Settings: 1 is normal, 2 turns hardest. */
  sensitivity?: number;
}

export const GRAVITY = 9.81;
export const MOON_GRAVITY = 1.62;
/** Road conditions shared by every vehicle: 0 dry .. 1 standing water. */
export const roadSurface = { wet: 0 };

/** Speed below which a wing no longer carries the aircraft (m/s). */
export const stallSpeed = (spec: VehicleSpec) => (spec.kind === 'jetliner' ? 34 : 22);

export function stepVehiclePhysics(
  v: VehicleState,
  input: VehicleInput,
  dt: number,
  buildings: BuildingCollider[],
  props: PropCollider[] = [],
  spatial?: SpatialIndex,
  heightFn: (x: number, z: number) => number = groundHeightAt,
): { crashed: boolean; speedMph: number } {
  const { spec } = v;
  const clampedDt = Math.min(dt, 0.05);

  if (v.destroyed) {
    v.speed *= Math.max(0, 1 - 4.0 * clampedDt);
    v.lateralVel *= Math.max(0, 1 - 6.0 * clampedDt);
    v.angularVel *= Math.max(0, 1 - 5.0 * clampedDt);
    return { crashed: false, speedMph: 0 };
  }

  const speedRatio = Math.min(1, Math.abs(v.speed) / spec.maxSpeed);
  // a driver turns the wheel less the faster the car goes
  const assist = Boolean(input.assist);
  const sens = assist ? Math.max(0.5, Math.min(2, input.sensitivity ?? 1)) : 1;
  const keen = sens ** 0.7; // how much harder the same push of the wheel turns the vehicle
  const targetSteer = input.steer * (assist ? 0.66 * (1 - speedRatio * 0.6) : 0.56 * (1 - speedRatio * 0.72));
  v.steerAngle += (targetSteer - v.steerAngle) * Math.min(1, (assist ? 24 * sens : 9) * clampedDt);

  const isWatercraft = Boolean(spec.isWatercraft);
  const isUfo = spec.spacecraftRole === 'ufo';
  const isAirborneAircraft = Boolean(spec.isAircraft && v.y > heightFn(v.x, v.z) + 0.55);
  const g = heightFn === groundHeightAt ? GRAVITY : MOON_GRAVITY;

  if (isAirborneAircraft && isUfo) {
    v.rollAngle += (-input.steer * Math.min(1, Math.abs(v.speed) / 28) * 0.44 - v.rollAngle) * Math.min(1, 5.5 * clampedDt);
    if (input.throttle > 0) v.speed += spec.accel * input.throttle * clampedDt;
    else if (input.throttle < 0) v.speed -= spec.accel * 1.15 * clampedDt;
    else v.speed *= Math.max(0, 1 - 0.22 * clampedDt);
    v.speed = Math.max(0, Math.min(spec.maxSpeed, v.speed));
    v.heading += input.steer * keen * spec.turnSpeed * Math.min(1, 0.4 + v.speed / 12) * clampedDt;
    v.lateralVel *= Math.max(0, 1 - 4 * clampedDt);
  } else if (isAirborneAircraft) {
    // Thrust against drag; the turn comes from tilting the lift, so it widens as the speed goes up.
    const vs = stallSpeed(spec);
    const drag = (spec.accel * 0.42) / (spec.maxSpeed * spec.maxSpeed);
    const thrust =
      input.throttle > 0
        ? spec.accel * 0.42 * input.throttle
        : input.throttle < 0
          ? -spec.accel * 0.22
          : // hands off: the engine holds a comfortable cruise
            drag * v.speed * v.speed + Math.max(-1.5, Math.min(4, (vs * 1.5 - v.speed) * 0.5));
    v.speed += (thrust - drag * v.speed * v.speed) * clampedDt;
    v.speed = Math.max(8, Math.min(spec.maxSpeed * 1.25, v.speed));
    const maxBank = spec.kind === 'jetliner' ? (assist ? 0.85 : 0.72) : assist ? 1.1 : 1.0;
    v.rollAngle += (-input.steer * maxBank * Math.min(1, v.speed / vs) - v.rollAngle) * Math.min(1, (assist ? 6 * sens : 2.6) * clampedDt);
    v.heading += ((-GRAVITY * (assist ? 2.4 * keen : 1.8) * Math.tan(v.rollAngle)) / Math.max(18, v.speed)) * clampedDt;
    v.lateralVel *= Math.max(0, 1 - 3 * clampedDt);
  } else if (isWatercraft) {
    // Water resistance grows with the square of the speed; a hull slides through its turns.
    const drag = spec.accel / (spec.maxSpeed * spec.maxSpeed);
    const thrust = input.handbrake ? 0 : input.throttle > 0 ? spec.accel * input.throttle : input.throttle * spec.accel * 0.55;
    v.speed += (thrust - drag * v.speed * Math.abs(v.speed) - v.speed * (input.throttle === 0 || input.handbrake ? 0.28 : 0.02)) * clampedDt;
    v.speed = Math.max(-spec.maxSpeed * 0.25, Math.min(spec.maxSpeed, v.speed));
    // the rudder needs flow over it
    const bite = Math.min(1, Math.abs(v.speed) / 6) * (1 - 0.45 * speedRatio);
    v.heading += (input.steer * spec.turnSpeed * (assist ? 0.85 * keen : 0.42) * bite * (v.speed >= -0.1 ? 1 : -1) + v.angularVel) * clampedDt;
    v.angularVel *= Math.max(0, 1 - 2.5 * clampedDt);
    v.lateralVel += (-input.steer * Math.abs(v.speed) * (assist ? 0.1 : 0.24) - v.lateralVel) * Math.min(1, (assist ? 3 : 1.8) * clampedDt);
  } else {
    // --- Cars, bikes, and aircraft on their wheels
    const step = Math.max(1, spec.length * 0.32);
    const sH = Math.sin(v.heading);
    const cH = Math.cos(v.heading);
    const hFwd = heightFn(v.x + sH * step, v.z + cH * step);
    const hBack = heightFn(v.x - sH * step, v.z - cH * step);
    const pitch = Math.atan2(hBack - hFwd, step * 2); // positive nose down
    const airborne = Boolean(v.airborne);
    const offRoad = !spec.isAircraft && heightFn === groundHeightAt && distanceToNearestRoadEdge(v.x, v.z) > 1.5 ? 1 : 0;
    const wet = heightFn === groundHeightAt ? roadSurface.wet : 0;
    // tyre friction, in m/s2: dry asphalt ~1 g, less in the wet and on dirt
    const mu = (spec.grip / 7.4) * GRAVITY * 1.12 * (1 - 0.34 * wet) * (1 - (spec.name.includes('4x4') || spec.spacecraftRole === 'rover' ? 0.12 : 0.28) * offRoad);
    const oldSpeed = v.speed;

    if (airborne) {
      v.angularVel *= Math.max(0, 1 - 0.4 * clampedDt);
      v.heading += v.angularVel * clampedDt;
      v.lateralVel *= Math.max(0, 1 - 0.1 * clampedDt);
      // the nose follows the arc
      const fall = Math.atan2(-v.vy, Math.max(6, Math.abs(v.speed)));
      v.pitchAngle += (fall * 0.6 - v.pitchAngle) * Math.min(1, 1.2 * clampedDt);
      v.rollAngle *= Math.max(0, 1 - 0.6 * clampedDt);
    } else {
      // The engine gives full force up to a point, then runs out of power; air drag grows with v squared.
      // Top speed is simply where the two meet.
      const vb = spec.maxSpeed * 0.44;
      const roll = spec.isAircraft ? 0.12 : 0.16 + offRoad * 0.55;
      const cd = (spec.accel * 0.44 - 0.16) / (spec.maxSpeed * spec.maxSpeed);
      const av = Math.abs(v.speed);
      const sign = v.speed > 0.05 ? 1 : v.speed < -0.05 ? -1 : 0;
      const slopeAccel = Math.sin(pitch) * g;
      let force = 0;
      if (input.throttle > 0 && !(input.handbrake && !spec.isAircraft)) {
        force = v.speed < -0.5 ? mu * 0.9 : Math.min(spec.isAircraft ? 99 : mu, spec.accel * Math.min(1, vb / Math.max(av, 0.1))) * input.throttle;
      } else if (input.throttle < 0) {
        force = v.speed > 0.8 ? mu * 0.92 * input.throttle : spec.isAircraft ? 0 : v.speed > -spec.maxSpeed * 0.3 ? spec.accel * 0.6 * input.throttle : 0;
      }
      v.speed += (force + slopeAccel - cd * v.speed * av) * clampedDt;
      // resistances can stop the car but never push it backwards
      let hold = roll + (input.throttle === 0 ? 0.75 : 0);
      if (input.handbrake && !spec.isAircraft) hold += mu * 0.5;
      if (input.throttle === 0 && av < 1.2) hold += Math.abs(slopeAccel) + 1.5; // parked: the brakes hold it
      const loss = hold * clampedDt;
      v.speed = Math.abs(v.speed) <= loss ? (input.throttle === 0 ? 0 : v.speed) : v.speed - Math.sign(v.speed) * loss;
      v.speed = Math.max(-spec.maxSpeed * 0.35, Math.min(spec.maxSpeed * 1.2, v.speed));

      // Steering: the wheels ask for a turn, the tyres decide how much of it they can hold.
      const wheelbase = Math.max(1.35, spec.length * 0.56);
      const direct = assist && !spec.isAircraft;
      const fullLock = 0.66 * (1 - speedRatio * 0.6);
      const wanted = (v.speed * Math.tan(v.steerAngle)) / wheelbase;
      let limit = (mu * (direct ? 3.4 : input.handbrake && !spec.isAircraft ? 1.35 : 1)) / Math.max(1.5, Math.abs(v.speed));
      let yaw = Math.max(-limit, Math.min(limit, wanted));
      if (direct) {
        // The player's wheel covers exactly what the tyres can do, so every bit of it counts and none is
        // spent on sliding wide. Rain and dirt take only half as much off as they do for everyone else.
        limit = Math.min(2.4, limit * Math.sqrt(((spec.grip / 7.4) * GRAVITY * 1.12) / mu), Math.abs(v.speed * Math.tan(0.72)) / wheelbase);
        const turn = Math.max(-1, Math.min(1, v.steerAngle / fullLock));
        yaw = Math.sign(turn) * Math.abs(turn) ** 0.62 * limit * keen * (v.speed < 0 ? -1 : 1);
      }
      v.heading += (yaw + v.angularVel) * clampedDt;
      v.angularVel *= Math.max(0, 1 - 5 * clampedDt);
      const beyond = direct ? 0 : Math.max(0, Math.abs(wanted) - limit) * Math.abs(v.speed);
      const slide = input.handbrake && !spec.isAircraft ? Math.abs(yaw * v.speed) * 0.62 : direct ? 0 : Math.min(3.2, beyond * 0.1) + Math.abs(yaw * v.speed) * 0.045;
      v.lateralVel += (-Math.sign(yaw || input.steer) * slide - v.lateralVel) * Math.min(1, (input.handbrake ? spec.grip * 0.6 : direct ? spec.grip * 1.8 : spec.grip * (1 - 0.4 * wet)) * clampedDt);
      // near full lock the car slows itself, which tightens the turn
      if (direct && sign && av > 13) v.speed -= sign * 6 * Math.max(0, Math.abs(input.steer) - 0.6) * 2.5 * clampedDt;
      // sliding sideways scrubs off speed
      if (sign) v.speed -= sign * Math.min(Math.abs(v.speed), Math.abs(v.lateralVel) * 0.35 * clampedDt);

      // Body attitude: follows the ground, squats under power, dives under braking
      const hR = heightFn(v.x + cH * 1.2, v.z - sH * 1.2);
      const hL = heightFn(v.x - cH * 1.2, v.z + sH * 1.2);
      const along = (v.speed - oldSpeed) / clampedDt;
      const heave = spec.isAircraft ? 0 : -Math.max(-9, Math.min(9, along)) * 0.0058;
      v.pitchAngle += (pitch + heave - v.pitchAngle) * Math.min(1, 9 * clampedDt);
      
      v.rollAngle += (Math.atan2(hR - hL, 2.4) - v.rollAngle) * Math.min(1, 9 * clampedDt);
    }
  }

  v.drifting =
    !v.airborne &&
    !isAirborneAircraft &&
    !isWatercraft &&
    ((input.handbrake && !spec.isAircraft && Math.abs(v.speed) > 9) || Math.abs(v.lateralVel) > 2.6);

  const sinH = Math.sin(v.heading);
  const cosH = Math.cos(v.heading);
  const rightX = cosH;
  const rightZ = -sinH;

  const vx = sinH * v.speed + rightX * v.lateralVel;
  const vz = cosH * v.speed + rightZ * v.lateralVel;
  let nextX = v.x + vx * clampedDt;
  let nextZ = v.z + vz * clampedDt;

  // Keep watercraft smoothly inside the Volta River water channel instead of beaching onto highways
  if (isWatercraft && heightFn === groundHeightAt && !isInHomeRegion(v.x, v.z) && !isInHomeRegion(nextX, nextZ)) {
    // Open ocean: sail freely, but run aground (and stop) at coastlines & causeways
    if (!isInWaterAt(nextX, nextZ)) {
      nextX = v.x;
      nextZ = v.z;
      v.speed *= -0.25;
    }
  } else if (isWatercraft) {
    const riverCenterX = 245 + Math.sin(nextZ * 0.012) * 16;
    const maxOffset = Math.max(8, 27 - spec.width * 0.5);
    if (Math.abs(nextX - riverCenterX) > maxOffset) {
      nextX = riverCenterX + Math.sign(nextX - riverCenterX) * maxOffset;
      v.speed *= 0.92;
    }
  }

  const col = resolveVehicleOBBvsBuildings(
    nextX,
    nextZ,
    v.heading,
    spec.width * 0.48,
    spec.length * 0.48,
    buildings,
    props,
    spatial,
    v.y,
  );

  let crashed = false;
  if (col.hit) {
    const vn = vx * col.normalX + vz * col.normalZ;
    if (vn < 0) {
      const impactMag = Math.abs(vn);
      const tx = -col.normalZ;
      const tz = col.normalX;
      const vt = vx * tx + vz * tz;

      const bounce = impactMag > 9 ? 0.28 : 0.05;
      // scraping along costs speed in proportion to how hard the car is pressed against the wall
      const drag = Math.min(Math.abs(vt), impactMag * 0.45);
      const slideV = vt - Math.sign(vt) * drag;
      const newVx = tx * slideV + col.normalX * (-vn * bounce);
      const newVz = tz * slideV + col.normalZ * (-vn * bounce);
      if (!spec.isAircraft && Math.abs(vt) > 1.5 && impactMag < Math.abs(vt) * 1.6 && v.speed > 0.5) {
        // a glancing blow turns the nose along the wall, so you slide off it instead of sticking
        const off = Math.atan2(tx * Math.sign(vt), tz * Math.sign(vt)) - v.heading;
        v.heading += Math.max(-0.09, Math.min(0.09, Math.atan2(Math.sin(off), Math.cos(off)) * Math.min(1, 9 * clampedDt)));
      }

      v.speed = newVx * sinH + newVz * cosH;
      v.lateralVel = newVx * rightX + newVz * rightZ;

      if (impactMag > 8) {
        crashed = !isAirborneAircraft;
        const dmgScale = isAirborneAircraft ? 0.12 : 1.4;
        v.health = Math.max(0, v.health - Math.round((impactMag - 6) * dmgScale));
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
    // stars fade slowly once you are out of sight: you have to actually lose the cops
    heat = Math.max(0, heat - dt * 3);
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

export function computeStreetRouteWaypoints(
  startX: number,
  startZ: number,
  targetX: number,
  targetZ: number,
): Array<{ x: number; z: number }> {
  const dist = Math.hypot(targetX - startX, targetZ - startZ);
  if (dist < 6) return [{ x: targetX, z: targetZ }];

  // Between towns: follow the highways
  if (dist > 700) {
    const route = highwayRoute(startX, startZ, targetX, targetZ);
    if (route && route.length) return [{ x: startX, z: startZ }, ...route, { x: targetX, z: targetZ }];
  }

  let bestStartPt = { x: startX, z: startZ };
  let bestStartDist = 999;
  let bestTargetPt = { x: targetX, z: targetZ };
  let bestTargetDist = 999;

  for (const r of new Set([...roadsWithin(startX, startZ, 170), ...roadsWithin(targetX, targetZ, 170)])) {
    const dx = r.x2 - r.x1;
    const dz = r.z2 - r.z1;
    const lenSq = dx * dx + dz * dz || 1;

    const tStart = Math.max(0, Math.min(1, ((startX - r.x1) * dx + (startZ - r.z1) * dz) / lenSq));
    const pxS = r.x1 + dx * tStart;
    const pzS = r.z1 + dz * tStart;
    const dS = Math.hypot(startX - pxS, startZ - pzS);
    if (dS < bestStartDist) {
      bestStartDist = dS;
      bestStartPt = { x: pxS, z: pzS };
    }

    const tTarget = Math.max(0, Math.min(1, ((targetX - r.x1) * dx + (targetZ - r.z1) * dz) / lenSq));
    const pxT = r.x1 + dx * tTarget;
    const pzT = r.z1 + dz * tTarget;
    const dT = Math.hypot(targetX - pxT, targetZ - pzT);
    if (dT < bestTargetDist) {
      bestTargetDist = dT;
      bestTargetPt = { x: pxT, z: pzT };
    }
  }

  const waypoints: Array<{ x: number; z: number }> = [{ x: startX, z: startZ }];
  if (bestStartDist < 160) {
    waypoints.push(bestStartPt);
  }
  if (Math.abs(bestStartPt.x - bestTargetPt.x) > 14 && Math.abs(bestStartPt.z - bestTargetPt.z) > 14) {
    // Elbow waypoint aligning with the Ghanaian road grid
    waypoints.push({ x: bestTargetPt.x, z: bestStartPt.z });
  }
  if (bestTargetDist < 160) {
    waypoints.push(bestTargetPt);
  }
  waypoints.push({ x: targetX, z: targetZ });
  return waypoints;
}

// ============================================================================
// ORBITAL ISS STATION & LUNAR MOON COLONY WORLD GENERATORS
// ============================================================================

export const ISS_BOUNDS = {
  minX: -24,
  maxX: 24,
  minZ: -42,
  maxZ: 14,
};

/** The station's walls as seen from above: they stop bullets and show the module plan on the minimap. */
export function createIssBuildings(): BuildingCollider[] {
  const T = 0.7;
  const wall = (id: string, minX: number, maxX: number, minZ: number, maxZ: number): BuildingCollider => ({
    id: `iss-${id}`, minX, maxX, minZ, maxZ, height: 2.7, style: 'modern', color: 0xe2e8f0, accentColor: 0x38bdf8, label: 'Station hull',
  });
  const out: BuildingCollider[] = [];
  for (const s of [-1, 1]) {
    const x = (d: number): [number, number] => (s > 0 ? [d, d + T] : [-d - T, -d]);
    out.push(wall(`fwd${s}`, ...x(1.45), 5.35, 8), wall(`lab${s}`, ...x(1.45), -9.55, 3.45), wall(`mid${s}`, ...x(1.45), -13.1, -11.45), wall(`zar${s}`, ...x(1.2), -27.6, -15.1), wall(`zve${s}`, ...x(1.35), -40, -27.6));
    const [e, w] = s > 0 ? [13.3, 8.9] : [9, 7.6];
    const lx = (a: number, b: number): [number, number] => (s > 0 ? [a, b] : [-b, -a]);
    for (const [c, end, id] of [[4.4, e, 'a'], [-10.5, w, 'b']] as Array<[number, number, string]>) {
      out.push(wall(`${id}n${s}`, ...lx(2.4, end), c + 1.45, c + 1.45 + T), wall(`${id}s${s}`, ...lx(2.4, end), c - 1.45 - T, c - 1.45), wall(`${id}e${s}`, ...lx(end, end + T), c - 1.45, c + 1.45));
    }
  }
  out.push(wall('nose', -1.45, 1.45, 7.9, 8.6), wall('tail', -1.45, 1.45, -40.7, -40));
  return out;
}

export const MOON_BOUNDS = {
  minX: -1400,
  maxX: 1400,
  minZ: -1400,
  maxZ: 1400,
};

export const MOON_CITIES: CityTeleportTarget[] = [
  {
    id: 'moon-tranquility',
    name: 'Tranquility Moon City',
    country: 'Lunar Colony',
    region: 'Mare Tranquillitatis · Capital',
    biome: 'savanna',
    color: '#38bdf8',
    x: 0,
    z: 0,
    heading: 0,
    description: 'Pressurized geodesic bio-domes, lunar cantina, rovers & friendly alien citizens.',
  },
  {
    id: 'moon-artemis',
    name: 'Artemis Bio-Dome',
    country: 'Lunar Colony',
    region: 'Crater Basin West',
    biome: 'forest',
    color: '#22c55e',
    x: -480,
    z: -320,
    heading: 0,
    description: 'Lush oxygen garden domes, science armory & pressurized lunar apartments.',
  },
  {
    id: 'moon-xenon',
    name: 'Xenon Alien Citadel',
    country: 'Alien Sector',
    region: 'Crystal Ridge East',
    biome: 'coast',
    color: '#a855f7',
    x: 480,
    z: -320,
    heading: Math.PI,
    description: 'Luminous alien crystal spires, hover-saucer landing pads & Xenon traders.',
  },
  {
    id: 'moon-tycho-spaceport',
    name: 'Tycho Lunar Spaceport',
    country: 'Lunar Colony',
    region: 'South Crater · Launchpad',
    biome: 'savanna',
    color: '#f59e0b',
    x: 0,
    z: 480,
    heading: Math.PI,
    description: 'Lunar Return Rocket Complex — board the rocket here to return to ISS or Earth!',
    isSpaceport: true,
  },
];

export const MOON_ROADS: RoadSegment[] = [
  { x1: -720, z1: 0, x2: 720, z2: 0, width: 14, lanes: 2, name: 'Tranquility Lunar Causeway' },
  { x1: 0, z1: -560, x2: 0, z2: 640, width: 14, lanes: 2, name: 'Apollo-Tycho Meridian Track' },
  { x1: -480, z1: -440, x2: -480, z2: 120, width: 12, lanes: 2, name: 'Artemis Rover Loop West' },
  { x1: 480, z1: -440, x2: 480, z2: 120, width: 12, lanes: 2, name: 'Xenon Crystal Boulevard' },
  { x1: -580, z1: -320, x2: 580, z2: -320, width: 12, lanes: 2, name: 'Northern Crater Rimway' },
  { x1: -140, z1: 480, x2: 140, z2: 480, width: 16, lanes: 2, name: 'Tycho Rocket Apron' },
];

export function moonGroundHeightAt(x: number, z: number): number {
  // Keep colony plazas & tracks smooth for driving Rovers and walking
  for (const c of MOON_CITIES) {
    if (Math.abs(x - c.x) <= 135 && Math.abs(z - c.z) <= 135) return 0.14;
  }
  for (const r of MOON_ROADS) {
    if (r.x1 === r.x2 && Math.abs(x - r.x1) <= r.width * 0.7 && z >= Math.min(r.z1, r.z2) && z <= Math.max(r.z1, r.z2)) {
      return 0.14;
    }
    if (r.z1 === r.z2 && Math.abs(z - r.z1) <= r.width * 0.7 && x >= Math.min(r.x1, r.x2) && x <= Math.max(r.x1, r.x2)) {
      return 0.14;
    }
  }
  // Undulating lunar crater bowls & regolith ridges
  let h = 0.25 + Math.sin(x * 0.014) * 1.4 + Math.cos(z * 0.016) * 1.4;
  const craters: Array<[number, number, number, number]> = [
    [-260, 220, 95, 5.5],
    [290, 240, 110, 6.2],
    [-250, -580, 130, 7.0],
    [270, -590, 100, 5.8],
    [-760, -80, 140, 7.5],
    [760, 90, 125, 6.8],
  ];
  for (const [cx, cz, rad, depth] of craters) {
    const d = Math.hypot(x - cx, z - cz);
    if (d < rad * 1.25) {
      const t = d / rad;
      if (t < 0.85) {
        h -= depth * (1 - (t / 0.85) * (t / 0.85));
      } else {
        const rimT = 1 - Math.abs(t - 1.0) / 0.25;
        h += Math.max(0, rimT) * (depth * 0.55);
      }
    }
  }
  return h;
}

export function createMoonBuildings(): BuildingCollider[] {
  const b: BuildingCollider[] = [
    // Tranquility Moon City (0, 0) — Mirrors Earth's shops + bio-domes!
    {
      id: 'moon-dome-central',
      minX: -66,
      maxX: -22,
      minZ: -66,
      maxZ: -22,
      baseY: 0.14,
      height: 19,
      style: 'biodome',
      color: 0xe2e8f0,
      accentColor: 0x22c55e,
      label: 'Tranquility Bio-Dome Garden',
    },
    {
      id: 'moon-cantina',
      minX: 22,
      maxX: 62,
      minZ: 22,
      maxZ: 60,
      baseY: 0.14,
      height: 10,
      style: 'diner',
      color: 0xe2e8f0,
      accentColor: 0x38bdf8,
      label: 'Starlight Lunar Cantina',
      enterable: true,
      shopType: 'chopbar',
      doorX: 16,
      doorZ: 40,
    },
    {
      id: 'moon-armory',
      minX: -60,
      maxX: -22,
      minZ: 22,
      maxZ: 60,
      baseY: 0.14,
      height: 14,
      style: 'modern',
      color: 0x334155,
      accentColor: 0xa855f7,
      label: 'Lunar Plasma & Gear Armory',
      enterable: true,
      shopType: 'armory',
      doorX: -16,
      doorZ: 40,
    },
    {
      id: 'moon-bank',
      minX: 22,
      maxX: 64,
      minZ: -66,
      maxZ: -22,
      baseY: 0.14,
      height: 26,
      style: 'skyscraper',
      color: 0x475569,
      accentColor: 0xfacc15,
      label: 'Galactic Helium-3 Vault',
      enterable: true,
      shopType: 'bank',
      doorX: 16,
      doorZ: -42,
    },
    {
      id: 'moon-safehouse',
      minX: 22,
      maxX: 62,
      minZ: -120,
      maxZ: -80,
      baseY: 0.14,
      height: 12,
      style: 'villa',
      color: 0xf1f5f9,
      accentColor: 0x38bdf8,
      label: 'Tranquility Commander Hab',
      enterable: true,
      shopType: 'safehouse',
      doorX: 16,
      doorZ: -100,
    },

    // Artemis Bio-Dome City (-480, -320)
    {
      id: 'artemis-dome-1',
      minX: -545,
      maxX: -495,
      minZ: -385,
      maxZ: -335,
      baseY: 0.14,
      height: 21,
      style: 'biodome',
      color: 0xe2e8f0,
      accentColor: 0x10b981,
      label: 'Artemis Oxygen Bio-Dome',
    },
    {
      id: 'artemis-dome-2',
      minX: -465,
      maxX: -415,
      minZ: -305,
      maxZ: -255,
      baseY: 0.14,
      height: 18,
      style: 'biodome',
      color: 0xe2e8f0,
      accentColor: 0x38bdf8,
      label: 'Artemis Hydroponics Pod',
    },
    {
      id: 'artemis-hab',
      minX: -545,
      maxX: -495,
      minZ: -305,
      maxZ: -260,
      baseY: 0.14,
      height: 10,
      style: 'house',
      color: 0xf8fafc,
      accentColor: 0x22c55e,
      label: 'Artemis Crew Quarters',
    },

    // Xenon Alien Metropolis (480, -320)
    {
      id: 'xenon-spire-main',
      minX: 495,
      maxX: 540,
      minZ: -385,
      maxZ: -340,
      baseY: 0.14,
      height: 36,
      style: 'alien-spire',
      color: 0x312e81,
      accentColor: 0x22d3ee,
      label: 'Xenon Grand Obelisk',
    },
    {
      id: 'xenon-spire-2',
      minX: 420,
      maxX: 462,
      minZ: -385,
      maxZ: -345,
      baseY: 0.14,
      height: 28,
      style: 'alien-spire',
      color: 0x581c87,
      accentColor: 0x34d399,
      label: 'Alien Resonance Tower',
    },
    {
      id: 'xenon-dome',
      minX: 495,
      maxX: 545,
      minZ: -305,
      maxZ: -255,
      baseY: 0.14,
      height: 19,
      style: 'biodome',
      color: 0x1e1b4b,
      accentColor: 0xa855f7,
      label: 'Xenon Bioluminescent Sanctuary',
    },

    // Tycho Lunar Spaceport (0, 480)
    {
      id: 'tycho-launchpad',
      minX: -44,
      maxX: -18,
      minZ: 432,
      maxZ: 462,
      baseY: 0.14,
      height: 26,
      style: 'launchpad',
      color: 0xe2e8f0,
      accentColor: 0xf59e0b,
      label: 'Tycho Lunar Return Launchpad',
    },
    {
      id: 'tycho-control',
      minX: 24,
      maxX: 62,
      minZ: 432,
      maxZ: 470,
      baseY: 0.14,
      height: 16,
      style: 'modern',
      color: 0xf1f5f9,
      accentColor: 0xf59e0b,
      label: 'Tycho Spaceport Control',
    },
  ];
  return b;
}

export function createMoonProps(): PropCollider[] {
  const props: PropCollider[] = [];
  let pid = 0;
  // Alien crystals, crater boulders, and glowing lunar road beacons
  for (let i = -360; i <= 360; i += 120) {
    if (Math.abs(i) < 60) continue;
    props.push({ id: `m-beacon-${pid++}`, x: 11, z: i, radius: 0.5, height: 5.5, kind: 'beacon', label: 'Lunar Beacon' });
    props.push({ id: `m-beacon-${pid++}`, x: i, z: -11, radius: 0.5, height: 5.5, kind: 'beacon', label: 'Lunar Beacon' });
  }
  const crystalSpots: Array<[number, number]> = [
    [455, -280], [505, -265], [465, -355], [535, -310],
    [-440, -355], [-525, -270], [88, 22], [-88, -22],
    [160, 140], [-180, 160], [220, -180], [-210, -210],
  ];
  for (const [cx, cz] of crystalSpots) {
    props.push({ id: `m-crystal-${pid++}`, x: cx, z: cz, radius: 0.9, height: 4.5, kind: 'crystal', label: 'Xenon Energy Crystal' });
  }
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const r = 190 + (i % 4) * 145;
    const bx = Math.round(Math.cos(a) * r);
    const bz = Math.round(Math.sin(a) * r);
    if (Math.abs(bx) < 25 || Math.abs(bz) < 25) continue;
    props.push({ id: `m-rock-${pid++}`, x: bx, z: bz, radius: 1.5, height: 3.0, kind: 'boulder' });
  }
  props.push({ id: 'm-stall-1', x: 14, z: 16, radius: 1.4, height: 2.8, kind: 'stall', label: 'Moon Trader Stall' });
  props.push({ id: 'm-stall-2', x: 465, z: -305, radius: 1.4, height: 2.8, kind: 'stall', label: 'Xenon Alien Bazaar' });
  return props;
}

export function createMoonVehicles(): VehicleState[] {
  const makeMoon = (id: string, kind: VehicleKind, x: number, z: number, heading: number): VehicleState => ({
    id,
    spec: VEHICLE_SPECS[kind],
    x,
    y: moonGroundHeightAt(x, z),
    z,
    vy: 0,
    heading,
    speed: 0,
    lateralVel: 0,
    angularVel: 0,
    steerAngle: 0,
    wheelSpin: 0,
    pitchAngle: 0,
    rollAngle: 0,
    drifting: false,
    isPlayerDriven: false,
    isNpcTraffic: false,
    isPoliceChaser: false,
    headlightsOn: true,
    sirenPhase: 0,
    health: 150,
    destroyed: false,
    respawnTimer: 0,
    hasDriver: false,
    driverEliminated: true,
    driverHp: 100,
    driverPersonality: 'civilian',
  });

  return [
    makeMoon('moon-rover-1', 'rover', 9, 10, 0),
    makeMoon('moon-rover-2', 'rover', -470, -310, Math.PI / 2),
    makeMoon('moon-ufo-1', 'ufo', -14, -12, 0),
    makeMoon('moon-ufo-2', 'ufo', 470, -305, -Math.PI / 2),
    makeMoon('rocket-moon-return', 'rocket', -2, 446, 0),
  ];
}

export function getRealmLocationDetails(realm: WorldRealm, x: number, z: number): { district: string; country: string } {
  if (realm === 'iss') {
    return { district: `ISS · ${issModuleAt(x, z)}`, country: 'Low Earth Orbit' };
  }
  if (realm === 'moon') {
    let nearest = MOON_CITIES[0];
    let bestSq = Infinity;
    for (const c of MOON_CITIES) {
      const dSq = (x - c.x) * (x - c.x) + (z - c.z) * (z - c.z);
      if (dSq < bestSq) {
        bestSq = dSq;
        nearest = c;
      }
    }
    return {
      district: bestSq <= 240 * 240 ? nearest.name : `${nearest.name} Crater Plains`,
      country: nearest.country ?? 'Moon Colony',
    };
  }
  return getDistrictDetails(x, z);
}



// ---------------------------------------------------------------------------
// Public world content: hand-authored district content moved to its real place
// ---------------------------------------------------------------------------

export const STUNT_RAMPS: StuntRamp[] = AUTHORED_STUNT_RAMPS.map((r) => ({ ...r, ...relocateCorePoint(r.x, r.z) }));

export function createWorldBuildings(): BuildingCollider[] {
  return authored_createWorldBuildings().map((b) => {
    const cx = (b.minX + b.maxX) * 0.5;
    const cz = (b.minZ + b.maxZ) * 0.5;
    const p = relocateCorePoint(cx, cz);
    const dx = p.x - cx;
    const dz = p.z - cz;
    if (dx === 0 && dz === 0) return b;
    const moved: BuildingCollider = { ...b, minX: b.minX + dx, maxX: b.maxX + dx, minZ: b.minZ + dz, maxZ: b.maxZ + dz };
    if (b.doorX !== undefined) moved.doorX = b.doorX + dx;
    if (b.doorZ !== undefined) moved.doorZ = b.doorZ + dz;
    return moved;
  });
}

export function createWorldProps(): PropCollider[] {
  return authored_createWorldProps().map((p) => ({ ...p, ...relocateCorePoint(p.x, p.z) }));
}

export function createInitialVehicles(): VehicleState[] {
  return authored_createInitialVehicles().map((v) => ({ ...v, ...relocateCorePoint(v.x, v.z) }));
}

export function createInitialCollectibles(): CollectibleItem[] {
  return authored_createInitialCollectibles().map((c) => ({ ...c, ...relocateCorePoint(c.x, c.z) }));
}

// ---------------------------------------------------------------------------
// Terrain: authored rules inside the hand-built cores, generated land everywhere else
// ---------------------------------------------------------------------------

// Real mountain ranges: [latMin, latMax, lonMin, lonMax, peak height in world metres].
const MOUNTAIN_RANGES: Array<[number, number, number, number, number]> = [
  [27, 36, 72, 97, 230], // Himalaya & Karakoram
  [32, 40, 80, 100, 110], // Tibetan plateau rim
  [36, 43, 68, 80, 150], // Pamir, Hindu Kush & Tian Shan
  [44.2, 47.8, 5.5, 15.5, 140], // Alps
  [42, 43.5, -2, 3, 85], // Pyrenees
  [30.5, 35.5, -9, 1, 90], // Atlas
  [38, 44, 40, 50, 110], // Caucasus & Armenian highlands
  [27, 38, 45, 60, 70], // Zagros
  [45, 49.5, 19, 26, 55], // Carpathians
  [36.8, 38.2, -5, -2, 60], // Sierra Nevada (Spain)
  [40, 45, 9, 15, 45], // Apennines
  [35, 60, -125, -104, 130], // Rockies & Coast Ranges
  [34, 45, -84, -72, 38], // Appalachians
  [60, 65, -154, -138, 150], // Alaska Range
  [16, 30, -108, -96, 80], // Sierra Madre
  [-55, 10, -79, -64, 170], // Andes
  [5, 15, 35, 42, 85], // Ethiopian highlands
  [-4, 1, 34, 38, 60], // Kenya highlands
  [-3, 1.5, 28.5, 30.5, 95], // Rwenzori & Virunga
  [-31, -27, 27, 31, 75], // Drakensberg
  [59, 70, 5, 18, 80], // Scandinavian mountains
  [56, 58.5, -6, -3, 45], // Scottish Highlands
  [50, 65, 57, 62, 45], // Urals
  [46, 52, 84, 100, 95], // Altai & Sayan
  [21, 28, 97, 106, 80], // Yunnan & the Annamite north
  [-38, -28, 146, 152, 45], // Great Dividing Range
  [-46, -41, 168, 174, 130], // Southern Alps (NZ)
  [33, 41, 135, 141, 85], // Japanese Alps
  [-8, 0, 98, 102, 60], // Barisan (Sumatra)
  [-7, -3, 136, 147, 95], // New Guinea highlands
  [6, 9, -1.5, 1, 26], // Akuapem-Togo ranges (Ghana)
];

// Fast value noise on a fixed lattice of random numbers
const NOISE = (() => {
  const t = new Float32Array(65536);
  let s = 1234567;
  for (let i = 0; i < t.length; i++) {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    t[i] = ((s >>> 8) & 0xffff) / 65535;
  }
  return t;
})();
export function valueNoise(x: number, z: number): number {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const fx = x - xi;
  const fz = z - zi;
  const u = fx * fx * (3 - 2 * fx);
  const w = fz * fz * (3 - 2 * fz);
  const r0 = (zi & 255) << 8;
  const r1 = ((zi + 1) & 255) << 8;
  const c0 = xi & 255;
  const c1 = (xi + 1) & 255;
  const a = NOISE[r0 | c0];
  const b = NOISE[r0 | c1];
  const c = NOISE[r1 | c0];
  const d = NOISE[r1 | c1];
  return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w;
}

/** Eroded mountain relief, 0..1: sharp branching crests, with detail gathering on the high ground. */
function ridges(x: number, z: number): number {
  const wx = x + (valueNoise(x * 0.0016 + 40, z * 0.0016) - 0.5) * 420;
  const wz = z + (valueNoise(x * 0.0016, z * 0.0016 + 70) - 0.5) * 420;
  let f = 0.0021;
  let amp = 0.56;
  let sum = 0;
  let weight = 1;
  for (let o = 0; o < 5; o++) {
    let n = 1 - Math.abs(valueNoise(wx * f + o * 17.3, wz * f - o * 9.1) * 2 - 1);
    n *= n * weight;
    sum += n * amp;
    weight = Math.min(1, n * 1.9);
    amp *= 0.47;
    f *= 2.13;
  }
  return sum;
}

function mountainHeightAt(x: number, z: number): number {
  const lat = 5.556 - z / 2000;
  const lon = -0.197 + x / 2000;
  let peak = 0;
  for (const [la0, la1, lo0, lo1, h] of MOUNTAIN_RANGES) {
    if (lat < la0 - 1 || lat > la1 + 1 || lon < lo0 - 1 || lon > lo1 + 1) continue;
    const edge = Math.min(lat - la0, la1 - lat, lon - lo0, lo1 - lon);
    const m = smoothstep(-1, 1.2, edge) * h;
    if (m > peak) peak = m;
  }
  // the Colorado Plateau: open desert for the mesas to stand on
  if (lat > 35.9 && lat < 38 && lon > -111.6 && lon < -109.2) peak *= 0.08;
  let h = 0;
  if (peak > 0) {
    // Massifs and broad passes between them
    const massif = smoothstep(0.22, 0.72, valueNoise(x * 0.0007 + 11, z * 0.0007 - 5));
    h = peak * (0.05 + ridges(x, z) * (0.22 + 0.88 * massif));
  }
  for (const p of PEAK_SITES) {
    const dx = x - p.x;
    const dz = z - p.z;
    if (dx > p.r || dx < -p.r || dz > p.r || dz < -p.r) continue;
    const d = Math.hypot(dx, dz) / p.r;
    if (d >= 1) continue;
    let y: number;
    if (p.flat) {
      // mesas and tepuis: sheer walls, a skirt of fallen rock, a level top
      const rough = (valueNoise(x * 0.03, z * 0.03) - 0.5) * 0.1;
      y = p.h * (smoothstep(0.62, 0.5, d + rough) * 0.8 + smoothstep(1, 0.55, d) * 0.2) + (d < 0.5 ? rough * 14 : 0);
    } else if (p.volcano) {
      // concave cone with gullies down its flanks and a crater at the top
      const ang = Math.atan2(dz, dx);
      const gully = (valueNoise(ang * 5 + 40, d * 3) - 0.5) * 0.09 * smoothstep(0, 0.4, d);
      y = p.h * Math.pow(1 - d, 1.75) * (1 + gully * 2);
      const rim = 0.075;
      if (d < rim) y = Math.min(y, p.h * Math.pow(1 - rim, 1.75) - (1 - d / rim) * p.h * 0.13);
    } else {
      const crag = ridges(x + p.x, z + p.z);
      y = p.h * Math.pow(1 - d, 1.35) * (0.5 + 0.9 * crag * smoothstep(0, 0.12, d) + 0.5 * smoothstep(0.12, 0, d));
    }
    h = Math.max(h, y) + Math.min(h, y) * 0.25 * d;
  }
  return h;
}

export const PEAK_SITES = PEAKS.map((p) => ({ ...p, x: (p.lon + 0.197) * 2000, z: -(p.lat - 5.556) * 2000 }));

type CarvedFeature = CarvedLine;
const CARVED_CANYONS = CANYONS.map(toCarved);
const CARVED_VALLEYS = VALLEYS.map(toCarved);

/** Distance from a meandering centre-line between the feature's two ends (Infinity when far). */
function carvedDistance(f: CarvedFeature, x: number, z: number, pad: number): number {
  const minX = Math.min(f.x1, f.x2) - pad;
  const maxX = Math.max(f.x1, f.x2) + pad;
  const minZ = Math.min(f.z1, f.z2) - pad;
  const maxZ = Math.max(f.z1, f.z2) + pad;
  if (x < minX || x > maxX || z < minZ || z > maxZ) return Infinity;
  const dx = f.x2 - f.x1;
  const dz = f.z2 - f.z1;
  const len = Math.hypot(dx, dz) || 1;
  const t = Math.max(0, Math.min(1, ((x - f.x1) * dx + (z - f.z1) * dz) / (len * len)));
  // meander sideways along the course, tapering to the ends
  const taper = Math.sin(t * Math.PI);
  const [px, pz] = carvedCentre(f, t);
  return Math.hypot(x - px, z - pz) + (1 - taper) * f.width * 0.6;
}

/** 0..1 how deep inside a canyon (for red rock strata colouring), and valley-floor factor. */
export function reliefInfoAt(x: number, z: number): { canyon: number; valley: number; lift: number } {
  let canyon = 0;
  let valley = 0;
  let lift = 0;
  for (const f of CARVED_CANYONS) {
    const d = carvedDistance(f, x, z, f.width * 3.2);
    if (d < f.width) canyon = Math.max(canyon, 1 - d / f.width);
    if (d < f.width * 3.2) lift = Math.max(lift, f.depth * (1 - smoothstep(f.width * 1.4, f.width * 3.1, d)));
  }
  for (const f of CARVED_VALLEYS) {
    const d = carvedDistance(f, x, z, f.width * 2);
    if (d < f.width * 0.5) valley = Math.max(valley, 1 - d / (f.width * 0.5));
    if (d < f.width * 2.6) lift = Math.max(lift, f.depth);
  }
  return { canyon, valley, lift };
}

/**
 * Canyons and valleys never dig below sea level (the ocean plane would flood them): instead the
 * land around them is lifted into a plateau and the gorge is cut down from there.
 */
function carveAt(x: number, z: number): number {
  let h = 0;
  for (const f of CARVED_CANYONS) {
    const d = carvedDistance(f, x, z, f.width * 3.2);
    if (d === Infinity) continue;
    const half = f.width * 0.5;
    const plateau = f.depth * (1 - smoothstep(f.width * 1.4, f.width * 3.1, d));
    let cut = 0;
    if (d < half) {
      // stepped walls (rock strata terraces) down to a flat river floor
      const t = Math.max(0, Math.min(1, (half - d) / (half * 0.75)));
      const stepped = Math.floor(t * 5) / 5 + smoothstep(0.75, 1, (t * 5) % 1) / 5;
      cut = f.depth * 0.97 * Math.min(1, stepped);
    }
    h = Math.max(h, plateau - cut);
  }
  for (const f of CARVED_VALLEYS) {
    const d = carvedDistance(f, x, z, f.width * 2.6);
    if (d === Infinity) continue;
    // valley floor at the base level, slopes rising to ridges either side
    const t = Math.min(1, d / f.width);
    const side = t * t * (3 - 2 * t);
    const fade = 1 - smoothstep(f.width * 1.6, f.width * 2.5, d);
    h = Math.max(h, f.depth * side * fade);
  }
  return h;
}

// Ground stays level under towns and airfields and rises gradually beyond them, so a mountain town
// sits in a valley instead of behind a cliff.
const FLAT_CELL = 1000;
const flatCells = new Map<string, Array<{ minX: number; maxX: number; minZ: number; maxZ: number }>>();
{
  const put = (minX: number, maxX: number, minZ: number, maxZ: number) => {
    const b = { minX, maxX, minZ, maxZ };
    for (let c = Math.floor((minX - 330) / FLAT_CELL); c <= Math.floor((maxX + 330) / FLAT_CELL); c++) {
      for (let r = Math.floor((minZ - 330) / FLAT_CELL); r <= Math.floor((maxZ + 330) / FLAT_CELL); r++) {
        const k = `${c},${r}`;
        const list = flatCells.get(k);
        if (list) list.push(b);
        else flatCells.set(k, [b]);
      }
    }
  };
  const h = CITY_FOOTPRINT_HALF;
  for (const c of ALL_SATELLITE_CITIES) put(c.x - h, c.x + h, c.z - h, c.z + h);
  for (const a of AIRPORT_SITES) {
    put(Math.min(a.x1, a.x2, a.deskX) - 45, Math.max(a.x1, a.x2, a.deskX) + 45, Math.min(a.z1, a.z2, a.deskZ) - 45, Math.max(a.z1, a.z2, a.deskZ) + 45);
  }
}
function flatSiteGapAt(x: number, z: number): number {
  let best = Infinity;
  for (const b of flatCells.get(`${Math.floor(x / FLAT_CELL)},${Math.floor(z / FLAT_CELL)}`) ?? []) {
    const d = Math.hypot(Math.max(b.minX - x, 0, x - b.maxX), Math.max(b.minZ - z, 0, z - b.maxZ));
    if (d < best) best = d;
  }
  return best;
}

/** Rolling countryside and real mountain ranges; flat under roads, towns and along coasts. */
function worldTerrainHeightAt(x: number, z: number): number {
  const town = flatSiteGapAt(x, z);
  if (town <= 40) return 0.14;
  const gap = distanceToNearestRoadEdge(x, z);
  const flat = smoothstep(5, 42, gap) * smoothstep(40, 330, town);
  if (flat <= 0) return 0.14;
  const land = landFactorAt(x, z);
  const inland = smoothstep(0.72, 1, land);
  if (inland <= 0) return 0.14;
  const rolling =
    Math.sin(x * 0.0061 + Math.cos(z * 0.0047) * 1.7) * Math.cos(z * 0.0053 + Math.sin(x * 0.0039) * 1.3) * 0.5 + 0.5;
  const detail = Math.sin(x * 0.031) * Math.cos(z * 0.027) * 0.3;
  // Keep the first stretch next to a road gentle so embankments look natural
  const shoulder = smoothstep(5, 160, gap);
  const carved = reliefInfoAt(x, z);
  // canyon and valley floors stay open; mountains step back from roads so passes can be driven
  const open = 1 - Math.min(1, Math.max(carved.canyon * 1.6, carved.valley * 1.4));
  const mountains = mountainHeightAt(x, z) * smoothstep(14, 330, gap) * open;
  const lat = 5.556 - z / 2000;
  const lon = -0.197 + x / 2000;
  const relief = reliefFor(biomeAt(lat, lon));
  // Broad hills and valleys: a slow noise that swells some areas into real hill country
  const swell = Math.sin(x * 0.0011 + 0.7) * Math.cos(z * 0.0013 - 0.4) * 0.5 + 0.5;
  const hills = (swell * swell * 9 + valueNoise(x * 0.0065, z * 0.0065) * swell * 7) * relief.hills * shoulder;
  // Wind-blown dunes: long crests with steep lee faces
  let dunes = 0;
  if (relief.dunes > 0) {
    // crescent dunes: sharp crests, gentle windward slopes, and a second smaller ripple set
    const ph = x * 0.034 + Math.sin(z * 0.009) * 2.4;
    const saw = (((ph / (Math.PI * 2)) % 1) + 1) % 1; // keep it 0..1 west of Greenwich too
    const crest = saw < 0.75 ? Math.pow(saw / 0.75, 1.6) : Math.pow((1 - saw) / 0.25, 2.2);
    const ripple = Math.sin(x * 0.09 + z * 0.05) * 0.35;
    dunes = (crest * 6.5 + ripple + (Math.sin(x * 0.006 - z * 0.004) * 0.5 + 0.5) * 3) * relief.dunes * shoulder;
  }
  const carve = carveAt(x, z) * smoothstep(8, 60, gap);
  return 0.14 + flat * inland * (Math.max(0, rolling * 2.2 * (0.35 + 0.65 * shoulder) * (0.3 + 0.7 * open) + detail + mountains + hills * open + dunes * open) + carve);
}

export function baseTerrainHeightAt(x: number, z: number): number {
  const src = toCoreSource(x, z);
  return src ? authoredBaseTerrainHeightAt(src.x, src.z) : worldTerrainHeightAt(x, z);
}

export function isVoltaBridgeDeck(x: number, z: number): boolean {
  const src = toCoreSource(x, z);
  return src ? authoredIsVoltaBridgeDeck(src.x, src.z) : false;
}

export function isInVoltaWater(x: number, z: number): boolean {
  const src = toCoreSource(x, z);
  return src ? authoredIsInVoltaWater(src.x, src.z) : false;
}

export function groundHeightAt(x: number, z: number): number {
  const src = toCoreSource(x, z);
  if (src) return authoredGroundHeightAt(src.x, src.z, x, z);
  const land = worldTerrainHeightAt(x, z);
  const sea = oceanGroundAt(x, z);
  return sea !== null ? Math.min(sea, land) : land;
}
