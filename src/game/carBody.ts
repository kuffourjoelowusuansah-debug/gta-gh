import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Car bodies as one continuous skin. Every cross-section is described by a width at each height, so the same
 * description gives the shell, tells where its surface is, and lets lamps, grilles, door gaps and number plates
 * lie on that surface and wrap around its corners.
 *
 * Car space: +Z forward, +X right, +Y up, origin on the ground under the middle of the car.
 */

export type CarStyle = 'sedan' | 'sport' | 'suv' | 'van';

export interface CarShapeParams {
  style: CarStyle;
  length: number;
  width: number;
  height: number;
  groundClearance: number;
  wheelRadius: number;
  /** Wheel centre z positions (front, rear). */
  wheelZ: [number, number];
  /** Optional livery colour painted onto the body (vertex colours), or null for plain paint. */
  livery?: (x: number, y: number, z: number, belt: number) => number | null;
}

export interface CarBody {
  /** Groups: 0 paint, 1 glass, 2 black trim, 3 livery (vertex colours). */
  geometry: THREE.BufferGeometry;
  belt: (z: number) => number;
  top: (z: number) => number;
  halfWidth: (z: number) => number;
  /** z where glass starts at the front (windscreen base) and ends at the back. */
  windscreenZ: number;
  rearGlassZ: number;
  roofFrontZ: number;
  roofRearZ: number;
  /** Patch on the nose (dir 1) or tail (dir -1) seen from the front: x range, bottom and top edges. */
  face: (dir: 1 | -1, x0: number, x1: number, y0: (t: number) => number, y1: (t: number) => number, lift?: number, nx?: number, ny?: number) => THREE.BufferGeometry;
  /** Patch on the flank: z range and height range on one side (-1 left, 1 right). */
  flank: (side: 1 | -1, z0: number, z1: number, y0: (t: number) => number, y1: (t: number) => number, lift?: number, nz?: number, ny?: number) => THREE.BufferGeometry;
  /** Patch on the bonnet, roof or boot. */
  deck: (x0: number, x1: number, z0: number, z1: number, lift?: number, nx?: number, nz?: number) => THREE.BufferGeometry;
}

interface StyleDef {
  /** Silhouette without the cabin, as [z / half length, height above clearance]: bumper top, bonnet, cowl, waist, boot. */
  waist: Array<[number, number]>;
  /** Fractions of half length: windscreen base, roof front, roof rear, rear glass base. */
  ws: number;
  rf: number;
  rr: number;
  rb: number;
  /** Side glass ends here. */
  glassEnd: number;
  pillar: number[];
  tumble: number;
  /** Rounding of the corners seen from above, front and rear (m). */
  round: [number, number];
  crown: number;
}

const STYLES: Record<CarStyle, StyleDef> = {
  sedan: { waist: [[-1, 0.63], [-0.9, 0.73], [-0.6, 0.735], [0, 0.7], [0.36, 0.67], [0.7, 0.6], [0.93, 0.5], [1, 0.42]], ws: 0.4, rf: 0.06, rr: -0.36, rb: -0.7, glassEnd: -0.56, pillar: [-0.1], tumble: 0.2, round: [0.62, 0.46], crown: 0.05 },
  sport: { waist: [[-1, 0.64], [-0.92, 0.74], [-0.6, 0.745], [-0.2, 0.655], [0.3, 0.64], [0.6, 0.655], [0.9, 0.5], [1, 0.37]], ws: 0.34, rf: -0.06, rr: -0.26, rb: -0.78, glassEnd: -0.46, pillar: [-0.24], tumble: 0.24, round: [0.72, 0.5], crown: 0.055 },
  suv: { waist: [[-1, 0.8], [-0.94, 0.86], [-0.5, 0.86], [0, 0.84], [0.42, 0.82], [0.78, 0.77], [0.95, 0.68], [1, 0.58]], ws: 0.5, rf: 0.24, rr: -0.8, rb: -0.96, glassEnd: -0.84, pillar: [0.0, -0.44], tumble: 0.13, round: [0.42, 0.34], crown: 0.05 },
  van: { waist: [[-1, 0.95], [-0.96, 1.0], [0, 1.0], [0.6, 0.98], [0.84, 0.92], [0.96, 0.72], [1, 0.58]], ws: 0.9, rf: 0.6, rr: -0.92, rb: -0.99, glassEnd: -0.9, pillar: [0.42, 0.02, -0.4], tumble: 0.07, round: [0.4, 0.22], crown: 0.05 },
};

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const smooth = (t: number) => {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
};
/** Smooth curve through points sorted by x. */
function curve(pts: Array<[number, number]>, x: number): number {
  let i = 0;
  while (i < pts.length - 2 && pts[i + 1][0] < x) i++;
  const [x0, y0] = pts[i];
  const [x1, y1] = pts[i + 1];
  const t = clamp01((x - x0) / (x1 - x0));
  const p = pts[Math.max(0, i - 1)];
  const n = pts[Math.min(pts.length - 1, i + 2)];
  const h = x1 - x0;
  const m0 = i === 0 ? (y1 - y0) / h : (y1 - p[1]) / (x1 - p[0]);
  const m1 = i === pts.length - 2 ? (y1 - y0) / h : (n[1] - y0) / (n[0] - x0);
  const t2 = t * t;
  const t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * h * m0 + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * h * m1;
}

export function buildCarBody(p: CarShapeParams): CarBody {
  const s = STYLES[p.style];
  const halfL = p.length / 2;
  const halfW = p.width / 2;
  const gc = p.groundClearance;
  const archR = p.wheelRadius + 0.055;
  // corner rounding at the very ends: 1 in the middle of the car, easing to 0 on the bumper face
  const end = (z: number) => {
    const r = z > 0 ? s.round[0] : s.round[1];
    const t = clamp01((Math.abs(z) - (halfL - r)) / r);
    return Math.sqrt(1 - t * t * 0.985);
  };
  const halfWidth = (z: number) => {
    const e = end(z);
    // a little coke-bottle: full over the wheels, narrower at the doors
    const hip = 1 - 0.02 * Math.cos((z / halfL) * Math.PI * 1.1);
    return halfW * hip * (z > 0 ? 0.6 + 0.4 * e : 0.72 + 0.28 * e);
  };
  const bottom = (z: number) => gc + (1 - end(z)) * 0.05 + Math.max(0, -z / halfL - 0.8) * 0.35;
  const belt = (z: number) => gc + curve(s.waist, z / halfL) - 0.02;
  const cabin = (z: number) => {
    const u = z / halfL;
    if (u >= s.ws || u <= s.rb) return 0;
    const ease = (t: number) => {
      // straight glass, short blends into the cowl and the roof
      const k = 0.16;
      if (t < k) return (t * t) / (2 * k * (1 - k));
      if (t > 1 - k) return 1 - ((1 - t) * (1 - t)) / (2 * k * (1 - k));
      return (t - k / 2) / (1 - k);
    };
    if (u > s.rf) return ease((s.ws - u) / (s.ws - s.rf));
    if (u < s.rr) return ease((u - s.rb) / (s.rr - s.rb));
    return 1;
  };
  const crownH = (z: number) => s.crown * (0.35 + 0.65 * end(z));
  const top = (z: number) => {
    const b = belt(z);
    const c = cabin(z);
    const u = z / halfL;
    const mid = (s.rf + s.rr) / 2;
    const roof = p.height - 0.06 * ((u - mid - 0.05) / (s.rf - s.rr)) ** 2;
    return b + crownH(z) + Math.max(0, roof - b - crownH(z)) * c;
  };
  /** Half width of the body at height y in the section at z. */
  const widthAt = (y: number, z: number): number => {
    const w = halfWidth(z);
    const b = belt(z);
    if (y <= b) {
      const yb = bottom(z);
      const t = clamp01((y - yb) / (b - yb));
      // sill tucks under, the door bulges, a crease under the windows
      let k = curve([[0, 0.9], [0.13, 0.965], [0.42, 1], [0.7, 0.99], [0.84, 0.985], [0.93, 0.965], [1, 0.925]], t);
      // flared arches
      for (const wz of p.wheelZ) {
        const d = Math.hypot(z - wz, y - p.wheelRadius) - archR;
        if (d > -0.03 && d < 0.2) k += 0.03 * smooth(1 - Math.abs(d - 0.015) / 0.13);
      }
      return w * k;
    }
    const t = top(z);
    const g = clamp01((y - b) / (t - b));
    const g0 = 0.84 * smooth(cabin(z) * 1.6);
    const wr = w * 0.925 * (1 - s.tumble * Math.min(g, g0) * smooth(cabin(z) * 1.2));
    if (g <= g0) return wr;
    return wr * Math.pow(Math.max(0, 1 - Math.pow((g - g0) / (1 - g0), 2.3)), 1 / 2.3);
  };
  const archY = (z: number) => {
    for (const wz of p.wheelZ) {
      const d = Math.abs(z - wz);
      if (d < archR) return p.wheelRadius + Math.sqrt(archR * archR - d * d);
    }
    return -1;
  };

  // ---- stations
  const zs = new Set<number>();
  const put = (z: number) => zs.add(Math.round(Math.max(-halfL, Math.min(halfL, z)) * 1e4) / 1e4);
  for (let i = 0; i <= 12; i++) {
    const q = 1 - Math.cos((i / 12) * Math.PI * 0.5);
    put(halfL - s.round[0] * q);
    put(-halfL + s.round[1] * q);
  }
  for (let i = 1; i < 18; i++) put(-halfL + (i / 18) * p.length);
  for (const [a, b] of [[s.ws, s.rf], [s.rb, s.rr]]) for (let i = 0; i <= 8; i++) put((a + (b - a) * (i / 8)) * halfL);
  const glassFront = (s.ws - 0.045) * halfL;
  put(glassFront);
  put(s.glassEnd * halfL);
  const pillars = s.pillar.map((u) => u * halfL);
  for (const q of pillars) {
    put(q - 0.05);
    put(q + 0.05);
  }
  for (const wz of p.wheelZ) {
    for (let i = 0; i <= 14; i++) put(wz - archR * Math.cos((i / 14) * Math.PI));
    put(wz - archR - 0.004);
    put(wz + archR + 0.004);
    put(wz - archR - 0.09);
    put(wz + archR + 0.09);
  }
  const Z = [...zs].sort((a, b) => a - b).filter((z, i, l) => i === 0 || z - l[i - 1] > 0.0025);

  const LOW = [0, 0.05, 0.13, 0.27, 0.42, 0.57, 0.7, 0.79, 0.85, 0.91, 0.96, 1];
  const SIDE = [0.05, 0.3, 0.62, 0.93, 1]; // of the upright part of the cabin
  const CAP = 9;
  const pos: number[] = [];
  const col: number[] = [];
  const c3 = new THREE.Color();
  const half = 2 + LOW.length + SIDE.length + CAP;
  const matOf: number[][] = [];
  for (const z of Z) {
    const b = belt(z);
    const t = top(z);
    const a = archY(z);
    const y0 = Math.max(bottom(z), Math.min(a, b - 0.06));
    const g0 = 0.84 * smooth(cabin(z) * 1.6);
    const pts: Array<[number, number]> = [[0, y0], [widthAt(y0, z) * 0.6, y0]];
    for (const k of LOW) pts.push([widthAt(y0 + (b - y0) * k, z), y0 + (b - y0) * k]);
    for (const k of SIDE) {
      const y = b + (t - b) * g0 * k;
      pts.push([widthAt(y, z), y]);
    }
    const wr = widthAt(b + (t - b) * g0, z);
    for (let i = 1; i <= CAP; i++) {
      const th = (i / CAP) * Math.PI * 0.5;
      pts.push([wr * Math.pow(Math.max(0, Math.cos(th)), 2 / 2.3), b + (t - b) * (g0 + (1 - g0) * Math.pow(Math.sin(th), 2 / 2.3))]);
    }
    const mats: number[] = [];
    const u = z / halfL;
    void u;
    for (const side of [1, -1]) {
      for (const [x, y] of pts) {
        pos.push(x * side, y, z);
        const lc = p.livery ? p.livery(x * side, y, z, b) : null;
        c3.setHex(lc ?? 0xffffff).toArray(col, col.length);
      }
    }
    for (let k = 0; k < half; k++) mats.push(p.livery && k >= 2 && k < 2 + LOW.length && p.livery(pts[k][0], pts[k][1], z, b) !== null ? 3 : 0);
    matOf.push(mats);
  }
  const by: number[][] = [[], [], [], []];
  const beltIdx = 1 + LOW.length;
  for (let i = 0; i < Z.length - 1; i++) {
    const zm = (Z[i] + Z[i + 1]) / 2;
    const c = cabin(zm);
    const tall = (top(zm) - belt(zm)) * 0.84 * smooth(c * 1.6);
    const sideGlass = zm < glassFront && zm > s.glassEnd * halfL && tall > 0.07;
    const onPillar = pillars.some((q) => Math.abs(zm - q) < 0.05);
    const screen = (zm < glassFront + 0.001 && zm > s.rf * halfL) || (p.style !== 'van' && zm < s.rr * halfL && zm > (s.rb + 0.05) * halfL) || (p.style === 'van' && zm < s.rr * halfL && zm > s.rb * halfL);
    for (let k = 0; k < half - 1; k++) {
      let m = matOf[i][k];
      if (k < 1) m = 2;
      else if (k === 1) m = 2;
      else if (k >= beltIdx && k < beltIdx + SIDE.length) {
        const j = k - beltIdx;
        if (sideGlass) m = onPillar || j === 0 || j === SIDE.length - 1 ? 2 : 1;
      } else if (k >= beltIdx + SIDE.length && screen) {
        const j = k - beltIdx - SIDE.length;
        if (j >= 2) m = 1;
        else if (j === 1) m = 2;
      }
      const a = i * half * 2 + k;
      const d = a + half * 2;
      by[m].push(a, a + 1, d, a + 1, d + 1, d);
      const a2 = a + half;
      const d2 = d + half;
      by[m].push(a2, d2, a2 + 1, a2 + 1, d2, d2 + 1);
    }
  }
  // bumper faces
  for (const [i, dir] of [[0, -1], [Z.length - 1, 1]] as const) {
    const base = i * half * 2;
    const ctr = pos.length / 3;
    let y = 0;
    for (let k = 0; k < half; k++) y += pos[(base + k) * 3 + 1];
    pos.push(0, y / half, Z[i] + dir * 0.012);
    col.push(1, 1, 1);
    for (let k = 0; k < half - 1; k++) {
      const a = base + k;
      const b = base + half + k;
      if (dir > 0) by[0].push(ctr, a, a + 1, ctr, b + 1, b);
      else by[0].push(ctr, a + 1, a, ctr, b, b + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const index: number[] = [];
  by.forEach((l, m) => {
    geometry.addGroup(index.length, l.length, m);
    for (const v of l) index.push(v);
  });
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  // the two halves meet on the centre line: make their normals agree there
  const nor = geometry.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i < Z.length; i++) {
    for (const k of [0, half - 1]) {
      const a = i * half * 2 + k;
      const b = a + half;
      const y = nor.getY(a) + nor.getY(b);
      const z = nor.getZ(a) + nor.getZ(b);
      const l = Math.hypot(y, z) || 1;
      nor.setXYZ(a, 0, y / l, z / l);
      nor.setXYZ(b, 0, y / l, z / l);
    }
  }

  // ---- finding the surface again, for everything that is fixed to it
  const faceZ = (x: number, y: number, dir: 1 | -1) => {
    const inside = (z: number) => y >= bottom(z) - 0.002 && y <= top(z) && Math.abs(x) <= widthAt(y, z);
    let lo = dir * halfL * 0.45;
    let hi = dir * halfL;
    if (inside(hi)) return hi;
    for (let i = 0; i < 18; i++) {
      const m = (lo + hi) / 2;
      if (inside(m)) lo = m;
      else hi = m;
    }
    return lo;
  };
  const sheet = (nu: number, nv: number, f: (u: number, v: number) => [number, number, number], flip: boolean) => {
    const q: number[] = [];
    const ix: number[] = [];
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) q.push(...f(i / nu, j / nv));
    for (let i = 0; i < nu; i++) {
      for (let j = 0; j < nv; j++) {
        const a = i * (nv + 1) + j;
        const b = a + nv + 1;
        if (flip) ix.push(a, a + 1, b, a + 1, b + 1, b);
        else ix.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3));
    g.setIndex(ix);
    g.computeVertexNormals();
    return g;
  };
  const face: CarBody['face'] = (dir, x0, x1, y0, y1, lift = 0.008, nx = 10, ny = 3) =>
    sheet(nx, ny, (u, v) => {
      const x = x0 + (x1 - x0) * u;
      const y = y0(u) + (y1(u) - y0(u)) * v;
      const z = faceZ(x, y, dir);
      const out = Math.abs(z) < halfL - 0.03 ? 1 : 0;
      return [x + Math.sign(x) * lift * out, y, z + dir * (lift + 0.012 * (1 - Math.min(1, Math.abs(x) / halfW)))];
    }, dir < 0 !== x1 < x0);
  const flank: CarBody['flank'] = (side, z0, z1, y0, y1, lift = 0.004, nz = 1, ny = 8) =>
    sheet(nz, ny, (u, v) => {
      const z = z0 + (z1 - z0) * u;
      const y = y0(u) + (y1(u) - y0(u)) * v;
      return [side * (widthAt(y, z) + lift), y, z];
    }, side > 0 !== z1 < z0);
  const deck: CarBody['deck'] = (x0, x1, z0, z1, lift = 0.004, nx = 8, nz = 1) =>
    sheet(nx, nz, (u, v) => {
      const x = x0 + (x1 - x0) * u;
      const z = z0 + (z1 - z0) * v;
      let lo = belt(z);
      let hi = top(z);
      for (let i = 0; i < 16; i++) {
        const m = (lo + hi) / 2;
        if (widthAt(m, z) >= Math.abs(x)) lo = m;
        else hi = m;
      }
      return [x, lo + lift, z];
    }, true);

  return {
    geometry,
    belt,
    top,
    halfWidth,
    windscreenZ: s.ws * halfL,
    rearGlassZ: s.rb * halfL,
    roofFrontZ: s.rf * halfL,
    roofRearZ: s.rr * halfL,
    face,
    flank,
    deck,
  };
}

/** Fold meshes that share a material into one, so a car costs a handful of draw calls instead of a hundred. */
export function mergeByMaterial(group: THREE.Object3D, keep: Set<THREE.Object3D>) {
  const sets = new Map<THREE.Material, THREE.Mesh[]>();
  for (const o of group.children) {
    const m = o as THREE.Mesh;
    if (!m.isMesh || keep.has(m) || Array.isArray(m.material) || m.children.length || !m.visible) continue;
    const l = sets.get(m.material) ?? [];
    l.push(m);
    sets.set(m.material, l);
  }
  for (const [mat, list] of sets) {
    if (list.length < 2) continue;
    const geos = list.map((m) => {
      m.updateMatrix();
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
      return g.applyMatrix4(m.matrix);
    });
    const merged = new THREE.Mesh(mergeGeometries(geos, false)!, mat);
    merged.castShadow = list.some((m) => m.castShadow);
    for (const m of list) group.remove(m);
    for (const g of geos) g.dispose();
    group.add(merged);
  }
}
