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
  { lat: 36.1, lon: -112.6, len: 2.6, dir: 0.25, depth: 95, width: 150, name: 'Grand Canyon' },
  { lat: 37.3, lon: -110.2, len: 1.4, dir: -0.6, depth: 50, width: 90, name: 'Glen Canyon' },
  { lat: -27.6, lon: 17.6, len: 1.6, dir: 1.2, depth: 62, width: 110, name: 'Fish River Canyon' },
  { lat: -15.6, lon: -71.9, len: 1.2, dir: 0.4, depth: 85, width: 100, name: 'Colca Canyon' },
  { lat: 27.5, lon: -107.8, len: 1.6, dir: -0.3, depth: 75, width: 120, name: 'Copper Canyon' },
  { lat: 29.6, lon: 95.0, len: 1.4, dir: 0.9, depth: 100, width: 110, name: 'Yarlung Tsangpo Gorge' },
  { lat: 43.8, lon: 6.4, len: 0.6, dir: 0.1, depth: 45, width: 70, name: 'Verdon Gorge' },
  { lat: 30.6, lon: 35.4, len: 0.8, dir: 1.5, depth: 42, width: 80, name: 'Wadi Mujib' },
  { lat: -17.9, lon: 25.9, len: 0.8, dir: 0.0, depth: 46, width: 70, name: 'Batoka Gorge' },
  { lat: 8.2, lon: -1.0, len: 0.8, dir: 0.6, depth: 16, width: 60, name: 'Volta Gorge' },
  { lat: 38.4, lon: -109.9, len: 1.1, dir: 1.0, depth: 55, width: 110, name: 'Canyonlands' },
  { lat: 30.9, lon: 110.4, len: 1.2, dir: 0.15, depth: 70, width: 110, name: 'Three Gorges' },
  { lat: 27.3, lon: 100.1, len: 0.6, dir: 1.1, depth: 90, width: 90, name: 'Tiger Leaping Gorge' },
  { lat: -24.5, lon: 30.8, len: 0.9, dir: 1.4, depth: 52, width: 110, name: 'Blyde River Canyon' },
  { lat: 10.6, lon: 38.3, len: 1.3, dir: 0.5, depth: 60, width: 140, name: 'Blue Nile Gorge' },
  { lat: 28.6, lon: 34.4, len: 0.6, dir: 1.2, depth: 34, width: 70, name: 'Coloured Canyon' },
  { lat: -22.4, lon: 118.3, len: 0.8, dir: 0.2, depth: 32, width: 80, name: 'Karijini Gorges' },
];

/** River valleys: broad, gentle troughs with a riverbed. */
export const VALLEYS: Array<{ lat: number; lon: number; len: number; dir: number; depth: number; width: number; name: string }> = [
  { lat: 46.6, lon: 7.9, len: 1.2, dir: 1.3, depth: 60, width: 260, name: 'Lauterbrunnen Valley' },
  { lat: 37.7, lon: -119.6, len: 0.8, dir: 1.0, depth: 75, width: 220, name: 'Yosemite Valley' },
  { lat: 36.3, lon: -116.9, len: 1.6, dir: 0.0, depth: 34, width: 420, name: 'Death Valley' },
  { lat: 50.1, lon: 7.7, len: 1.4, dir: 0.4, depth: 22, width: 260, name: 'Rhine Valley' },
  { lat: 26.0, lon: 32.7, len: 3.0, dir: 0.3, depth: 14, width: 300, name: 'Nile Valley' },
  { lat: -0.5, lon: 36.3, len: 3.0, dir: 0.05, depth: 42, width: 520, name: 'Great Rift Valley' },
  { lat: 28.3, lon: 84.0, len: 1.0, dir: 0.2, depth: 70, width: 200, name: 'Kali Gandaki Valley' },
  { lat: 45.4, lon: 4.8, len: 1.6, dir: 1.5, depth: 18, width: 300, name: 'Rhône Valley' },
  { lat: 34.1, lon: 74.8, len: 1.2, dir: 0.7, depth: 48, width: 320, name: 'Kashmir Valley' },
  { lat: -13.3, lon: -72.1, len: 1.0, dir: 0.4, depth: 55, width: 200, name: 'Sacred Valley' },
  { lat: 61, lon: 7.2, len: 1.2, dir: 0.3, depth: 60, width: 180, name: 'Sognefjord Valley' },
  { lat: -44.8, lon: 168.4, len: 0.9, dir: 1.2, depth: 58, width: 200, name: 'Milford Valley' },
  { lat: 57, lon: -5, len: 0.9, dir: -0.8, depth: 28, width: 240, name: 'Glencoe' },
  { lat: 38.6, lon: -122.3, len: 0.6, dir: 1.2, depth: 16, width: 240, name: 'Napa Valley' },
];

/** One of the features above as a centre-line in world metres. */
export interface CarvedLine { x1: number; z1: number; x2: number; z2: number; depth: number; width: number }
export const toCarved = (f: { lat: number; lon: number; len: number; dir: number; depth: number; width: number }): CarvedLine => {
  const cx = (f.lon + 0.197) * 2000;
  const cz = -(f.lat - 5.556) * 2000;
  const half = f.len * 1000;
  return {
    x1: cx - Math.cos(f.dir) * half,
    z1: cz - Math.sin(f.dir) * half,
    x2: cx + Math.cos(f.dir) * half,
    z2: cz + Math.sin(f.dir) * half,
    depth: f.depth,
    width: f.width,
  };
};
/** Where the meandering centre-line runs at t = 0..1 along the feature. */
export function carvedCentre(f: CarvedLine, t: number): [number, number] {
  const dx = f.x2 - f.x1;
  const dz = f.z2 - f.z1;
  const len = Math.hypot(dx, dz) || 1;
  const along = t * len;
  const wiggle = (Math.sin(along * 0.0042) * 0.7 + Math.sin(along * 0.011 + 1.3) * 0.3) * f.width * 0.9 * Math.sin(t * Math.PI);
  return [f.x1 + dx * t - (dz / len) * wiggle, f.z1 + dz * t + (dx / len) * wiggle];
}

/** Real rivers, source to mouth: [half-width in metres, [lat, lon]...]. */
export const RIVERS: Array<{ name: string; half: number; pts: Array<[number, number]> }> = [
  { name: 'Nile', half: 20, pts: [[-0.4, 33.2], [2.2, 31.6], [4.9, 31.7], [9.5, 31.6], [13, 32.7], [15.6, 32.5], [17.7, 33.9], [19.5, 33.3], [18.2, 31], [21.8, 31.3], [24.1, 32.9], [25.7, 32.6], [27.2, 31.2], [30.1, 31.2], [31.5, 30.4]] },
  { name: 'White Volta & Niger', half: 17, pts: [[9.1, -10.7], [12.6, -8], [14.5, -4.2], [16.8, -3], [16.3, 0], [13.5, 2.1], [11, 3.8], [7.8, 6.8], [6.1, 6.7], [4.3, 6.1]] },
  { name: 'Congo', half: 26, pts: [[-11.6, 27.5], [-6, 26.9], [-2.9, 25.9], [0.5, 25.2], [2.1, 22.5], [1.2, 19.8], [-0.7, 17.7], [-3.2, 16.2], [-4.3, 15.3], [-5.9, 13], [-6.1, 12.2]] },
  { name: 'Zambezi', half: 17, pts: [[-13, 23], [-16.1, 23.3], [-17.9, 25.4], [-16.5, 28.8], [-15.6, 30.4], [-16.2, 33.6], [-18.6, 36.3]] },
  { name: 'Orange', half: 13, pts: [[-29.5, 28.5], [-30.3, 26], [-29.1, 23.6], [-28.6, 20.3], [-28.9, 18], [-28.6, 16.3]] },
  { name: 'Amazon', half: 32, pts: [[-10.5, -73.8], [-4.5, -73.5], [-3.8, -70.2], [-3.3, -65], [-3.6, -61.4], [-3.1, -59.6], [-2.4, -55], [-1.6, -52.6], [-0.2, -50.2]] },
  { name: 'Paraná', half: 20, pts: [[-20, -51], [-24, -54.2], [-27.3, -56], [-27.4, -58.8], [-31.7, -60.4], [-34, -58.5]] },
  { name: 'Orinoco', half: 17, pts: [[3, -65.6], [6.2, -67.3], [8, -65], [8.4, -62.6], [9.2, -60.8]] },
  { name: 'Mississippi', half: 22, pts: [[47, -95], [44.9, -92.9], [41.5, -90.7], [38.8, -90], [36, -89.6], [33, -91.2], [30.3, -91.4], [29.1, -89.4]] },
  { name: 'Missouri', half: 16, pts: [[47.5, -111.2], [48, -106], [46.4, -100.6], [42.5, -96.6], [39.2, -94.9], [38.6, -91], [38.8, -90]] },
  { name: 'Colorado', half: 13, pts: [[39.8, -105.8], [38.4, -109.4], [36.9, -111.4], [36, -114.7], [33, -114.6], [31.8, -114.8]] },
  { name: 'Rio Grande', half: 11, pts: [[37.6, -106.6], [34, -106.9], [31.6, -106.3], [29.3, -103], [27.4, -99.6], [26, -97.2]] },
  { name: 'Yukon', half: 16, pts: [[60.6, -134.8], [64, -139.5], [66.4, -145.2], [64.8, -157], [62.4, -163.8]] },
  { name: 'Mackenzie', half: 18, pts: [[61.3, -117.6], [63.2, -123.4], [66, -128.8], [69.2, -134.9]] },
  { name: 'Saint Lawrence', half: 24, pts: [[44.2, -76.4], [45.4, -73.4], [46.9, -71], [48.4, -68.8], [49.4, -65.5]] },
  { name: 'Danube', half: 16, pts: [[48, 8.8], [48.9, 12.2], [48.3, 16.2], [47.7, 18.8], [45.3, 19.9], [44.6, 22], [43.8, 25.8], [45.2, 28.4], [45, 29.7]] },
  { name: 'Rhine', half: 14, pts: [[47.6, 8.8], [47.7, 7.6], [49.3, 8.4], [50.4, 7.5], [51.6, 6.6], [51.9, 4.3]] },
  { name: 'Volga', half: 20, pts: [[57.1, 34], [57.7, 40], [56.2, 44], [55.6, 49], [52, 47.6], [48.6, 44.9], [46, 47.9]] },
  { name: 'Ob', half: 20, pts: [[52.5, 84], [55.3, 82.6], [58.8, 81.4], [61.1, 72], [64, 65.6], [66.6, 68]] },
  { name: 'Yenisei', half: 20, pts: [[51.7, 94.4], [55.8, 92.4], [60.6, 90.2], [66, 87.6], [71, 83.4]] },
  { name: 'Lena', half: 20, pts: [[54, 107], [59.8, 113], [62.3, 130.2], [66.8, 123.4], [72, 126.8]] },
  { name: 'Indus', half: 17, pts: [[34.6, 76.6], [35.4, 74.4], [33.6, 72.2], [30, 70.8], [27.6, 68.8], [24.6, 67.9]] },
  { name: 'Ganges', half: 19, pts: [[30.1, 78.4], [27.8, 79], [25.2, 81.8], [25.8, 85.4], [24.6, 88], [22.6, 90.4]] },
  { name: 'Mekong', half: 17, pts: [[32, 95.4], [27, 99.2], [20.4, 100.4], [18, 102.8], [15.2, 105.6], [11.8, 105.2], [9.9, 106.4]] },
  { name: 'Yangtze', half: 23, pts: [[33, 91.4], [28, 99.2], [26.8, 102], [29.4, 106.8], [30.8, 111], [30.4, 114.6], [31.2, 118.2], [31.6, 121]] },
  { name: 'Yellow River', half: 18, pts: [[35.4, 99], [36.4, 104], [40.6, 107.4], [39.6, 111], [34.8, 110.6], [35.2, 114.8], [37.7, 118.8]] },
  { name: 'Murray', half: 14, pts: [[-36.2, 147.6], [-35.6, 144.4], [-34.2, 142], [-34.6, 139.6], [-35.5, 138.9]] },
];

/** Great lakes as ellipses: lat, lon, half-height°, half-width°, tilt. */
export const LAKES: Array<{ name: string; lat: number; lon: number; rLat: number; rLon: number; rot: number }> = [
  { name: 'Lake Victoria', lat: -1.2, lon: 33, rLat: 1.1, rLon: 1.1, rot: 0 },
  { name: 'Lake Tanganyika', lat: -6.2, lon: 29.6, rLat: 2.7, rLon: 0.28, rot: 0.25 },
  { name: 'Lake Malawi', lat: -12, lon: 34.6, rLat: 2.1, rLon: 0.3, rot: 0.1 },
  { name: 'Lake Superior', lat: 47.7, lon: -87.6, rLat: 0.75, rLon: 2.6, rot: 0 },
  { name: 'Lake Michigan', lat: 43.8, lon: -87, rLat: 1.9, rLon: 0.6, rot: 0 },
  { name: 'Lake Huron', lat: 44.8, lon: -82.4, rLat: 1, rLon: 0.9, rot: 0 },
  { name: 'Lake Erie', lat: 42.2, lon: -81.2, rLat: 0.32, rLon: 1.5, rot: -0.3 },
  { name: 'Lake Ontario', lat: 43.7, lon: -77.9, rLat: 0.3, rLon: 1.1, rot: 0 },
  { name: 'Great Slave Lake', lat: 61.7, lon: -114, rLat: 0.5, rLon: 1.8, rot: -0.2 },
  { name: 'Great Bear Lake', lat: 66, lon: -121, rLat: 0.7, rLon: 1.3, rot: 0 },
  { name: 'Lake Baikal', lat: 53.6, lon: 108, rLat: 2.6, rLon: 0.3, rot: -0.75 },
  { name: 'Caspian Sea', lat: 41.6, lon: 50.8, rLat: 4.4, rLon: 1.7, rot: 0.12 },
  { name: 'Aral Sea', lat: 45, lon: 59.6, rLat: 0.7, rLon: 0.6, rot: 0 },
  { name: 'Lake Balkhash', lat: 46.2, lon: 75, rLat: 0.22, rLon: 2, rot: 0 },
  { name: 'Lake Titicaca', lat: -15.8, lon: -69.4, rLat: 0.7, rLon: 0.35, rot: 0.6 },
  { name: 'Lake Ladoga', lat: 60.8, lon: 31.5, rLat: 0.8, rLon: 0.8, rot: 0 },
  { name: 'Lake Chad', lat: 13.2, lon: 14.2, rLat: 0.4, rLon: 0.4, rot: 0 },
  { name: 'Lake Turkana', lat: 3.6, lon: 36, rLat: 1.1, rLon: 0.2, rot: 0 },
];

/** Single great peaks: h is the summit above the plain, r the radius of its foot (metres). */
export const PEAKS: Array<{ name: string; lat: number; lon: number; h: number; r: number; volcano?: boolean; active?: boolean; flat?: boolean }> = [
  { name: 'Mount Everest', lat: 27.99, lon: 86.93, h: 330, r: 900 },
  { name: 'K2', lat: 35.88, lon: 76.51, h: 310, r: 800 },
  { name: 'Matterhorn', lat: 45.98, lon: 7.66, h: 190, r: 420 },
  { name: 'Mont Blanc', lat: 45.83, lon: 6.6, h: 210, r: 620 },
  { name: 'Mount Elbrus', lat: 43.35, lon: 42.44, h: 230, r: 700, volcano: true },
  { name: 'Mount Kilimanjaro', lat: -3.07, lon: 37.35, h: 250, r: 1000, volcano: true },
  { name: 'Mount Kenya', lat: -0.15, lon: 37.3, h: 200, r: 700 },
  { name: 'Mount Fuji', lat: 35.36, lon: 138.73, h: 190, r: 760, volcano: true },
  { name: 'Mount Etna', lat: 37.75, lon: 14.99, h: 150, r: 480, volcano: true, active: true },
  { name: 'Vesuvius', lat: 40.95, lon: 14.62, h: 85, r: 330, volcano: true, active: true },
  { name: 'Cotopaxi', lat: -0.68, lon: -78.2, h: 210, r: 650, volcano: true, active: true },
  { name: 'Popocatépetl', lat: 19.02, lon: -98.62, h: 200, r: 600, volcano: true, active: true },
  { name: 'Mount Rainier', lat: 46.85, lon: -121.5, h: 200, r: 650, volcano: true },
  { name: 'Denali', lat: 63.07, lon: -151, h: 260, r: 900 },
  { name: 'Aconcagua', lat: -32.65, lon: -70.01, h: 270, r: 800 },
  { name: 'Mount Merapi', lat: -7.54, lon: 110.9, h: 130, r: 420, volcano: true, active: true },
  { name: 'Mount Cameroon', lat: 4.3, lon: 9.4, h: 160, r: 480, volcano: true, active: true },
  { name: 'Nyiragongo', lat: -1.3, lon: 29.5, h: 140, r: 420, volcano: true, active: true },
  { name: 'Kilauea', lat: 19.42, lon: -155.29, h: 100, r: 500, volcano: true, active: true },
  { name: 'Table Mountain', lat: -33.75, lon: 18.95, h: 95, r: 420, flat: true },
  { name: 'Mount Roraima', lat: 5.14, lon: -60.76, h: 130, r: 420, flat: true },
  { name: 'Uluru', lat: -25.34, lon: 131.04, h: 46, r: 240, flat: true },
  { name: 'Monument Valley I', lat: 36.95, lon: -110.35, h: 60, r: 130, flat: true },
  { name: 'Monument Valley II', lat: 37.08, lon: -110.52, h: 66, r: 110, flat: true },
  { name: 'Monument Valley III', lat: 36.9, lon: -110.62, h: 52, r: 150, flat: true },
  { name: 'Mount Afadja', lat: 7.1, lon: 0.75, h: 60, r: 320 },
];

/** Where forests stand thick: 0..1. Shared by the trees and the colour of distant hills. */
export function forestPatch(x: number, z: number): number {
  return Math.sin(x * 0.011 + Math.sin(z * 0.007) * 2) * Math.cos(z * 0.009 - Math.sin(x * 0.005)) * 0.5 + 0.5;
}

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
