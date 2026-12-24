/**
 * Real-world climate zones by latitude / longitude. Shared by the ground colour, the
 * countryside vegetation, the wildlife and the terrain relief so they all agree.
 */
export type Biome =
  | 'ice'
  | 'tundra'
  | 'boreal'
  | 'temperate'
  | 'mediterranean'
  | 'steppe'
  | 'savanna'
  | 'desert'
  | 'redDesert'
  | 'rainforest';

const inGeo = (lat: number, lon: number, la0: number, la1: number, lo0: number, lo1: number) =>
  lat >= la0 && lat <= la1 && lon >= lo0 && lon <= lo1;

export function biomeAt(lat: number, lon: number): Biome {
  const a = Math.abs(lat);
  if (inGeo(lat, lon, 60, 84, -73, -12) || a > 72) return 'ice';
  if (a > 64) return 'tundra';
  // Hot deserts
  if (
    inGeo(lat, lon, 16, 31, -17, 34) || // Sahara
    inGeo(lat, lon, 13, 32, 34, 60) || // Arabia
    inGeo(lat, lon, 25, 38, 50, 70) || // Iran & Afghanistan
    inGeo(lat, lon, 24, 30, 68, 76) || // Thar
    inGeo(lat, lon, 36, 46, 75, 112) || // Taklamakan & Gobi
    inGeo(lat, lon, -28, -17, 12, 25) || // Namib & Kalahari
    inGeo(lat, lon, -28, -14, -73, -68) || // Atacama
    inGeo(lat, lon, 27, 37, -118, -103) // Mojave, Sonora & the Colorado Plateau
  ) {
    return 'desert';
  }
  if (inGeo(lat, lon, -32, -18, 117, 143)) return 'redDesert'; // Australian outback
  // Wet tropics
  if (
    inGeo(lat, lon, -6, 6, 9, 31) || // Congo basin
    inGeo(lat, lon, -12, 5, -76, -46) || // Amazon
    inGeo(lat, lon, -10, 10, 95, 152) || // Indonesia, Malaysia, New Guinea
    inGeo(lat, lon, 8, 22, -92, -77) || // Central America
    inGeo(lat, lon, 4, 8, -12, 1) // Upper Guinea forest (incl. southern Ghana)
  ) {
    return 'rainforest';
  }
  if (a < 16) return 'savanna';
  if (a < 23) return lon > -20 && lon < 60 && lat > 0 ? 'steppe' : 'savanna';
  if (inGeo(lat, lon, 30, 45, -10, 40) || inGeo(lat, lon, -38, -30, 15, 30) || inGeo(lat, lon, 32, 42, -124, -116)) {
    return 'mediterranean';
  }
  if (inGeo(lat, lon, 40, 55, 45, 90) || inGeo(lat, lon, 35, 50, -110, -97) || inGeo(lat, lon, -40, -30, -70, -62)) {
    return 'steppe';
  }
  if (a > 52) return 'boreal';
  return 'temperate';
}

/**
 * Famous canyons and gorges, carved into the terrain: [lat, lon, length° , heading rad, depth m, name].
 * At 2 km per degree a 2.5° canyon is about 5 km long.
 */
export const CANYONS: Array<{ lat: number; lon: number; len: number; dir: number; depth: number; width: number; name: string }> = [
  { lat: 36.1, lon: -112.6, len: 2.6, dir: 0.25, depth: 34, width: 150, name: 'Grand Canyon' },
  { lat: 37.3, lon: -110.2, len: 1.4, dir: -0.6, depth: 22, width: 90, name: 'Glen Canyon' },
  { lat: -27.6, lon: 17.6, len: 1.6, dir: 1.2, depth: 24, width: 110, name: 'Fish River Canyon' },
  { lat: -15.6, lon: -71.9, len: 1.2, dir: 0.4, depth: 30, width: 100, name: 'Colca Canyon' },
  { lat: 27.5, lon: -107.8, len: 1.6, dir: -0.3, depth: 28, width: 120, name: 'Copper Canyon' },
  { lat: 29.6, lon: 95.0, len: 1.4, dir: 0.9, depth: 36, width: 110, name: 'Yarlung Tsangpo Gorge' },
  { lat: 43.8, lon: 6.4, len: 0.6, dir: 0.1, depth: 18, width: 70, name: 'Verdon Gorge' },
  { lat: 30.6, lon: 35.4, len: 0.8, dir: 1.5, depth: 16, width: 80, name: 'Wadi Mujib' },
  { lat: -17.9, lon: 25.9, len: 0.8, dir: 0.0, depth: 22, width: 70, name: 'Batoka Gorge' },
  { lat: 8.2, lon: -1.0, len: 0.8, dir: 0.6, depth: 8, width: 60, name: 'Volta Gorge' },
];

/** River valleys: broad, gentle troughs with a riverbed. */
export const VALLEYS: Array<{ lat: number; lon: number; len: number; dir: number; depth: number; width: number; name: string }> = [
  { lat: 46.6, lon: 7.9, len: 1.2, dir: 1.3, depth: 14, width: 260, name: 'Lauterbrunnen Valley' },
  { lat: 37.7, lon: -119.6, len: 0.8, dir: 1.0, depth: 18, width: 220, name: 'Yosemite Valley' },
  { lat: 36.3, lon: -116.9, len: 1.6, dir: 0.0, depth: 12, width: 420, name: 'Death Valley' },
  { lat: 50.1, lon: 7.7, len: 1.4, dir: 0.4, depth: 9, width: 260, name: 'Rhine Valley' },
  { lat: 26.0, lon: 32.7, len: 3.0, dir: 0.3, depth: 6, width: 300, name: 'Nile Valley' },
  { lat: -0.5, lon: 36.3, len: 3.0, dir: 0.05, depth: 12, width: 520, name: 'Great Rift Valley' },
  { lat: 28.3, lon: 84.0, len: 1.0, dir: 0.2, depth: 16, width: 200, name: 'Kali Gandaki Valley' },
  { lat: 45.4, lon: 4.8, len: 1.6, dir: 1.5, depth: 7, width: 300, name: 'Rhône Valley' },
];

/** Dunes, mesas, plains: how lumpy the open land is, 0..1. */
export function reliefFor(b: Biome): { dunes: number; hills: number } {
  switch (b) {
    case 'desert':
      return { dunes: 1, hills: 0.4 };
    case 'redDesert':
      return { dunes: 0.45, hills: 0.5 };
    case 'boreal':
      return { dunes: 0, hills: 1.3 };
    case 'temperate':
      return { dunes: 0, hills: 1.15 };
    case 'mediterranean':
      return { dunes: 0, hills: 1.5 };
    case 'rainforest':
      return { dunes: 0, hills: 1.25 };
    case 'tundra':
    case 'ice':
      return { dunes: 0.15, hills: 0.7 };
    case 'steppe':
      return { dunes: 0.1, hills: 0.6 };
    default:
      return { dunes: 0, hills: 0.85 };
  }
}
