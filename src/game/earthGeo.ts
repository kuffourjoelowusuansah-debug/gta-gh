// Real-Earth geography for the open world.
//
// The whole planet sits on one true-scale map (see geoToWorld): every city, Ghanaian or
// not, is placed from its real latitude/longitude, so London is north of Accra, New York
// to the north-west, Tokyo far to the east and Sydney to the south-east, and Ghana is
// exactly as big relative to the rest of the world as it really is. Continents come from
// real (coarse) coastlines.

import { CANYONS, LAKES, PEAKS, RIVERS, biomeAt, carvedCentre, toCarved } from './biomes';
import { WORLD_TOWNS } from './worldTowns';

export type CityCulture =
  | 'west-africa'
  | 'north-africa'
  | 'east-africa'
  | 'southern-africa'
  | 'europe'
  | 'north-america'
  | 'latin-america'
  | 'middle-east'
  | 'south-asia'
  | 'east-asia'
  | 'southeast-asia'
  | 'oceania';

export type CityBiome = 'coast' | 'forest' | 'volta' | 'savanna';

export interface GeoCitySeed {
  id: string;
  name: string;
  country: string;
  lat: number;
  lon: number;
  biome: CityBiome;
  culture: CityCulture;
  /** 1 = town, 2 = major city, 3 = global megacity (taller skyline, denser blocks). */
  tier: 1 | 2 | 3;
  color: string;
  description: string;
  isSpaceport?: boolean;
  /** A smaller regional town (no airport of its own, streamed houses instead of a fixed ring). */
  isTown?: boolean;
}

// One true-scale projection for the whole planet: an equirectangular map with Accra
// Central at the world origin. Every degree of latitude or longitude is the same number of
// meters everywhere, so Ghana is exactly as big (relative to the rest of the world) as it
// is on a real map.
export const WORLD_METERS_PER_DEGREE = 2000;
/** Real position of the world origin (Accra Central). */
export const WORLD_ORIGIN = { lat: 5.556, lon: -0.197 };
/** @deprecated kept for older imports: the scale is now uniform everywhere. */
export const OUTER_METERS_PER_DEGREE = WORLD_METERS_PER_DEGREE;

/** Project real latitude/longitude (degrees) to world X/Z (meters). North is -Z, east is +X. */
export function geoToWorld(lat: number, lon: number): { x: number; z: number } {
  return {
    x: (lon - WORLD_ORIGIN.lon) * WORLD_METERS_PER_DEGREE,
    z: -(lat - WORLD_ORIGIN.lat) * WORLD_METERS_PER_DEGREE,
  };
}

/** Inverse of geoToWorld. */
export function worldToGeo(x: number, z: number): { lat: number; lon: number } {
  return { lat: WORLD_ORIGIN.lat - z / WORLD_METERS_PER_DEGREE, lon: WORLD_ORIGIN.lon + x / WORLD_METERS_PER_DEGREE };
}

// ---------------------------------------------------------------------------
// The hand-built city cores
// ---------------------------------------------------------------------------
// The original hand-made map is authored around the origin. Greater Accra (with Tema,
// Aburi, Kotoka airport and the spaceport) stays where it is, because that is where Accra
// really is. The Kumasi, Tamale and Takoradi districts were authored next to it; they are
// moved, as whole blocks, to their real latitude/longitude. Every hand-placed coordinate
// passes through relocateCorePoint() so its content follows its district.

export interface Box {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** Hand-built Greater Accra (authoring coordinates == world coordinates). */
export const HOME_REGION_BOX: Box = { minX: -215, maxX: 660, minZ: -560, maxZ: 600 };

export interface CoreDistrict {
  id: 'kumasi' | 'tamale' | 'takoradi';
  name: string;
  lat: number;
  lon: number;
  /** Where the district was authored. */
  src: Box;
  /** Offset applied to everything authored inside `src`. */
  dx: number;
  dz: number;
  /** Where it now stands in the world. */
  box: Box;
}

function makeDistrict(id: CoreDistrict['id'], name: string, lat: number, lon: number, src: Box): CoreDistrict {
  const p = geoToWorld(lat, lon);
  const dx = Math.round(p.x - (src.minX + src.maxX) * 0.5);
  const dz = Math.round(p.z - (src.minZ + src.maxZ) * 0.5);
  return { id, name, lat, lon, src, dx, dz, box: { minX: src.minX + dx, maxX: src.maxX + dx, minZ: src.minZ + dz, maxZ: src.maxZ + dz } };
}

// Checked in this order (Tamale first: it owns the strip north of z = -290).
export const CORE_DISTRICTS: CoreDistrict[] = [
  makeDistrict('tamale', 'Tamale', 9.403, -0.839, { minX: -310, maxX: 230, minZ: -760, maxZ: -290 }),
  makeDistrict('kumasi', 'Kumasi', 6.688, -1.624, { minX: -640, maxX: -215, minZ: -360, maxZ: 262 }),
  makeDistrict('takoradi', 'Takoradi', 4.898, -1.76, { minX: -640, maxX: -215, minZ: 262, maxZ: 620 }),
];

function inBox(b: Box, x: number, z: number, pad = 0): boolean {
  return x >= b.minX - pad && x < b.maxX + pad && z >= b.minZ - pad && z < b.maxZ + pad;
}

/** The district whose authoring area contains this authoring-space point. */
export function coreDistrictAtSource(x: number, z: number): CoreDistrict | null {
  for (const d of CORE_DISTRICTS) if (inBox(d.src, x, z)) return d;
  return null;
}

/** Move a hand-authored point to where its district now stands (Accra points stay put). */
export function relocateCorePoint(x: number, z: number): { x: number; z: number } {
  const d = coreDistrictAtSource(x, z);
  return d ? { x: x + d.dx, z: z + d.dz } : { x, z };
}

/**
 * Map a world point back to authoring space when it lies in a hand-built core, so terrain
 * rules written for the authored map still apply. Null in the rest of the world.
 */
export function toCoreSource(x: number, z: number): { x: number; z: number } | null {
  for (const d of CORE_DISTRICTS) if (inBox(d.box, x, z)) return { x: x - d.dx, z: z - d.dz };
  if (inBox(HOME_REGION_BOX, x, z) && !coreDistrictAtSource(x, z)) return { x, z };
  return null;
}

/** Authoring area of every hand-built core: generated towns are kept out of it. */
const CORE_SOURCE_EXTENT: Box = { minX: -640, maxX: 660, minZ: -760, maxZ: 620 };

/** Areas that are always dry land and that generated cities and highways avoid. */
export const CORE_WORLD_BOXES: Box[] = [HOME_REGION_BOX, ...CORE_DISTRICTS.map((d) => d.box)];

// prettier-ignore
export const GEO_CITIES: GeoCitySeed[] = [
  // ---------------- West Africa ----------------
  { id: 'lagos', name: 'Lagos', country: 'Nigeria', lat: 6.52, lon: 3.38, biome: 'coast', culture: 'west-africa', tier: 3, color: '#16a34a', description: 'Atlantic megacity of bridges, island markets, banks & Victoria Island nightlife.' },
  { id: 'abuja', name: 'Abuja', country: 'Nigeria', lat: 9.06, lon: 7.49, biome: 'savanna', culture: 'west-africa', tier: 2, color: '#22c55e', description: 'Planned federal capital of wide avenues, ministries & Aso Rock views.' },
  { id: 'kano', name: 'Kano', country: 'Nigeria', lat: 12.0, lon: 8.52, biome: 'savanna', culture: 'west-africa', tier: 2, color: '#f59e0b', description: 'Ancient Sahel trading city with clay walls, dye pits & mosques.' },
  { id: 'abidjan', name: 'Abidjan', country: 'Ivory Coast', lat: 5.36, lon: -4.01, biome: 'coast', culture: 'west-africa', tier: 3, color: '#f97316', description: 'Lagoon city of Plateau towers, bridges & harbour cafés.' },
  { id: 'dakar', name: 'Dakar', country: 'Senegal', lat: 14.72, lon: -17.47, biome: 'coast', culture: 'west-africa', tier: 2, color: '#eab308', description: 'Atlantic cape capital of cliffs, art markets & seafront corniche.' },
  { id: 'bamako', name: 'Bamako', country: 'Mali', lat: 12.64, lon: -8.0, biome: 'savanna', culture: 'west-africa', tier: 2, color: '#d97706', description: 'Niger riverside capital of markets, mopeds & red-earth districts.' },
  { id: 'ouagadougou', name: 'Ouagadougou', country: 'Burkina Faso', lat: 12.37, lon: -1.52, biome: 'savanna', culture: 'west-africa', tier: 2, color: '#ea580c', description: 'Sahel capital directly north of Ghana: boulevards, cinemas & crafts.' },
  { id: 'niamey', name: 'Niamey', country: 'Niger', lat: 13.51, lon: 2.11, biome: 'savanna', culture: 'west-africa', tier: 1, color: '#b45309', description: 'Low sandy city on the Niger river with a grand market & mosque.' },
  { id: 'cotonou', name: 'Cotonou', country: 'Benin', lat: 6.37, lon: 2.39, biome: 'coast', culture: 'west-africa', tier: 1, color: '#84cc16', description: 'Lagoon port city famous for Dantokpa market & zemidjan motorbikes.' },
  { id: 'freetown', name: 'Freetown', country: 'Sierra Leone', lat: 8.48, lon: -13.23, biome: 'coast', culture: 'west-africa', tier: 1, color: '#0ea5e9', description: 'Hillside harbour city of colourful homes above white beaches.' },
  { id: 'monrovia', name: 'Monrovia', country: 'Liberia', lat: 6.3, lon: -10.8, biome: 'coast', culture: 'west-africa', tier: 1, color: '#ef4444', description: 'Atlantic capital of Broad Street, Providence Island & waterside markets.' },
  { id: 'douala', name: 'Douala', country: 'Cameroon', lat: 4.05, lon: 9.7, biome: 'forest', culture: 'west-africa', tier: 2, color: '#10b981', description: 'Busy Wouri estuary port with bustling markets & mangrove edges.' },

  // ---------------- Central, East & Southern Africa ----------------
  { id: 'kinshasa', name: 'Kinshasa', country: 'DR Congo', lat: -4.44, lon: 15.27, biome: 'forest', culture: 'east-africa', tier: 3, color: '#3b82f6', description: 'Vast Congo River metropolis of boulevards, music & markets.' },
  { id: 'luanda', name: 'Luanda', country: 'Angola', lat: -8.84, lon: 13.23, biome: 'coast', culture: 'southern-africa', tier: 2, color: '#dc2626', description: 'Bay-side capital with a palm-lined marginal promenade & towers.' },
  { id: 'nairobi', name: 'Nairobi', country: 'Kenya', lat: -1.29, lon: 36.82, biome: 'forest', culture: 'east-africa', tier: 3, color: '#ef4444', description: 'Highland hub of glass towers, matatus & a national park on its edge.' },
  { id: 'mombasa', name: 'Mombasa', country: 'Kenya', lat: -4.04, lon: 39.67, biome: 'coast', culture: 'east-africa', tier: 2, color: '#06b6d4', description: 'Swahili island port of coral-stone Old Town & spice markets.' },
  { id: 'addis-ababa', name: 'Addis Ababa', country: 'Ethiopia', lat: 9.03, lon: 38.74, biome: 'volta', culture: 'east-africa', tier: 3, color: '#84cc16', description: 'High-altitude capital of coffee houses, light rail & the AU.' },
  { id: 'dar-es-salaam', name: 'Dar es Salaam', country: 'Tanzania', lat: -6.79, lon: 39.21, biome: 'coast', culture: 'east-africa', tier: 2, color: '#14b8a6', description: 'Indian Ocean harbour of dhows, fish markets & Kariakoo bazaar.' },
  { id: 'kampala', name: 'Kampala', country: 'Uganda', lat: 0.35, lon: 32.58, biome: 'forest', culture: 'east-africa', tier: 2, color: '#facc15', description: 'City of seven hills near Lake Victoria, alive with boda-bodas.' },
  { id: 'kigali', name: 'Kigali', country: 'Rwanda', lat: -1.95, lon: 30.06, biome: 'forest', culture: 'east-africa', tier: 1, color: '#22c55e', description: 'Spotless hilltop capital of terraced streets & convention towers.' },
  { id: 'khartoum', name: 'Khartoum', country: 'Sudan', lat: 15.5, lon: 32.56, biome: 'savanna', culture: 'north-africa', tier: 2, color: '#f59e0b', description: 'Where the Blue and White Nile meet, framed by desert suburbs.' },
  { id: 'johannesburg', name: 'Johannesburg', country: 'South Africa', lat: -26.2, lon: 28.05, biome: 'forest', culture: 'southern-africa', tier: 3, color: '#eab308', description: 'City of Gold: financial towers, mine dumps & leafy suburbs.' },
  { id: 'cape-town', name: 'Cape Town', country: 'South Africa', lat: -33.92, lon: 18.42, biome: 'coast', culture: 'southern-africa', tier: 3, color: '#0ea5e9', description: 'Table Mountain harbour city of Bo-Kaap colours & waterfront piers.' },
  { id: 'durban', name: 'Durban', country: 'South Africa', lat: -29.86, lon: 31.02, biome: 'coast', culture: 'southern-africa', tier: 2, color: '#06b6d4', description: 'Warm Indian Ocean surf city with a Golden Mile beachfront.' },
  { id: 'lusaka', name: 'Lusaka', country: 'Zambia', lat: -15.39, lon: 28.32, biome: 'savanna', culture: 'southern-africa', tier: 1, color: '#16a34a', description: 'Plateau capital of Cairo Road shops & jacaranda avenues.' },
  { id: 'harare', name: 'Harare', country: 'Zimbabwe', lat: -17.83, lon: 31.05, biome: 'savanna', culture: 'southern-africa', tier: 1, color: '#f97316', description: 'Garden-city capital with granite kopjes & flowering avenues.' },
  { id: 'maputo', name: 'Maputo', country: 'Mozambique', lat: -25.97, lon: 32.57, biome: 'coast', culture: 'southern-africa', tier: 1, color: '#ef4444', description: 'Art-deco bay capital of acacia avenues & seafood markets.' },
  { id: 'windhoek', name: 'Windhoek', country: 'Namibia', lat: -22.56, lon: 17.08, biome: 'savanna', culture: 'southern-africa', tier: 1, color: '#d97706', description: 'Clean highland capital on the edge of the Namib & Kalahari.' },
  { id: 'antananarivo', name: 'Antananarivo', country: 'Madagascar', lat: -18.88, lon: 47.51, biome: 'forest', culture: 'east-africa', tier: 1, color: '#a855f7', description: 'Hill city of rice paddies, red-brick houses & royal palaces.' },

  // ---------------- North Africa ----------------
  { id: 'cairo', name: 'Cairo', country: 'Egypt', lat: 30.04, lon: 31.24, biome: 'savanna', culture: 'north-africa', tier: 3, color: '#f59e0b', description: 'Nile megacity of bazaars, minarets & the Giza pyramids nearby.' },
  { id: 'alexandria', name: 'Alexandria', country: 'Egypt', lat: 31.2, lon: 29.92, biome: 'coast', culture: 'north-africa', tier: 2, color: '#38bdf8', description: 'Mediterranean corniche city of libraries, trams & cafés.' },
  { id: 'casablanca', name: 'Casablanca', country: 'Morocco', lat: 33.57, lon: -7.59, biome: 'coast', culture: 'north-africa', tier: 2, color: '#14b8a6', description: 'White Atlantic city of art-deco blocks & the Hassan II Mosque.' },
  { id: 'marrakech', name: 'Marrakech', country: 'Morocco', lat: 31.63, lon: -8.0, biome: 'savanna', culture: 'north-africa', tier: 2, color: '#dc2626', description: 'Red-walled medina of souks, riads & Jemaa el-Fnaa square.' },
  { id: 'algiers', name: 'Algiers', country: 'Algeria', lat: 36.75, lon: 3.06, biome: 'coast', culture: 'north-africa', tier: 2, color: '#22c55e', description: 'Whitewashed bay capital rising from the port to the Casbah.' },
  { id: 'tunis', name: 'Tunis', country: 'Tunisia', lat: 36.81, lon: 10.18, biome: 'coast', culture: 'north-africa', tier: 1, color: '#0ea5e9', description: 'Medina lanes, French boulevards & blue-and-white seaside villages.' },

  // ---------------- Europe ----------------
  { id: 'london', name: 'London', country: 'United Kingdom', lat: 51.51, lon: -0.13, biome: 'forest', culture: 'europe', tier: 3, color: '#e11d48', description: 'Thames city of red buses, brick terraces, royal parks & the Square Mile.' },
  { id: 'manchester', name: 'Manchester', country: 'United Kingdom', lat: 53.48, lon: -2.24, biome: 'forest', culture: 'europe', tier: 2, color: '#f43f5e', description: 'Red-brick mills, canals, music venues & football grounds.' },
  { id: 'edinburgh', name: 'Edinburgh', country: 'United Kingdom', lat: 55.95, lon: -3.19, biome: 'forest', culture: 'europe', tier: 1, color: '#6366f1', description: 'Stone Old Town and castle rock above Georgian New Town crescents.' },
  { id: 'dublin', name: 'Dublin', country: 'Ireland', lat: 53.35, lon: -6.26, biome: 'forest', culture: 'europe', tier: 2, color: '#22c55e', description: 'Liffey quays, Georgian doors, pubs & Trinity College.' },
  { id: 'paris', name: 'Paris', country: 'France', lat: 48.86, lon: 2.35, biome: 'volta', culture: 'europe', tier: 3, color: '#3b82f6', description: 'Haussmann boulevards, cafés, the Seine & a European Spaceport.', isSpaceport: true },
  { id: 'amsterdam', name: 'Amsterdam', country: 'Netherlands', lat: 52.37, lon: 4.9, biome: 'coast', culture: 'europe', tier: 2, color: '#f97316', description: 'Canal rings of gabled townhouses, bridges & bicycles everywhere.' },
  { id: 'brussels', name: 'Brussels', country: 'Belgium', lat: 50.85, lon: 4.35, biome: 'forest', culture: 'europe', tier: 2, color: '#eab308', description: 'Grand-Place guildhalls, EU towers & art-nouveau streets.' },
  { id: 'berlin', name: 'Berlin', country: 'Germany', lat: 52.52, lon: 13.4, biome: 'forest', culture: 'europe', tier: 3, color: '#facc15', description: 'Spree riverside capital of historic gates, U-Bahn & creative districts.' },
  { id: 'hamburg', name: 'Hamburg', country: 'Germany', lat: 53.55, lon: 9.99, biome: 'coast', culture: 'europe', tier: 2, color: '#0ea5e9', description: 'Elbe harbour city of red-brick warehouses & the Elbphilharmonie.' },
  { id: 'munich', name: 'Munich', country: 'Germany', lat: 48.14, lon: 11.58, biome: 'volta', culture: 'europe', tier: 2, color: '#2563eb', description: 'Bavarian squares, beer gardens & alpine views.' },
  { id: 'zurich', name: 'Zurich', country: 'Switzerland', lat: 47.38, lon: 8.54, biome: 'volta', culture: 'europe', tier: 1, color: '#ef4444', description: 'Lakeside banking city of trams, old-town lanes & alpine air.' },
  { id: 'vienna', name: 'Vienna', country: 'Austria', lat: 48.21, lon: 16.37, biome: 'forest', culture: 'europe', tier: 2, color: '#be123c', description: 'Imperial Ringstrasse palaces, coffee houses & concert halls.' },
  { id: 'prague', name: 'Prague', country: 'Czechia', lat: 50.08, lon: 14.44, biome: 'forest', culture: 'europe', tier: 2, color: '#f59e0b', description: 'Spired old town, Charles Bridge & a hilltop castle.' },
  { id: 'warsaw', name: 'Warsaw', country: 'Poland', lat: 52.23, lon: 21.01, biome: 'forest', culture: 'europe', tier: 2, color: '#dc2626', description: 'Rebuilt old town beside modern towers on the Vistula.' },
  { id: 'madrid', name: 'Madrid', country: 'Spain', lat: 40.42, lon: -3.7, biome: 'savanna', culture: 'europe', tier: 3, color: '#f97316', description: 'Sunny royal plazas, tapas bars & the Gran Vía.' },
  { id: 'barcelona', name: 'Barcelona', country: 'Spain', lat: 41.39, lon: 2.17, biome: 'coast', culture: 'europe', tier: 2, color: '#ef4444', description: 'Mediterranean beaches, Eixample blocks & Gaudí spires.' },
  { id: 'lisbon', name: 'Lisbon', country: 'Portugal', lat: 38.72, lon: -9.14, biome: 'coast', culture: 'europe', tier: 2, color: '#eab308', description: 'Hilly tiled streets, yellow trams & Tagus river views.' },
  { id: 'rome', name: 'Rome', country: 'Italy', lat: 41.9, lon: 12.5, biome: 'volta', culture: 'europe', tier: 3, color: '#22c55e', description: 'Eternal City piazzas, ancient arches & espresso bars.' },
  { id: 'milan', name: 'Milan', country: 'Italy', lat: 45.46, lon: 9.19, biome: 'forest', culture: 'europe', tier: 2, color: '#a855f7', description: 'Fashion capital of the Duomo, galleries & modern towers.' },
  { id: 'athens', name: 'Athens', country: 'Greece', lat: 37.98, lon: 23.73, biome: 'savanna', culture: 'europe', tier: 2, color: '#38bdf8', description: 'White city around the Acropolis with tavernas & sea views.' },
  { id: 'istanbul', name: 'Istanbul', country: 'Turkey', lat: 41.01, lon: 28.98, biome: 'coast', culture: 'middle-east', tier: 3, color: '#e11d48', description: 'Bosphorus city of domes, minarets, bazaars & ferries.' },
  { id: 'copenhagen', name: 'Copenhagen', country: 'Denmark', lat: 55.68, lon: 12.57, biome: 'coast', culture: 'europe', tier: 2, color: '#f43f5e', description: 'Harbour city of Nyhavn houses, cycle lanes & design.' },
  { id: 'oslo', name: 'Oslo', country: 'Norway', lat: 59.91, lon: 10.75, biome: 'forest', culture: 'europe', tier: 1, color: '#0284c7', description: 'Fjord capital of an opera house, forests & wooden villas.' },
  { id: 'stockholm', name: 'Stockholm', country: 'Sweden', lat: 59.33, lon: 18.07, biome: 'coast', culture: 'europe', tier: 2, color: '#2563eb', description: 'Capital on fourteen islands with ochre old-town alleys.' },
  { id: 'helsinki', name: 'Helsinki', country: 'Finland', lat: 60.17, lon: 24.94, biome: 'coast', culture: 'europe', tier: 1, color: '#60a5fa', description: 'Baltic harbour city of granite, trams & saunas.' },
  { id: 'kyiv', name: 'Kyiv', country: 'Ukraine', lat: 50.45, lon: 30.52, biome: 'forest', culture: 'europe', tier: 2, color: '#facc15', description: 'Dnipro city of golden domes, chestnut avenues & wide boulevards.' },
  { id: 'moscow', name: 'Moscow', country: 'Russia', lat: 55.76, lon: 37.62, biome: 'forest', culture: 'europe', tier: 3, color: '#dc2626', description: 'Vast capital of onion domes, ring roads & Stalinist towers.' },
  { id: 'reykjavik', name: 'Reykjavík', country: 'Iceland', lat: 64.15, lon: -21.94, biome: 'coast', culture: 'europe', tier: 1, color: '#67e8f9', description: 'Colourful tin-roofed houses on a North Atlantic bay.' },

  // ---------------- North America ----------------
  { id: 'new-york', name: 'New York City', country: 'United States', lat: 40.71, lon: -74.0, biome: 'coast', culture: 'north-america', tier: 3, color: '#38bdf8', description: 'Midtown skyscrapers, yellow cabs, brownstones & Central Park.' },
  { id: 'washington', name: 'Washington, D.C.', country: 'United States', lat: 38.9, lon: -77.04, biome: 'forest', culture: 'north-america', tier: 2, color: '#60a5fa', description: 'Marble monuments, the National Mall & leafy row-house streets.' },
  { id: 'boston', name: 'Boston', country: 'United States', lat: 42.36, lon: -71.06, biome: 'coast', culture: 'north-america', tier: 2, color: '#ef4444', description: 'Red-brick harbour city of universities & historic trails.' },
  { id: 'chicago', name: 'Chicago', country: 'United States', lat: 41.88, lon: -87.63, biome: 'coast', culture: 'north-america', tier: 3, color: '#3b82f6', description: 'Lakefront skyline, the Loop, elevated trains & deep-dish pizza.' },
  { id: 'miami', name: 'Miami', country: 'United States', lat: 25.76, lon: -80.19, biome: 'coast', culture: 'north-america', tier: 2, color: '#ec4899', description: 'Art-deco beachfront, palm boulevards & bayside towers.' },
  { id: 'cape-canaveral', name: 'Cape Canaveral Spaceport', country: 'United States', lat: 28.39, lon: -80.6, biome: 'coast', culture: 'north-america', tier: 1, color: '#60a5fa', description: 'Launch Complex 39 with active rockets bound for the ISS & the Moon!', isSpaceport: true },
  { id: 'houston', name: 'Houston', country: 'United States', lat: 29.76, lon: -95.37, biome: 'coast', culture: 'north-america', tier: 3, color: '#f97316', description: 'Sprawling energy capital of freeways, towers & Mission Control.' },
  { id: 'denver', name: 'Denver', country: 'United States', lat: 39.74, lon: -104.99, biome: 'savanna', culture: 'north-america', tier: 2, color: '#84cc16', description: 'Mile-high city at the foot of the Rocky Mountains.' },
  { id: 'las-vegas', name: 'Las Vegas', country: 'United States', lat: 36.17, lon: -115.14, biome: 'savanna', culture: 'north-america', tier: 2, color: '#facc15', description: 'Desert Strip of neon casino resorts & wedding chapels.' },
  { id: 'los-angeles', name: 'Los Angeles', country: 'United States', lat: 34.05, lon: -118.24, biome: 'coast', culture: 'north-america', tier: 3, color: '#f59e0b', description: 'Palm-lined boulevards, studios, beaches & endless freeways.' },
  { id: 'san-francisco', name: 'San Francisco', country: 'United States', lat: 37.77, lon: -122.42, biome: 'coast', culture: 'north-america', tier: 2, color: '#ef4444', description: 'Steep streets, cable cars, Victorian houses & the Golden Gate.' },
  { id: 'seattle', name: 'Seattle', country: 'United States', lat: 47.61, lon: -122.33, biome: 'forest', culture: 'north-america', tier: 2, color: '#10b981', description: 'Evergreen port city of coffee, ferries & the Space Needle.' },
  { id: 'anchorage', name: 'Anchorage', country: 'United States', lat: 61.22, lon: -149.9, biome: 'forest', culture: 'north-america', tier: 1, color: '#22d3ee', description: 'Frontier city between mountains and the Cook Inlet.' },
  { id: 'honolulu', name: 'Honolulu', country: 'United States', lat: 21.31, lon: -157.86, biome: 'coast', culture: 'oceania', tier: 2, color: '#2dd4bf', description: 'Pacific island city of Waikiki surf & volcanic ridges.' },
  { id: 'toronto', name: 'Toronto', country: 'Canada', lat: 43.65, lon: -79.38, biome: 'forest', culture: 'north-america', tier: 3, color: '#ef4444', description: 'Lakefront skyline, streetcars & multicultural neighbourhoods.' },
  { id: 'montreal', name: 'Montreal', country: 'Canada', lat: 45.5, lon: -73.57, biome: 'forest', culture: 'north-america', tier: 2, color: '#3b82f6', description: 'French-speaking island city of stone churches & spiral staircases.' },
  { id: 'vancouver', name: 'Vancouver', country: 'Canada', lat: 49.28, lon: -123.12, biome: 'coast', culture: 'north-america', tier: 2, color: '#14b8a6', description: 'Glass towers between ocean inlets and snowy mountains.' },
  { id: 'mexico-city', name: 'Mexico City', country: 'Mexico', lat: 19.43, lon: -99.13, biome: 'savanna', culture: 'latin-america', tier: 3, color: '#10b981', description: 'Highland megacity of grand plazas, colourful blocks & street food.' },
  { id: 'monterrey', name: 'Monterrey', country: 'Mexico', lat: 25.69, lon: -100.32, biome: 'savanna', culture: 'latin-america', tier: 2, color: '#16a34a', description: 'Industrial city under the jagged Cerro de la Silla.' },
  { id: 'havana', name: 'Havana', country: 'Cuba', lat: 23.11, lon: -82.37, biome: 'coast', culture: 'latin-america', tier: 2, color: '#f43f5e', description: 'Pastel colonial streets, the Malecón & vintage cars.' },
  { id: 'kingston', name: 'Kingston', country: 'Jamaica', lat: 17.97, lon: -76.79, biome: 'coast', culture: 'latin-america', tier: 1, color: '#facc15', description: 'Harbour capital of reggae, Blue Mountain views & markets.' },
  { id: 'panama-city', name: 'Panama City', country: 'Panama', lat: 8.98, lon: -79.52, biome: 'coast', culture: 'latin-america', tier: 2, color: '#0ea5e9', description: 'Canal-side skyline next to the old Casco Viejo quarter.' },

  // ---------------- South America ----------------
  { id: 'bogota', name: 'Bogotá', country: 'Colombia', lat: 4.71, lon: -74.07, biome: 'volta', culture: 'latin-america', tier: 3, color: '#eab308', description: 'Andean capital of brick towers, murals & Monserrate peak.' },
  { id: 'caracas', name: 'Caracas', country: 'Venezuela', lat: 10.48, lon: -66.9, biome: 'volta', culture: 'latin-america', tier: 2, color: '#ef4444', description: 'Valley city beneath the green wall of El Ávila.' },
  { id: 'lima', name: 'Lima', country: 'Peru', lat: -12.05, lon: -77.04, biome: 'coast', culture: 'latin-america', tier: 3, color: '#dc2626', description: 'Pacific clifftop capital of colonial balconies & ceviche.' },
  { id: 'santiago', name: 'Santiago', country: 'Chile', lat: -33.45, lon: -70.67, biome: 'volta', culture: 'latin-america', tier: 2, color: '#2563eb', description: 'Andes-ringed capital of plazas, towers & vineyards.' },
  { id: 'buenos-aires', name: 'Buenos Aires', country: 'Argentina', lat: -34.6, lon: -58.38, biome: 'coast', culture: 'latin-america', tier: 3, color: '#38bdf8', description: 'Grand avenues, tango halls & European-style barrios.' },
  { id: 'montevideo', name: 'Montevideo', country: 'Uruguay', lat: -34.9, lon: -56.16, biome: 'coast', culture: 'latin-america', tier: 1, color: '#60a5fa', description: 'River Plate capital with a long seaside rambla.' },
  { id: 'sao-paulo', name: 'São Paulo', country: 'Brazil', lat: -23.55, lon: -46.63, biome: 'forest', culture: 'latin-america', tier: 3, color: '#eab308', description: 'Endless skyscraper canyon, avenues & food markets.' },
  { id: 'rio', name: 'Rio de Janeiro', country: 'Brazil', lat: -22.91, lon: -43.17, biome: 'coast', culture: 'latin-america', tier: 3, color: '#22c55e', description: 'Granite peaks over Copacabana beaches & samba streets.' },
  { id: 'salvador', name: 'Salvador', country: 'Brazil', lat: -12.97, lon: -38.5, biome: 'coast', culture: 'latin-america', tier: 2, color: '#f59e0b', description: 'Afro-Brazilian capital of colourful Pelourinho hills.' },
  { id: 'manaus', name: 'Manaus', country: 'Brazil', lat: -3.12, lon: -60.02, biome: 'forest', culture: 'latin-america', tier: 1, color: '#16a34a', description: 'Amazon river port deep in the rainforest with an opera house.' },

  // ---------------- Middle East & Central Asia ----------------
  { id: 'dubai', name: 'Dubai', country: 'UAE', lat: 25.2, lon: 55.27, biome: 'savanna', culture: 'middle-east', tier: 3, color: '#facc15', description: 'Desert supertowers, illuminated marinas & eight-lane highways.' },
  { id: 'doha', name: 'Doha', country: 'Qatar', lat: 25.29, lon: 51.53, biome: 'savanna', culture: 'middle-east', tier: 2, color: '#a855f7', description: 'Corniche skyline curving round a turquoise bay.' },
  { id: 'riyadh', name: 'Riyadh', country: 'Saudi Arabia', lat: 24.71, lon: 46.68, biome: 'savanna', culture: 'middle-east', tier: 3, color: '#16a34a', description: 'Desert capital of landmark towers & grand mosques.' },
  { id: 'jeddah', name: 'Jeddah', country: 'Saudi Arabia', lat: 21.49, lon: 39.19, biome: 'coast', culture: 'middle-east', tier: 2, color: '#0ea5e9', description: 'Red Sea port of coral-stone old town & a seaside fountain.' },
  { id: 'tehran', name: 'Tehran', country: 'Iran', lat: 35.69, lon: 51.39, biome: 'savanna', culture: 'middle-east', tier: 3, color: '#f97316', description: 'Mountain-backed capital of bazaars, parks & a tall tower.' },
  { id: 'tashkent', name: 'Tashkent', country: 'Uzbekistan', lat: 41.3, lon: 69.24, biome: 'savanna', culture: 'middle-east', tier: 1, color: '#14b8a6', description: 'Silk Road capital of turquoise domes & wide avenues.' },
  { id: 'almaty', name: 'Almaty', country: 'Kazakhstan', lat: 43.24, lon: 76.89, biome: 'forest', culture: 'middle-east', tier: 1, color: '#38bdf8', description: 'Tree-lined city at the foot of the snowy Tian Shan.' },

  // ---------------- South Asia ----------------
  { id: 'karachi', name: 'Karachi', country: 'Pakistan', lat: 24.86, lon: 67.0, biome: 'coast', culture: 'south-asia', tier: 3, color: '#22c55e', description: 'Arabian Sea megacity of markets, harbours & painted buses.' },
  { id: 'new-delhi', name: 'New Delhi', country: 'India', lat: 28.61, lon: 77.21, biome: 'savanna', culture: 'south-asia', tier: 3, color: '#fb923c', description: 'Monumental avenues, Old Delhi bazaars & tree-lined bungalows.' },
  { id: 'mumbai', name: 'Mumbai', country: 'India', lat: 19.08, lon: 72.88, biome: 'coast', culture: 'south-asia', tier: 3, color: '#f97316', description: 'Marine Drive, Victorian stations, towers & busy local trains.' },
  { id: 'bengaluru', name: 'Bengaluru', country: 'India', lat: 12.97, lon: 77.59, biome: 'forest', culture: 'south-asia', tier: 2, color: '#a855f7', description: 'Garden city turned tech hub of parks & office parks.' },
  { id: 'kolkata', name: 'Kolkata', country: 'India', lat: 22.57, lon: 88.36, biome: 'coast', culture: 'south-asia', tier: 2, color: '#facc15', description: 'Colonial avenues, yellow taxis, trams & the Howrah Bridge.' },
  { id: 'dhaka', name: 'Dhaka', country: 'Bangladesh', lat: 23.81, lon: 90.41, biome: 'forest', culture: 'south-asia', tier: 3, color: '#10b981', description: 'Dense river capital of rickshaws, markets & mosques.' },
  { id: 'kathmandu', name: 'Kathmandu', country: 'Nepal', lat: 27.72, lon: 85.32, biome: 'volta', culture: 'south-asia', tier: 1, color: '#ef4444', description: 'Himalayan valley of temples, stupas & brick courtyards.' },
  { id: 'colombo', name: 'Colombo', country: 'Sri Lanka', lat: 6.93, lon: 79.86, biome: 'coast', culture: 'south-asia', tier: 1, color: '#06b6d4', description: 'Palm-fringed port with a seafront green & colonial forts.' },

  // ---------------- East Asia ----------------
  { id: 'beijing', name: 'Beijing', country: 'China', lat: 39.9, lon: 116.4, biome: 'volta', culture: 'east-asia', tier: 3, color: '#dc2626', description: 'Imperial courtyards, hutong alleys & concentric ring roads.' },
  { id: 'shanghai', name: 'Shanghai', country: 'China', lat: 31.23, lon: 121.47, biome: 'coast', culture: 'east-asia', tier: 3, color: '#ef4444', description: 'Pudong supertowers facing the historic Bund.' },
  { id: 'hong-kong', name: 'Hong Kong', country: 'China', lat: 22.32, lon: 114.17, biome: 'coast', culture: 'east-asia', tier: 3, color: '#f43f5e', description: 'Vertical harbour city of towers, trams & neon streets.' },
  { id: 'chengdu', name: 'Chengdu', country: 'China', lat: 30.57, lon: 104.07, biome: 'forest', culture: 'east-asia', tier: 2, color: '#22c55e', description: 'Teahouse city of spicy food, parks & giant pandas.' },
  { id: 'xian', name: "Xi'an", country: 'China', lat: 34.34, lon: 108.94, biome: 'savanna', culture: 'east-asia', tier: 2, color: '#d97706', description: 'Walled ancient capital at the start of the Silk Road.' },
  { id: 'seoul', name: 'Seoul', country: 'South Korea', lat: 37.57, lon: 126.98, biome: 'volta', culture: 'east-asia', tier: 3, color: '#3b82f6', description: 'Mountain-framed city of palaces, neon & street food.' },
  { id: 'tokyo', name: 'Tokyo', country: 'Japan', lat: 35.68, lon: 139.69, biome: 'coast', culture: 'east-asia', tier: 3, color: '#ec4899', description: 'Shibuya crossings, skyscrapers & the Tanegashima launch link!', isSpaceport: true },
  { id: 'osaka', name: 'Osaka', country: 'Japan', lat: 34.69, lon: 135.5, biome: 'coast', culture: 'east-asia', tier: 2, color: '#f472b6', description: 'Canal-side food capital of neon signs & a castle park.' },
  { id: 'taipei', name: 'Taipei', country: 'Taiwan', lat: 25.03, lon: 121.57, biome: 'forest', culture: 'east-asia', tier: 2, color: '#14b8a6', description: 'Night markets beneath the bamboo-shaped Taipei 101.' },
  { id: 'ulaanbaatar', name: 'Ulaanbaatar', country: 'Mongolia', lat: 47.89, lon: 106.91, biome: 'savanna', culture: 'east-asia', tier: 1, color: '#60a5fa', description: 'Steppe capital ringed by ger districts & rolling hills.' },

  // ---------------- Southeast Asia ----------------
  { id: 'bangkok', name: 'Bangkok', country: 'Thailand', lat: 13.76, lon: 100.5, biome: 'coast', culture: 'southeast-asia', tier: 3, color: '#f59e0b', description: 'Golden temples, river boats, tuk-tuks & sky trains.' },
  { id: 'hanoi', name: 'Hanoi', country: 'Vietnam', lat: 21.03, lon: 105.85, biome: 'forest', culture: 'southeast-asia', tier: 2, color: '#dc2626', description: 'Lakeside old quarter of tube houses & scooter swarms.' },
  { id: 'ho-chi-minh', name: 'Ho Chi Minh City', country: 'Vietnam', lat: 10.82, lon: 106.63, biome: 'coast', culture: 'southeast-asia', tier: 3, color: '#f97316', description: 'Busy river city of colonial boulevards & rooftop bars.' },
  { id: 'kuala-lumpur', name: 'Kuala Lumpur', country: 'Malaysia', lat: 3.14, lon: 101.69, biome: 'forest', culture: 'southeast-asia', tier: 2, color: '#2563eb', description: 'Twin towers above hawker stalls & tropical greenery.' },
  { id: 'singapore', name: 'Singapore', country: 'Singapore', lat: 1.35, lon: 103.82, biome: 'coast', culture: 'southeast-asia', tier: 3, color: '#ef4444', description: 'Garden city-state of a marina skyline & hawker centres.' },
  { id: 'jakarta', name: 'Jakarta', country: 'Indonesia', lat: -6.21, lon: 106.85, biome: 'coast', culture: 'southeast-asia', tier: 3, color: '#22c55e', description: 'Vast Java capital of towers, kampungs & traffic.' },
  { id: 'denpasar', name: 'Denpasar (Bali)', country: 'Indonesia', lat: -8.65, lon: 115.22, biome: 'coast', culture: 'southeast-asia', tier: 1, color: '#2dd4bf', description: 'Temple gateways, rice terraces & surf beaches.' },
  { id: 'manila', name: 'Manila', country: 'Philippines', lat: 14.6, lon: 120.98, biome: 'coast', culture: 'southeast-asia', tier: 3, color: '#3b82f6', description: 'Bay city of jeepneys, Intramuros walls & glittering malls.' },

  // ---------------- Oceania ----------------
  { id: 'sydney', name: 'Sydney', country: 'Australia', lat: -33.87, lon: 151.21, biome: 'coast', culture: 'oceania', tier: 3, color: '#06b6d4', description: 'Harbour bridge, opera house sails & golden surf beaches.' },
  { id: 'melbourne', name: 'Melbourne', country: 'Australia', lat: -37.81, lon: 144.96, biome: 'coast', culture: 'oceania', tier: 3, color: '#8b5cf6', description: 'Laneway cafés, trams & bayside suburbs.' },
  { id: 'brisbane', name: 'Brisbane', country: 'Australia', lat: -27.47, lon: 153.03, biome: 'coast', culture: 'oceania', tier: 2, color: '#f97316', description: 'Subtropical river city of Queenslander houses.' },
  { id: 'perth', name: 'Perth', country: 'Australia', lat: -31.95, lon: 115.86, biome: 'coast', culture: 'oceania', tier: 2, color: '#facc15', description: 'Sunny Indian Ocean city on the Swan River.' },
  { id: 'darwin', name: 'Darwin', country: 'Australia', lat: -12.46, lon: 130.84, biome: 'savanna', culture: 'oceania', tier: 1, color: '#ea580c', description: 'Tropical top-end harbour town near the outback.' },
  { id: 'auckland', name: 'Auckland', country: 'New Zealand', lat: -36.85, lon: 174.76, biome: 'coast', culture: 'oceania', tier: 2, color: '#14b8a6', description: 'City of sails on volcanic hills between two harbours.' },
  { id: 'port-moresby', name: 'Port Moresby', country: 'Papua New Guinea', lat: -9.44, lon: 147.18, biome: 'forest', culture: 'oceania', tier: 1, color: '#16a34a', description: 'Hilly Coral Sea capital fringed by stilt villages.' },
  { id: 'suva', name: 'Suva', country: 'Fiji', lat: -18.14, lon: 178.44, biome: 'coast', culture: 'oceania', tier: 1, color: '#22d3ee', description: 'Rainy South Pacific harbour of colonial buildings & markets.' },
  // ---------------- More capitals & landmark cities ----------------
  { id: 'conakry', name: 'Conakry', country: 'Guinea', lat: 9.64, lon: -13.58, biome: 'coast', culture: 'west-africa', tier: 1, color: '#16a34a', description: 'Atlantic peninsula capital of markets & palm-lined corniches.' },
  { id: 'nouakchott', name: 'Nouakchott', country: 'Mauritania', lat: 18.08, lon: -15.98, biome: 'savanna', culture: 'north-africa', tier: 1, color: '#d97706', description: 'Saharan coastal capital where dunes meet the ocean.' },
  { id: 'libreville', name: 'Libreville', country: 'Gabon', lat: 0.42, lon: 9.47, biome: 'forest', culture: 'west-africa', tier: 1, color: '#059669', description: 'Equatorial rainforest capital on the Gabon estuary.' },
  { id: 'mogadishu', name: 'Mogadishu', country: 'Somalia', lat: 2.05, lon: 45.32, biome: 'coast', culture: 'east-africa', tier: 1, color: '#0ea5e9', description: 'Indian Ocean port of white-washed old town lanes.' },
  { id: 'tripoli', name: 'Tripoli', country: 'Libya', lat: 32.89, lon: 13.19, biome: 'coast', culture: 'north-africa', tier: 1, color: '#f59e0b', description: 'Mediterranean medina beneath the Red Castle.' },
  { id: 'agra', name: 'Agra', country: 'India', lat: 27.18, lon: 78.01, biome: 'savanna', culture: 'south-asia', tier: 2, color: '#f8fafc', description: 'Home of the white marble Taj Mahal on the Yamuna river.' },
  { id: 'giza', name: 'Giza', country: 'Egypt', lat: 29.98, lon: 31.13, biome: 'savanna', culture: 'north-africa', tier: 2, color: '#eab308', description: 'The Great Pyramids & the Sphinx on the desert plateau.' },
  { id: 'baghdad', name: 'Baghdad', country: 'Iraq', lat: 33.31, lon: 44.37, biome: 'savanna', culture: 'middle-east', tier: 2, color: '#ca8a04', description: 'Ancient Tigris river capital of domes and souks.' },
  { id: 'amman', name: 'Amman', country: 'Jordan', lat: 31.95, lon: 35.93, biome: 'savanna', culture: 'middle-east', tier: 1, color: '#d6d3d1', description: 'Hillside limestone city with a Roman amphitheatre.' },
  { id: 'ankara', name: 'Ankara', country: 'Turkey', lat: 39.93, lon: 32.86, biome: 'savanna', culture: 'middle-east', tier: 2, color: '#ef4444', description: 'Anatolian capital crowned by its old citadel.' },
  { id: 'budapest', name: 'Budapest', country: 'Hungary', lat: 47.5, lon: 19.04, biome: 'volta', culture: 'europe', tier: 2, color: '#16a34a', description: 'Twin cities of Buda & Pest joined by Danube bridges.' },
  { id: 'bucharest', name: 'Bucharest', country: 'Romania', lat: 44.43, lon: 26.1, biome: 'forest', culture: 'europe', tier: 2, color: '#facc15', description: 'Grand boulevards & the colossal Palace of Parliament.' },
  { id: 'belgrade', name: 'Belgrade', country: 'Serbia', lat: 44.79, lon: 20.45, biome: 'volta', culture: 'europe', tier: 1, color: '#dc2626', description: 'Fortress city where the Sava meets the Danube.' },
  { id: 'saint-petersburg', name: 'Saint Petersburg', country: 'Russia', lat: 59.94, lon: 30.31, biome: 'volta', culture: 'europe', tier: 2, color: '#60a5fa', description: 'Canals, palaces & white nights on the Neva.' },
  { id: 'islamabad', name: 'Islamabad', country: 'Pakistan', lat: 33.68, lon: 73.05, biome: 'forest', culture: 'south-asia', tier: 2, color: '#16a34a', description: 'Green planned capital beneath the Margalla Hills.' },
  { id: 'yangon', name: 'Yangon', country: 'Myanmar', lat: 16.84, lon: 96.17, biome: 'forest', culture: 'southeast-asia', tier: 2, color: '#eab308', description: 'Golden stupas & colonial streets by the river.' },
  { id: 'phnom-penh', name: 'Phnom Penh', country: 'Cambodia', lat: 11.56, lon: 104.92, biome: 'volta', culture: 'southeast-asia', tier: 1, color: '#f59e0b', description: 'Royal palace riverfront where the Mekong meets the Tonlé Sap.' },
  { id: 'vladivostok', name: 'Vladivostok', country: 'Russia', lat: 43.12, lon: 131.89, biome: 'coast', culture: 'europe', tier: 1, color: '#38bdf8', description: 'Pacific terminus of the Trans-Siberian railway.' },
  { id: 'novosibirsk', name: 'Novosibirsk', country: 'Russia', lat: 55.03, lon: 82.92, biome: 'forest', culture: 'europe', tier: 1, color: '#22c55e', description: 'Siberian city on the Ob river amid the taiga.' },
  { id: 'atlanta', name: 'Atlanta', country: 'United States', lat: 33.75, lon: -84.39, biome: 'forest', culture: 'north-america', tier: 2, color: '#ef4444', description: 'Leafy southern metropolis & the world\'s busiest airport.' },
  { id: 'dallas', name: 'Dallas', country: 'United States', lat: 32.78, lon: -96.8, biome: 'savanna', culture: 'north-america', tier: 2, color: '#3b82f6', description: 'Glass towers & freeways across the Texas plains.' },
  { id: 'phoenix', name: 'Phoenix', country: 'United States', lat: 33.45, lon: -112.07, biome: 'savanna', culture: 'north-america', tier: 2, color: '#f97316', description: 'Sonoran desert city of saguaros & sunsets.' },
  { id: 'new-orleans', name: 'New Orleans', country: 'United States', lat: 29.95, lon: -90.07, biome: 'volta', culture: 'north-america', tier: 1, color: '#a855f7', description: 'Jazz, balconies & the Mississippi delta.' },
  { id: 'calgary', name: 'Calgary', country: 'Canada', lat: 51.05, lon: -114.07, biome: 'savanna', culture: 'north-america', tier: 1, color: '#dc2626', description: 'Prairie city at the foot of the Rocky Mountains.' },
  { id: 'guatemala-city', name: 'Guatemala City', country: 'Guatemala', lat: 14.63, lon: -90.51, biome: 'forest', culture: 'latin-america', tier: 1, color: '#22c55e', description: 'Highland capital ringed by volcanoes.' },
  { id: 'san-jose', name: 'San José', country: 'Costa Rica', lat: 9.93, lon: -84.08, biome: 'forest', culture: 'latin-america', tier: 1, color: '#16a34a', description: 'Central valley capital between cloud forests.' },
  { id: 'santo-domingo', name: 'Santo Domingo', country: 'Dominican Republic', lat: 18.49, lon: -69.93, biome: 'coast', culture: 'latin-america', tier: 1, color: '#2563eb', description: 'Oldest colonial city of the Americas on the Caribbean.' },
  { id: 'quito', name: 'Quito', country: 'Ecuador', lat: -0.18, lon: -78.47, biome: 'forest', culture: 'latin-america', tier: 1, color: '#eab308', description: 'Andean capital right on the equator.' },
  { id: 'la-paz', name: 'La Paz', country: 'Bolivia', lat: -16.5, lon: -68.15, biome: 'savanna', culture: 'latin-america', tier: 1, color: '#dc2626', description: 'The world\'s highest capital, with cable-car commutes.' },
  { id: 'asuncion', name: 'Asunción', country: 'Paraguay', lat: -25.26, lon: -57.58, biome: 'forest', culture: 'latin-america', tier: 1, color: '#2563eb', description: 'Riverside capital of colonial plazas.' },
  { id: 'brasilia', name: 'Brasília', country: 'Brazil', lat: -15.79, lon: -47.88, biome: 'savanna', culture: 'latin-america', tier: 2, color: '#22c55e', description: 'Modernist planned capital on the cerrado plateau.' },
  { id: 'adelaide', name: 'Adelaide', country: 'Australia', lat: -34.93, lon: 138.6, biome: 'coast', culture: 'oceania', tier: 1, color: '#ef4444', description: 'Wine-country city of parklands & beaches.' },
  { id: 'wellington', name: 'Wellington', country: 'New Zealand', lat: -41.29, lon: 174.78, biome: 'coast', culture: 'oceania', tier: 1, color: '#0ea5e9', description: 'Windy harbour capital framed by green hills.' },
];

// Ghana's regional towns at their real coordinates. Their gameplay metadata (region label,
// description, colour) lives in worldLogic.ts; only the position is decided here.
const GHANA_TOWNS: Array<[string, string, number, number, CityBiome]> = [
  ['kasoa', 'Kasoa', 5.534, -0.417, 'coast'], ['winneba', 'Winneba', 5.351, -0.623, 'coast'],
  ['cape-coast', 'Cape Coast', 5.105, -1.247, 'coast'], ['elmina', 'Elmina', 5.085, -1.35, 'coast'],
  ['mankessim', 'Mankessim', 5.274, -1.016, 'coast'], ['saltpond', 'Saltpond', 5.209, -1.067, 'coast'],
  ['axim', 'Axim', 4.869, -2.241, 'coast'], ['tarkwa', 'Tarkwa', 5.3, -1.995, 'coast'],
  ['prestea', 'Prestea', 5.433, -2.143, 'coast'], ['madina', 'Madina', 5.668, -0.165, 'coast'],
  ['east-legon', 'East Legon', 5.636, -0.161, 'coast'], ['dansoman', 'Dansoman', 5.548, -0.266, 'coast'],
  ['spintex', 'Spintex', 5.636, -0.093, 'coast'], ['prampram', 'Prampram', 5.708, 0.112, 'coast'],
  ['ada-foah', 'Ada Foah', 5.783, 0.63, 'volta'], ['sogakope', 'Sogakope', 6.007, 0.592, 'volta'],
  ['keta', 'Keta', 5.918, 0.988, 'volta'], ['akatsi', 'Akatsi', 6.127, 0.8, 'volta'],
  ['aflao', 'Aflao', 6.115, 1.193, 'volta'], ['ho', 'Ho', 6.601, 0.47, 'volta'],
  ['hohoe', 'Hohoe', 7.151, 0.474, 'volta'], ['kpando', 'Kpando', 6.995, 0.293, 'volta'],
  ['akosombo', 'Akosombo', 6.3, 0.05, 'volta'], ['koforidua', 'Koforidua', 6.094, -0.259, 'volta'],
  ['nkawkaw', 'Nkawkaw', 6.551, -0.766, 'volta'], ['mpraeso', 'Mpraeso', 6.594, -0.734, 'volta'],
  ['obuasi', 'Obuasi', 6.2, -1.666, 'forest'], ['ejisu', 'Ejisu', 6.723, -1.467, 'forest'],
  ['konongo', 'Konongo', 6.617, -1.217, 'forest'], ['mampong', 'Mampong', 7.063, -1.401, 'forest'],
  ['bekwai', 'Bekwai', 6.457, -1.578, 'forest'], ['dunkwa', 'Dunkwa-on-Offin', 5.962, -1.783, 'forest'],
  ['sefwi-wiawso', 'Sefwi Wiawso', 6.206, -2.486, 'forest'], ['goaso', 'Goaso', 6.802, -2.517, 'forest'],
  ['sunyani', 'Sunyani', 7.339, -2.327, 'forest'], ['berekum', 'Berekum', 7.454, -2.586, 'forest'],
  ['techiman', 'Techiman', 7.587, -1.938, 'forest'], ['wenchi', 'Wenchi', 7.739, -2.103, 'forest'],
  ['kintampo', 'Kintampo', 8.056, -1.731, 'savanna'], ['damongo', 'Damongo', 9.083, -1.818, 'savanna'],
  ['bole', 'Bole', 9.03, -2.486, 'savanna'], ['salaga', 'Salaga', 8.551, -0.519, 'savanna'],
  ['yendi', 'Yendi', 9.443, -0.01, 'savanna'], ['bimbilla', 'Bimbilla', 8.856, 0.059, 'savanna'],
  ['dambai', 'Dambai', 8.067, 0.181, 'savanna'], ['wa', 'Wa', 10.06, -2.501, 'savanna'],
  ['tumu', 'Tumu', 10.88, -1.983, 'savanna'], ['bolgatanga', 'Bolgatanga', 10.786, -0.851, 'savanna'],
  ['navrongo', 'Navrongo', 10.895, -1.092, 'savanna'], ['bawku', 'Bawku', 11.061, -0.241, 'savanna'],
];
export const GHANA_TOWN_IDS = new Set(GHANA_TOWNS.map((t) => t[0]));
GEO_CITIES.push(
  ...GHANA_TOWNS.map(([id, name, lat, lon, biome]): GeoCitySeed => ({
    id, name, country: 'Ghana', lat, lon, biome, culture: 'west-africa', tier: 1, color: '#f59e0b', description: '',
  })),
);

export interface PlacedGeoCity extends GeoCitySeed {
  x: number;
  z: number;
}

/** Half-size of the square each world city occupies (buildings, streets, outer ring). */
export const CITY_FOOTPRINT_HALF = 300;
const MIN_CITY_GAP = 720;

function inflate(b: Box, pad: number): Box {
  return { minX: b.minX - pad, maxX: b.maxX + pad, minZ: b.minZ - pad, maxZ: b.maxZ + pad };
}

/**
 * Project every city from its real coordinates, then nudge apart any that would overlap
 * (very close pairs such as Accra's suburbs, or Seattle & Vancouver), keeping each clear of
 * the hand-built city cores. Movement is axis-aligned, so a pair keeps its real direction.
 */
function placeCities(seeds: GeoCitySeed[]): PlacedGeoCity[] {
  const placed: PlacedGeoCity[] = seeds.map((s) => {
    const p = geoToWorld(s.lat, s.lon);
    return { ...s, x: Math.round(p.x), z: Math.round(p.z) };
  });
  const obstacles = [CORE_SOURCE_EXTENT, ...CORE_DISTRICTS.map((d) => d.box)].map((b) => inflate(b, CITY_FOOTPRINT_HALF + 260));

  for (let iter = 0; iter < 120; iter++) {
    let moved = false;
    for (let i = 0; i < placed.length; i++) {
      const a = placed[i];
      for (const home of obstacles) {
        if (a.x > home.minX && a.x < home.maxX && a.z > home.minZ && a.z < home.maxZ) {
          const pushL = a.x - home.minX;
          const pushR = home.maxX - a.x;
          const pushT = a.z - home.minZ;
          const pushB = home.maxZ - a.z;
          const m = Math.min(pushL, pushR, pushT, pushB);
          if (m === pushL) a.x = home.minX;
          else if (m === pushR) a.x = home.maxX;
          else if (m === pushT) a.z = home.minZ;
          else a.z = home.maxZ;
          moved = true;
        }
      }
      for (let j = i + 1; j < placed.length; j++) {
        const b = placed[j];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        if (Math.abs(dx) >= MIN_CITY_GAP || Math.abs(dz) >= MIN_CITY_GAP) continue;
        // Separate along whichever axis already has the larger gap
        if (Math.abs(dx) >= Math.abs(dz)) {
          const need = (MIN_CITY_GAP - Math.abs(dx)) * 0.5 + 1;
          const s = dx >= 0 ? 1 : -1;
          a.x -= s * need;
          b.x += s * need;
        } else {
          const need = (MIN_CITY_GAP - Math.abs(dz)) * 0.5 + 1;
          const s = dz >= 0 ? 1 : -1;
          a.z -= s * need;
          b.z += s * need;
        }
        moved = true;
      }
    }
    if (!moved) break;
  }
  for (const c of placed) {
    c.x = Math.round(c.x);
    c.z = Math.round(c.z);
  }
  return placed;
}

// ---------------------------------------------------------------------------
// Regional towns in every country (worldTowns.ts)
// ---------------------------------------------------------------------------

// Countries that have towns but none of the big cities above
const EXTRA_COUNTRY_CULTURE: Record<string, CityCulture> = {
  Togo: 'west-africa', Gambia: 'west-africa', 'Guinea-Bissau': 'west-africa', 'Equatorial Guinea': 'west-africa', Congo: 'west-africa',
  'Central African Republic': 'east-africa', Chad: 'north-africa', Burundi: 'east-africa', Eritrea: 'east-africa', Djibouti: 'east-africa',
  'South Sudan': 'east-africa', Malawi: 'southern-africa', Botswana: 'southern-africa', Lesotho: 'southern-africa', Eswatini: 'southern-africa',
  Yemen: 'middle-east', Oman: 'middle-east', Kuwait: 'middle-east', Bahrain: 'middle-east', Syria: 'middle-east', Lebanon: 'middle-east',
  Israel: 'middle-east', Afghanistan: 'middle-east', Turkmenistan: 'middle-east', Tajikistan: 'middle-east', Kyrgyzstan: 'middle-east',
  Azerbaijan: 'middle-east', Georgia: 'europe', Armenia: 'europe', Bhutan: 'south-asia', 'North Korea': 'east-asia', Laos: 'southeast-asia',
  'Timor-Leste': 'southeast-asia', Brunei: 'southeast-asia', Luxembourg: 'europe', Estonia: 'europe', Latvia: 'europe', Lithuania: 'europe',
  Slovakia: 'europe', Slovenia: 'europe', Croatia: 'europe', 'Bosnia and Herzegovina': 'europe', Montenegro: 'europe', Albania: 'europe',
  'North Macedonia': 'europe', Bulgaria: 'europe', Moldova: 'europe', Cyprus: 'europe', Malta: 'europe', Belarus: 'europe',
  'El Salvador': 'latin-america', Honduras: 'latin-america', Nicaragua: 'latin-america', Belize: 'latin-america', Haiti: 'latin-america',
  'Puerto Rico': 'latin-america', 'Trinidad and Tobago': 'latin-america', Bahamas: 'latin-america', Guyana: 'latin-america',
  Suriname: 'latin-america', 'French Guiana': 'latin-america', 'Solomon Islands': 'oceania', 'New Caledonia': 'oceania',
  Vanuatu: 'oceania', Samoa: 'oceania',
};
const TOWN_COLORS = ['#38bdf8', '#f59e0b', '#22c55e', '#f97316', '#a3e635', '#e879f9', '#2dd4bf', '#facc15'];

const slug = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Towns take only the free ground: any that would crowd a placed city or hand-built core is left out. */
function placeTowns(placed: PlacedGeoCity[]): PlacedGeoCity[] {
  const cultureOf = new Map<string, CityCulture>();
  for (const c of GEO_CITIES) if (!cultureOf.has(c.country)) cultureOf.set(c.country, c.culture);
  const ids = new Set(placed.map((c) => c.id));
  const all = placed.slice();
  const out: PlacedGeoCity[] = [];
  WORLD_TOWNS.forEach(([name, country, lat, lon], i) => {
    const p = geoToWorld(lat, lon);
    const x = Math.round(p.x);
    const z = Math.round(p.z);
    if (all.some((c) => Math.abs(c.x - x) < MIN_CITY_GAP + 40 && Math.abs(c.z - z) < MIN_CITY_GAP + 40)) return;
    if (CORE_WORLD_BOXES.some((b) => inBox(b, x, z, CITY_FOOTPRINT_HALF + 260))) return;
    let id = slug(name);
    if (ids.has(id)) id = `${id}-${slug(country)}`;
    ids.add(id);
    const biome = biomeAt(lat, lon);
    const town: PlacedGeoCity = {
      id, name, country, lat, lon, x, z,
      biome: biome === 'rainforest' || biome === 'mediterranean' ? 'coast' : biome === 'temperate' || biome === 'boreal' || biome === 'tundra' || biome === 'ice' ? 'volta' : 'savanna',
      culture: cultureOf.get(country) ?? EXTRA_COUNTRY_CULTURE[country] ?? 'europe',
      tier: 1,
      color: TOWN_COLORS[i % TOWN_COLORS.length],
      description: `Regional town in ${country}.`,
      isTown: true,
    };
    all.push(town);
    out.push(town);
  });
  return out;
}

const PLACED_MAIN: PlacedGeoCity[] = placeCities(GEO_CITIES);
export const PLACED_GEO_CITIES: PlacedGeoCity[] = [...PLACED_MAIN, ...placeTowns(PLACED_MAIN)];

// ---------------------------------------------------------------------------
// Continents (coarse real coastlines, [lon, lat]) for the atlas and minimap
// ---------------------------------------------------------------------------

// prettier-ignore
export const LANDMASSES_LONLAT: Array<{ name: string; pts: Array<[number, number]> }> = [
  { name: 'Africa', pts: [
    [-5.8,35.8],[-7.6,33.6],[-9.6,30.4],[-12.9,27.9],[-15.9,23.7],[-17.0,20.9],[-16.0,18.1],[-17.4,14.7],[-16.7,12.5],[-13.7,9.5],[-13.2,8.5],[-10.8,6.3],[-7.5,4.4],[-4.0,5.2],
    [-3.3,4.6],[1.3,4.6],
    [3.4,6.4],[6.0,4.3],[8.3,4.6],[9.7,4.0],[9.4,0.4],[8.7,-0.7],[11.8,-4.8],[13.2,-8.8],[13.4,-12.6],[12.1,-15.2],[14.5,-22.9],[15.1,-26.6],[16.4,-28.6],[18.4,-34.1],
    [20.0,-34.8],[25.6,-34.0],[31.0,-29.9],[32.6,-25.9],[35.4,-23.9],[34.8,-19.8],[36.9,-17.9],[40.7,-15.0],[39.3,-6.8],[39.7,-4.0],[45.3,2.0],[51.3,10.4],[45.0,10.4],
    [43.1,11.6],[39.5,15.6],[37.2,19.6],[35.5,23.9],[32.5,30.0],[32.3,31.3],[29.9,31.2],[23.9,32.1],[20.1,32.1],[16.6,31.2],[13.2,32.9],[10.1,33.9],[10.2,36.8],[9.9,37.3],
    [3.0,36.8],[-0.6,35.7],
  ] },
  { name: 'Madagascar', pts: [[49.3,-12.0],[50.4,-15.9],[48.0,-21.0],[47.1,-24.9],[45.2,-25.5],[43.6,-23.4],[43.9,-20.0],[44.4,-16.2],[46.3,-15.7],[48.0,-13.5]] },
  { name: 'Eurasia', pts: [
    [-5.6,36.0],[-6.3,36.5],[-9.0,37.0],[-9.5,38.7],[-8.7,41.2],[-8.4,43.4],[-3.0,43.4],[-1.2,45.6],[-2.2,47.2],[-4.5,48.4],[-1.6,49.6],[1.9,51.0],[4.0,52.0],[4.8,53.0],[8.7,53.9],
    [8.4,55.5],[10.6,57.7],[10.6,56.2],[10.9,54.0],[18.6,54.4],[21.1,55.7],[24.1,57.0],[24.7,59.4],[30.3,59.9],[25.0,60.2],[22.3,60.4],[25.5,65.0],[22.1,65.6],[20.3,63.8],
    [17.3,62.4],[18.9,59.3],[16.4,56.7],[13.0,55.6],[11.9,57.7],[10.6,59.0],[8.0,58.1],[5.6,58.9],[5.0,60.4],[6.1,62.5],[8.5,63.5],[14.4,67.3],[18.9,69.7],[25.8,71.1],
    [33.0,69.0],[43.5,68.5],[54.0,68.5],[70.0,73.0],[80.0,72.5],[104.0,77.7],[113.0,73.5],[127.0,72.5],[140.0,72.5],[160.0,69.7],[179.9,68.0],[179.9,65.0],[177.5,64.7],
    [163.0,58.0],[158.6,53.0],[156.7,51.0],[156.0,57.8],[150.8,59.6],[143.2,59.4],[140.7,53.1],[131.9,43.1],[129.4,40.0],[129.4,36.0],[129.0,35.1],[126.4,34.8],[126.6,37.5],
    [124.4,40.1],[121.6,38.9],[117.7,39.0],[122.6,37.4],[120.3,36.1],[121.9,31.0],[121.9,29.9],[119.6,26.0],[118.1,24.5],[114.2,22.3],[110.4,21.2],[106.7,20.8],[108.2,16.1],
    [109.2,12.2],[106.7,10.4],[104.8,8.6],[100.5,13.5],[100.3,7.5],[103.4,5.3],[103.8,1.3],[102.2,2.2],[100.3,5.4],[98.3,7.9],[96.2,16.8],[92.9,20.1],[91.8,22.3],[88.3,21.6],
    [83.3,17.7],[80.3,13.1],[77.5,8.1],[76.3,9.9],[74.8,12.9],[73.8,15.5],[72.8,19.0],[72.8,21.2],[69.0,22.4],[67.0,24.8],[62.3,25.1],[60.6,25.3],[56.3,27.2],[50.8,28.9],
    [48.0,29.4],[50.1,26.4],[51.5,25.3],[54.4,24.5],[55.3,25.3],[56.3,26.3],[58.6,23.6],[59.8,22.5],[54.1,17.0],[49.1,14.5],[45.0,12.8],[43.4,12.7],[42.9,14.8],[39.2,21.5],
    [38.0,24.1],[35.0,29.5],[34.2,31.3],[35.0,32.8],[35.5,33.9],[36.2,36.6],[34.6,36.8],[30.7,36.9],[27.4,37.0],[26.8,38.4],[26.4,40.1],[22.9,40.6],[23.7,37.9],[22.4,36.4],
    [21.3,38.0],[19.4,40.4],[18.1,42.6],[16.4,43.5],[14.4,45.3],[13.8,45.6],[12.3,45.4],[13.5,43.6],[16.9,41.1],[18.4,39.8],[17.2,40.4],[15.6,38.1],[14.3,40.8],[12.3,41.7],
    [10.3,43.5],[8.9,44.4],[7.3,43.7],[5.4,43.3],[3.0,42.5],[2.2,41.4],[-0.3,39.5],[-1.0,37.6],[-2.4,36.8],[-4.4,36.7],
  ] },
  { name: 'Great Britain', pts: [[-5.7,50.0],[1.4,51.2],[1.7,52.6],[0.1,53.6],[-1.6,55.6],[-1.8,57.5],[-3.0,58.6],[-5.0,58.6],[-6.2,57.3],[-5.6,55.3],[-3.0,53.5],[-4.6,52.8],[-5.3,51.8],[-3.2,51.4],[-4.5,51.0]] },
  { name: 'Ireland', pts: [[-6.0,52.2],[-6.1,53.4],[-5.5,54.6],[-6.2,55.2],[-8.2,55.2],[-10.0,54.2],[-9.9,53.4],[-10.3,51.8],[-8.5,51.6]] },
  { name: 'Iceland', pts: [[-22.5,63.9],[-24.0,65.5],[-22.0,66.4],[-16.0,66.5],[-13.6,65.1],[-14.9,64.3],[-18.5,63.4]] },
  { name: 'Japan', pts: [[130.2,31.3],[129.7,33.4],[131.0,34.4],[133.0,35.5],[136.0,36.0],[137.0,37.0],[139.5,38.4],[140.0,40.5],[141.4,41.4],[142.0,39.6],[141.0,38.3],[140.9,36.9],[140.0,35.0],[138.8,34.6],[137.0,34.6],[135.8,33.5],[134.6,34.2],[132.5,32.9],[131.7,31.4],[130.6,31.0]] },
  { name: 'Hokkaido', pts: [[140.0,41.5],[141.4,42.5],[143.2,41.9],[145.6,43.3],[145.2,44.3],[141.9,45.5],[141.4,43.3],[140.0,42.5]] },
  { name: 'Taiwan', pts: [[120.1,23.0],[120.7,22.0],[121.9,24.9],[121.5,25.3],[120.2,23.9]] },
  { name: 'Sri Lanka', pts: [[79.7,9.6],[79.8,6.4],[81.2,6.2],[81.9,7.5],[80.3,9.8]] },
  { name: 'Sumatra', pts: [[95.3,5.6],[97.5,5.2],[100.4,2.3],[104.0,-1.0],[106.0,-3.0],[105.8,-5.9],[104.5,-5.9],[102.3,-4.0],[100.4,-1.0],[98.7,1.7]] },
  { name: 'Java', pts: [[105.2,-6.8],[106.8,-6.1],[110.4,-6.9],[112.7,-6.9],[114.6,-7.7],[114.4,-8.7],[110.4,-8.1],[106.4,-7.4]] },
  { name: 'Bali', pts: [[114.5,-8.1],[115.7,-8.4],[115.2,-8.8],[114.5,-8.4]] },
  { name: 'Borneo', pts: [[109.0,1.5],[113.0,3.2],[115.5,5.4],[116.9,7.0],[119.2,5.3],[118.0,4.3],[117.7,1.0],[116.5,-1.5],[116.4,-3.9],[114.6,-4.0],[111.8,-3.5],[110.2,-2.9],[109.0,-0.5]] },
  { name: 'New Guinea', pts: [[131.0,-1.4],[134.0,-0.9],[138.0,-1.6],[141.0,-2.6],[145.8,-5.0],[147.4,-6.0],[150.0,-10.3],[147.0,-10.1],[144.0,-7.6],[141.0,-9.1],[138.0,-8.4],[137.8,-5.2],[134.0,-4.0],[132.0,-2.8]] },
  { name: 'Luzon', pts: [[120.0,18.5],[122.2,18.5],[122.0,16.0],[124.0,13.0],[121.0,13.8],[120.5,14.5],[119.8,16.3]] },
  { name: 'Mindanao', pts: [[122.0,7.0],[125.0,9.6],[126.6,7.3],[125.4,5.6],[124.0,6.6]] },
  { name: 'Australia', pts: [
    [115.7,-32.0],[115.0,-34.3],[117.9,-35.0],[121.9,-33.9],[126.0,-32.3],[131.0,-31.5],[133.7,-32.1],[136.0,-34.9],[138.5,-34.9],[140.0,-37.9],[141.6,-38.4],[144.9,-37.9],
    [146.4,-39.1],[150.0,-37.5],[151.2,-33.9],[151.8,-32.9],[153.6,-28.2],[153.1,-27.4],[153.2,-25.0],[150.8,-22.6],[149.2,-21.1],[146.8,-19.3],[145.8,-16.9],[142.5,-10.7],
    [141.5,-13.0],[140.8,-17.5],[139.0,-17.0],[136.0,-15.5],[135.9,-12.2],[136.8,-12.2],[130.8,-12.4],[129.0,-14.9],[128.1,-15.5],[126.0,-14.0],[124.0,-16.3],[122.2,-18.0],
    [118.6,-20.3],[114.1,-21.9],[113.6,-24.9],[114.6,-28.8],
  ] },
  { name: 'Tasmania', pts: [[144.6,-40.7],[148.3,-40.9],[148.3,-42.2],[147.0,-43.6],[145.3,-42.2]] },
  { name: 'New Zealand North', pts: [[172.7,-34.4],[174.8,-36.8],[178.5,-37.7],[177.9,-39.3],[176.9,-40.2],[174.8,-41.3],[173.8,-39.2],[174.6,-36.5]] },
  { name: 'New Zealand South', pts: [[172.7,-40.5],[174.3,-41.7],[173.0,-43.8],[171.2,-44.4],[170.5,-45.9],[168.4,-46.6],[166.5,-45.5],[168.0,-44.0],[170.8,-42.0]] },
  { name: 'Fiji', pts: [[177.3,-17.5],[178.6,-17.3],[178.6,-18.2],[177.4,-18.2]] },
  { name: 'Hawaii', pts: [[-158.3,21.6],[-157.7,21.7],[-157.6,21.3],[-158.1,21.2]] },
  { name: 'North America', pts: [
    [-77.4,8.7],[-79.9,9.4],[-82.2,9.3],[-83.0,10.0],[-83.7,12.0],[-83.2,15.0],[-86.0,15.9],[-88.2,17.5],[-88.3,18.5],[-86.8,21.2],[-89.7,21.3],[-90.5,19.8],[-96.1,19.2],
    [-97.8,22.2],[-97.2,25.9],[-97.4,27.8],[-94.8,29.3],[-89.4,29.0],[-87.2,30.4],[-85.0,29.7],[-82.7,27.8],[-81.1,25.1],[-80.1,25.8],[-80.6,28.4],[-81.4,30.4],[-81.1,32.0],
    [-75.5,35.2],[-76.0,36.9],[-74.9,38.9],[-74.0,40.6],[-70.0,41.7],[-70.9,42.4],[-70.2,43.7],[-66.0,45.0],[-63.6,44.6],[-60.0,46.2],[-64.5,48.8],[-71.2,46.8],[-66.4,50.2],
    [-60.0,50.2],[-55.7,51.6],[-61.7,56.5],[-64.4,60.4],[-69.0,59.0],[-77.0,62.5],[-78.0,58.5],[-76.8,55.0],[-79.5,51.5],[-82.3,52.9],[-85.0,55.2],[-92.0,57.0],[-94.2,58.8],
    [-94.0,61.0],[-90.0,64.0],[-86.0,66.5],[-95.0,68.0],[-108.0,68.0],[-115.0,68.5],[-128.0,70.0],[-135.0,69.0],[-156.8,71.3],[-166.0,68.9],[-162.6,66.9],[-168.0,65.6],
    [-165.4,64.5],[-164.0,63.0],[-162.0,60.0],[-158.0,58.7],[-162.0,55.0],[-160.0,55.5],[-154.0,57.5],[-150.0,59.5],[-146.0,60.8],[-139.7,59.5],[-134.4,58.3],[-131.0,55.0],
    [-130.3,54.3],[-124.7,48.4],[-124.0,46.2],[-124.4,40.4],[-122.5,37.8],[-121.9,36.6],[-120.5,34.5],[-118.4,33.9],[-117.2,32.7],[-116.6,31.9],[-114.0,28.0],[-112.1,24.8],
    [-109.9,22.9],[-110.3,24.1],[-112.8,29.0],[-114.7,31.7],[-110.9,27.9],[-106.4,23.2],[-105.2,20.6],[-104.3,19.1],[-99.9,16.8],[-95.2,16.2],[-92.3,14.7],[-91.0,13.9],
    [-88.0,13.2],[-86.8,12.0],[-85.9,11.0],[-85.7,10.0],[-83.6,8.5],[-80.0,7.3],[-79.5,8.9],
  ] },
  { name: 'Greenland', pts: [[-73.0,78.0],[-60.0,82.0],[-30.0,83.5],[-20.0,81.5],[-18.0,77.0],[-22.0,72.0],[-25.0,70.0],[-32.0,68.0],[-38.0,65.6],[-43.0,60.0],[-48.0,61.0],[-52.0,64.0],[-53.5,67.0],[-54.5,70.5],[-58.0,75.5],[-68.0,76.5]] },
  { name: 'Baffin Island', pts: [[-61.5,66.5],[-66.0,61.9],[-77.0,64.2],[-81.0,69.0],[-89.0,71.5],[-80.0,73.8],[-70.0,70.5]] },
  { name: 'Victoria Island', pts: [[-118.0,72.5],[-100.0,73.5],[-101.0,69.0],[-115.0,68.7]] },
  { name: 'Ellesmere Island', pts: [[-90.0,76.5],[-75.0,78.0],[-62.0,82.5],[-80.0,83.0],[-95.0,80.0]] },
  { name: 'Cuba', pts: [[-84.9,21.9],[-82.0,23.1],[-77.0,21.6],[-74.1,20.2],[-77.7,19.9],[-80.5,21.7]] },
  { name: 'Hispaniola', pts: [[-74.4,18.4],[-72.8,19.9],[-68.4,18.6],[-71.0,17.6]] },
  { name: 'Jamaica', pts: [[-78.3,18.4],[-76.3,18.2],[-76.8,17.8],[-78.2,18.1]] },
  { name: 'South America', pts: [
    [-77.4,8.7],[-75.5,10.4],[-74.2,11.2],[-71.7,12.4],[-71.6,10.7],[-67.0,10.6],[-62.0,10.7],[-60.5,8.5],[-58.2,6.8],[-55.2,5.9],[-52.3,4.9],[-50.0,1.8],[-49.0,0.0],
    [-48.5,-1.3],[-44.3,-2.5],[-38.5,-3.7],[-35.2,-5.8],[-34.9,-8.1],[-38.5,-13.0],[-40.3,-20.3],[-42.0,-22.9],[-43.2,-23.0],[-46.3,-24.0],[-48.5,-27.6],[-50.2,-30.5],
    [-52.1,-32.1],[-56.2,-34.9],[-58.4,-34.6],[-57.5,-38.0],[-62.3,-38.8],[-65.0,-41.0],[-63.6,-42.6],[-67.5,-45.9],[-65.9,-47.8],[-69.2,-51.6],[-67.3,-55.9],[-74.0,-52.0],
    [-75.5,-48.0],[-74.0,-42.0],[-73.4,-39.8],[-73.1,-36.8],[-71.6,-33.0],[-70.4,-23.6],[-70.3,-18.5],[-76.2,-14.0],[-77.1,-12.0],[-78.6,-9.1],[-81.3,-4.6],[-80.0,-2.5],
    [-80.9,-1.0],[-79.7,0.9],[-77.1,3.9],[-77.9,7.2],
  ] },
];

function projectRing(pts: Array<[number, number]>): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let i = 0; i < pts.length; i++) {
    const [lon1, lat1] = pts[i];
    const [lon2, lat2] = pts[(i + 1) % pts.length];
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(lon2 - lon1), Math.abs(lat2 - lat1)) / 1.5));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const p = geoToWorld(lat1 + (lat2 - lat1) * t, lon1 + (lon2 - lon1) * t);
      out.push([Math.round(p.x), Math.round(p.z)]);
    }
  }
  return out;
}

/** Continents & major islands as world-space polygons ([x, z] rings). */
export const EARTH_LANDMASSES: Array<{ name: string; ring: Array<[number, number]> }> = LANDMASSES_LONLAT.map((l) => ({
  name: l.name,
  ring: projectRing(l.pts),
}));

/** True where the world is land (continents, islands, the Ghana home region, every city block). */
export function isOverLand(x: number, z: number): boolean {
  return landFactorAt(x, z) >= 0.5;
}

// ---------------------------------------------------------------------------
// Land / sea raster: a coarse grid filled by scanline from the continent outlines,
// sampled bilinearly so coastlines come out smooth rather than blocky.
// ---------------------------------------------------------------------------

const LAND_CELL = 160;
/** How far a river's banks slope before they reach the level of the land. */
const RIVER_BANK = 30;
// Raster covers every landmass (plus a sea margin)
const LAND_EXTENT = EARTH_LANDMASSES.reduce(
  (b, l) => {
    for (const [x, z] of l.ring) {
      b.minX = Math.min(b.minX, x);
      b.maxX = Math.max(b.maxX, x);
      b.minZ = Math.min(b.minZ, z);
      b.maxZ = Math.max(b.maxZ, z);
    }
    return b;
  },
  { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity },
);
const LAND_MIN_X = Math.floor(LAND_EXTENT.minX) - 4000;
const LAND_MAX_X = Math.ceil(LAND_EXTENT.maxX) + 4000;
const LAND_MIN_Z = Math.floor(LAND_EXTENT.minZ) - 4000;
const LAND_MAX_Z = Math.ceil(LAND_EXTENT.maxZ) + 4000;
const LAND_COLS = Math.ceil((LAND_MAX_X - LAND_MIN_X) / LAND_CELL) + 1;
const LAND_ROWS = Math.ceil((LAND_MAX_Z - LAND_MIN_Z) / LAND_CELL) + 1;

const LAND_GRID: Uint8Array = (() => {
  const grid = new Uint8Array(LAND_COLS * LAND_ROWS);
  // Each stretch of coast only touches the rows it crosses
  for (const l of EARTH_LANDMASSES) {
    const ring = l.ring;
    const rows = new Map<number, number[]>();
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, zi] = ring[i];
      const [xj, zj] = ring[j];
      const lo = Math.max(0, Math.floor((Math.min(zi, zj) - LAND_MIN_Z) / LAND_CELL));
      const hi = Math.min(LAND_ROWS - 1, Math.ceil((Math.max(zi, zj) - LAND_MIN_Z) / LAND_CELL));
      for (let row = lo; row <= hi; row++) {
        const z = LAND_MIN_Z + row * LAND_CELL;
        if (zi > z === zj > z) continue;
        const x = ((xj - xi) * (z - zi)) / (zj - zi) + xi;
        const xs = rows.get(row);
        if (xs) xs.push(x);
        else rows.set(row, [x]);
      }
    }
    for (const [row, xs] of rows) {
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const c0 = Math.max(0, Math.ceil((xs[k] - LAND_MIN_X) / LAND_CELL));
        const c1 = Math.min(LAND_COLS - 1, Math.floor((xs[k + 1] - LAND_MIN_X) / LAND_CELL));
        if (c1 >= c0) grid.fill(1, row * LAND_COLS + c0, row * LAND_COLS + c1 + 1);
      }
    }
  }
  // Great lakes and inland seas
  for (const k of LAKES) {
    const c = geoToWorld(k.lat, k.lon);
    const reach = Math.max(k.rLat, k.rLon) * 2000;
    const cs = Math.cos(k.rot);
    const sn = Math.sin(k.rot);
    for (let row = Math.max(0, Math.floor((c.z - reach - LAND_MIN_Z) / LAND_CELL)); row <= Math.min(LAND_ROWS - 1, Math.ceil((c.z + reach - LAND_MIN_Z) / LAND_CELL)); row++) {
      for (let col = Math.max(0, Math.floor((c.x - reach - LAND_MIN_X) / LAND_CELL)); col <= Math.min(LAND_COLS - 1, Math.ceil((c.x + reach - LAND_MIN_X) / LAND_CELL)); col++) {
        const dx = (LAND_MIN_X + col * LAND_CELL - c.x) / 2000;
        const dz = (LAND_MIN_Z + row * LAND_CELL - c.z) / 2000;
        const u = (dx * cs + dz * sn) / k.rLon;
        const v = (-dx * sn + dz * cs) / k.rLat;
        const ang = Math.atan2(v, u);
        // bays and headlands instead of a perfect oval
        const shore = 1 + Math.sin(ang * 3 + k.lon) * 0.09 + Math.sin(ang * 7 + k.lat) * 0.06 + Math.sin(ang * 13) * 0.03;
        if (u * u + v * v < shore * shore * 0.92) grid[row * LAND_COLS + col] = 0;
      }
    }
  }
  // The hand-built city cores (and a margin) are always land
  for (const box of CORE_WORLD_BOXES) {
    const b = inflate(box, 300);
    for (let row = Math.max(0, Math.floor((b.minZ - LAND_MIN_Z) / LAND_CELL)); row <= Math.min(LAND_ROWS - 1, Math.ceil((b.maxZ - LAND_MIN_Z) / LAND_CELL)); row++) {
      for (let c = Math.max(0, Math.floor((b.minX - LAND_MIN_X) / LAND_CELL)); c <= Math.min(LAND_COLS - 1, Math.ceil((b.maxX - LAND_MIN_X) / LAND_CELL)); c++) {
        grid[row * LAND_COLS + c] = 1;
      }
    }
  }
  // Island volcanoes and coastal summits stand on land too
  for (const k of PEAKS) {
    const w = geoToWorld(k.lat, k.lon);
    const r = k.r * 1.15;
    for (let row = Math.max(0, Math.floor((w.z - r - LAND_MIN_Z) / LAND_CELL)); row <= Math.min(LAND_ROWS - 1, Math.ceil((w.z + r - LAND_MIN_Z) / LAND_CELL)); row++) {
      for (let c = Math.max(0, Math.floor((w.x - r - LAND_MIN_X) / LAND_CELL)); c <= Math.min(LAND_COLS - 1, Math.ceil((w.x + r - LAND_MIN_X) / LAND_CELL)); c++) {
        if (Math.hypot(LAND_MIN_X + c * LAND_CELL - w.x, LAND_MIN_Z + row * LAND_CELL - w.z) < r) grid[row * LAND_COLS + c] = 1;
      }
    }
  }
  // Every world city stands on land, even where the coarse coastline would put it offshore
  for (const city of PLACED_GEO_CITIES) {
    const r = CITY_FOOTPRINT_HALF + 260;
    const c0 = Math.floor((city.x - r - LAND_MIN_X) / LAND_CELL);
    const c1 = Math.ceil((city.x + r - LAND_MIN_X) / LAND_CELL);
    const r0 = Math.floor((city.z - r - LAND_MIN_Z) / LAND_CELL);
    const r1 = Math.ceil((city.z + r - LAND_MIN_Z) / LAND_CELL);
    for (let row = Math.max(0, r0); row <= Math.min(LAND_ROWS - 1, r1); row++) {
      for (let c = Math.max(0, c0); c <= Math.min(LAND_COLS - 1, c1); c++) grid[row * LAND_COLS + c] = 1;
    }
  }
  return grid;
})();

// ---------------------------------------------------------------------------
// Rivers: winding courses from the real source to the real mouth, bent around towns
// ---------------------------------------------------------------------------

interface RiverLink { x1: number; z1: number; x2: number; z2: number; half: number }
const RIVER_CELL = 600;
/** River courses in world metres (also drawn on the map). */
export const RIVER_COURSES: Array<{ name: string; half: number; pts: Array<[number, number]> }> = [];
const RIVER_GRID: Map<string, RiverLink[]> = (() => {
  /** Only the towns a course comes anywhere near. */
  const townsAlong = (pts: Array<[number, number]>, pad: number) => {
    let x0 = Infinity;
    let x1 = -Infinity;
    let z0 = Infinity;
    let z1 = -Infinity;
    for (const [x, z] of pts) {
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      z0 = Math.min(z0, z);
      z1 = Math.max(z1, z);
    }
    return PLACED_GEO_CITIES.filter((c) => c.x > x0 - pad && c.x < x1 + pad && c.z > z0 - pad && c.z < z1 + pad);
  };
  /** Lead a course around each town it would run through, along the nearer side. */
  const around = (pts: Array<[number, number]>, half: number): Array<[number, number]> => {
    const R = Math.SQRT2 * CITY_FOOTPRINT_HALF + half + RIVER_BANK + 6;
    let out = pts;
    for (const c of townsAlong(pts, R * 6)) {
      const inside = (p: [number, number]) => Math.abs(p[0] - c.x) < R && Math.abs(p[1] - c.z) < R && Math.hypot(p[0] - c.x, p[1] - c.z) < R;
      let i = out.findIndex(inside);
      let guard = 0;
      while (i >= 0 && guard++ < 6) {
        let j = i;
        while (j < out.length && inside(out[j])) j++;
        const a = out[Math.max(0, i - 1)];
        const b = out[Math.min(out.length - 1, j)];
        const a0 = Math.atan2(a[1] - c.z, a[0] - c.x);
        let sweep = Math.atan2(b[1] - c.z, b[0] - c.x) - a0;
        while (sweep > Math.PI) sweep -= Math.PI * 2;
        while (sweep < -Math.PI) sweep += Math.PI * 2;
        const n = Math.max(1, Math.ceil(Math.abs(sweep) / 0.16));
        const arc: Array<[number, number]> = [];
        for (let k = 0; k <= n; k++) {
          const t = a0 + (sweep * k) / n;
          arc.push([c.x + Math.cos(t) * (R + 1), c.z + Math.sin(t) * (R + 1)]);
        }
        out = [...out.slice(0, i), ...(i === 0 || j >= out.length ? [] : arc), ...out.slice(j)];
        i = out.findIndex(inside);
      }
    }
    return out;
  };
  const courses: Array<{ name: string; half: number; pts: Array<[number, number]> }> = RIVERS.map((r, ri) => {
    const nodes = r.pts.map(([lat, lon]) => geoToWorld(lat, lon));
    const pts: Array<[number, number]> = [];
    let run = 0;
    for (let i = 0; i < nodes.length - 1; i++) {
      const p0 = nodes[Math.max(0, i - 1)];
      const p1 = nodes[i];
      const p2 = nodes[i + 1];
      const p3 = nodes[Math.min(nodes.length - 1, i + 2)];
      const len = Math.hypot(p2.x - p1.x, p2.z - p1.z);
      const n = Math.max(2, Math.round(len / 70));
      const nx = -(p2.z - p1.z) / len;
      const nz = (p2.x - p1.x) / len;
      for (let k = 0; k < n; k++) {
        const t = k / n;
        const cr = (a: number, b: number, c: number, d: number) =>
          0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
        const s = run + len * t;
        const w = (Math.sin(s * 0.0031 + ri) * 95 + Math.sin(s * 0.0083 + ri * 2) * 45) * Math.min(1, (i + t) * 3, (nodes.length - 1 - i - t) * 3);
        const p: [number, number] = [cr(p0.x, p1.x, p2.x, p3.x) + nx * w, cr(p0.z, p1.z, p2.z, p3.z) + nz * w];
        pts.push(p);
      }
      run += len;
    }
    pts.push([nodes[nodes.length - 1].x, nodes[nodes.length - 1].z]);
    return { name: r.name, half: r.half, pts: around(around(pts, r.half), r.half) };
  });
  // The rivers that cut the canyons
  for (const c of CANYONS) {
    const f = toCarved(c);
    const pts: Array<[number, number]> = [];
    const n = Math.max(6, Math.round((c.len * 2000) / 40));
    for (let k = 1; k < n; k++) pts.push(carvedCentre(f, k / n));
    courses.push({ name: c.name, half: Math.min(9, c.width * 0.08), pts: around(pts, 9) });
  }
  const grid = new Map<string, RiverLink[]>();
  for (const c of courses) {
    RIVER_COURSES.push(c);
    const towns = townsAlong(c.pts, 2000);
    for (let i = 0; i < c.pts.length - 1; i++) {
      const link: RiverLink = { x1: c.pts[i][0], z1: c.pts[i][1], x2: c.pts[i + 1][0], z2: c.pts[i + 1][1], half: c.half };
      const mx = (link.x1 + link.x2) / 2;
      const mz = (link.z1 + link.z2) / 2;
      const edge = CITY_FOOTPRINT_HALF + c.half + RIVER_BANK;
      if (towns.some((t) => Math.abs(t.x - mx) < edge && Math.abs(t.z - mz) < edge)) continue; // underground through twin cities
      const pad = c.half + RIVER_BANK;
      for (let cx = Math.floor((Math.min(link.x1, link.x2) - pad) / RIVER_CELL); cx <= Math.floor((Math.max(link.x1, link.x2) + pad) / RIVER_CELL); cx++) {
        for (let cz = Math.floor((Math.min(link.z1, link.z2) - pad) / RIVER_CELL); cz <= Math.floor((Math.max(link.z1, link.z2) + pad) / RIVER_CELL); cz++) {
          const k = `${cx},${cz}`;
          const list = grid.get(k);
          if (list) list.push(link);
          else grid.set(k, [link]);
        }
      }
    }
  }
  return grid;
})();

/** 0 on the river itself, rising to 1 where the bank meets dry land. */
export function riverFactorAt(x: number, z: number): number {
  const links = RIVER_GRID.get(`${Math.floor(x / RIVER_CELL)},${Math.floor(z / RIVER_CELL)}`);
  if (!links) return 1;
  if (x > HOME_REGION_BOX.minX && x < HOME_REGION_BOX.maxX && z > HOME_REGION_BOX.minZ && z < HOME_REGION_BOX.maxZ) return 1;
  let best = 1;
  for (const l of links) {
    const dx = l.x2 - l.x1;
    const dz = l.z2 - l.z1;
    const t = Math.max(0, Math.min(1, ((x - l.x1) * dx + (z - l.z1) * dz) / (dx * dx + dz * dz || 1)));
    const d = Math.hypot(x - l.x1 - dx * t, z - l.z1 - dz * t);
    const f = (d - l.half * 0.45) / (l.half * 0.55 + RIVER_BANK);
    if (f < best) best = f;
  }
  return Math.max(0, best);
}

/** 0 = open water (sea, lake or river), 1 = solid land, smoothly in between along the shore. */
export function landFactorAt(x: number, z: number): number {
  const land = continentFactorAt(x, z);
  return land > 0 ? Math.min(land, riverFactorAt(x, z)) : 0;
}

/** Seas and lakes only, without the rivers: 0 = open sea, 1 = solid land, smoothly interpolated in between along coastlines. */
export function continentFactorAt(x: number, z: number): number {
  const fx = (x - LAND_MIN_X) / LAND_CELL;
  const fz = (z - LAND_MIN_Z) / LAND_CELL;
  if (fx < 0 || fz < 0 || fx >= LAND_COLS - 1 || fz >= LAND_ROWS - 1) return 0;
  const c = Math.floor(fx);
  const r = Math.floor(fz);
  const tx = fx - c;
  const tz = fz - r;
  const i = r * LAND_COLS + c;
  const a = LAND_GRID[i];
  const b = LAND_GRID[i + 1];
  const d = LAND_GRID[i + LAND_COLS];
  const e = LAND_GRID[i + LAND_COLS + 1];
  return (a * (1 - tx) + b * tx) * (1 - tz) + (d * (1 - tx) + e * tx) * tz;
}
