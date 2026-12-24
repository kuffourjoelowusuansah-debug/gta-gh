import { COUNTRY_SHAPES } from './countryBorders';
import { geoToWorld, worldToGeo } from './earthGeo';

/**
 * Real country borders (Natural Earth 1:110m): which country a point is in, and the land
 * borders near a point so the world can show border posts and checkpoints.
 */

interface Shape {
  name: string;
  rings: number[][];
  boxes: Array<[number, number, number, number]>; // minLon, minLat, maxLon, maxLat per ring
}

const SHAPES: Shape[] = COUNTRY_SHAPES.map((c) => ({
  name: c.name,
  rings: c.rings,
  boxes: c.rings.map((r) => {
    let a = Infinity;
    let b = Infinity;
    let cc = -Infinity;
    let d = -Infinity;
    for (let i = 0; i < r.length; i += 2) {
      a = Math.min(a, r[i]);
      cc = Math.max(cc, r[i]);
      b = Math.min(b, r[i + 1]);
      d = Math.max(d, r[i + 1]);
    }
    return [a, b, cc, d];
  }),
}));

function inRing(r: number[], lon: number, lat: number): boolean {
  let inside = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    const xi = r[i];
    const yi = r[i + 1];
    const xj = r[j];
    const yj = r[j + 1];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi || 1e-12) + xi) inside = !inside;
  }
  return inside;
}

export function countryAtGeo(lat: number, lon: number): string | null {
  for (const s of SHAPES) {
    for (let k = 0; k < s.rings.length; k++) {
      const b = s.boxes[k];
      if (lon < b[0] || lon > b[2] || lat < b[1] || lat > b[3]) continue;
      if (inRing(s.rings[k], lon, lat)) return s.name;
    }
  }
  return null;
}

/** Country under a world position (null over the sea or tiny countries the map leaves out). */
export function countryAt(x: number, z: number): string | null {
  const g = worldToGeo(x, z);
  return countryAtGeo(g.lat, g.lon);
}

export interface BorderSeg {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  a: string; // country on the left
  b: string; // country on the right
}

let landBorders: BorderSeg[] | null = null;

/** All land borders (shared edges between two countries), in world coordinates. Built once. */
export function allLandBorders(): BorderSeg[] {
  if (landBorders) return landBorders;
  const out: BorderSeg[] = [];
  for (const s of SHAPES) {
    for (const r of s.rings) {
      for (let i = 0; i + 3 < r.length; i += 2) {
        const lon1 = r[i];
        const lat1 = r[i + 1];
        const lon2 = r[i + 2];
        const lat2 = r[i + 3];
        // look just outside the edge: another country there means a land border
        const mx = (lon1 + lon2) / 2;
        const my = (lat1 + lat2) / 2;
        const dx = lon2 - lon1;
        const dy = lat2 - lat1;
        const len = Math.hypot(dx, dy) || 1;
        const off = 0.06;
        let other: string | null = null;
        for (const sgn of [1, -1]) {
          const c = countryAtGeo(my + (dx / len) * off * sgn, mx - (dy / len) * off * sgn);
          if (c && c !== s.name) {
            other = c;
            break;
          }
        }
        if (!other || other < s.name) continue; // each shared edge once
        const p1 = geoToWorld(lat1, lon1);
        const p2 = geoToWorld(lat2, lon2);
        out.push({ x1: p1.x, z1: p1.z, x2: p2.x, z2: p2.z, a: s.name, b: other });
      }
    }
  }
  landBorders = out;
  return out;
}

/** Land-border segments that come within r metres of (x, z). */
export function bordersNear(x: number, z: number, r: number): BorderSeg[] {
  const out: BorderSeg[] = [];
  for (const s of allLandBorders()) {
    if (Math.min(s.x1, s.x2) - r > x || Math.max(s.x1, s.x2) + r < x) continue;
    if (Math.min(s.z1, s.z2) - r > z || Math.max(s.z1, s.z2) + r < z) continue;
    const dx = s.x2 - s.x1;
    const dz = s.z2 - s.z1;
    const L2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - s.x1) * dx + (z - s.z1) * dz) / L2));
    if (Math.hypot(s.x1 + dx * t - x, s.z1 + dz * t - z) <= r) out.push(s);
  }
  return out;
}

/** Outlines in world coordinates, for the map. */
export function countryOutlinesWorld(): Array<{ name: string; rings: Array<Array<[number, number]>> }> {
  return SHAPES.map((s) => ({
    name: s.name,
    rings: s.rings.map((r) => {
      const pts: Array<[number, number]> = [];
      for (let i = 0; i < r.length; i += 2) {
        const p = geoToWorld(r[i + 1], r[i]);
        pts.push([p.x, p.z]);
      }
      return pts;
    }),
  }));
}
