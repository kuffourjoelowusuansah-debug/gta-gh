import * as THREE from 'three';
import { gpuOnly } from './gpuOnly';
import { biomeAt, type Biome, forestPatch } from './biomes';
import { CITY_FOOTPRINT_HALF, landFactorAt, toCoreSource, type CityCulture } from './earthGeo';
import type { BuildingCollider, PropCollider } from './types';
import {
  ALL_SATELLITE_CITIES,
  CULTURE_PALETTES,
  WORLD_CITIES,
  addCollidersToIndex,
  anyBuildingOverlaps,
  cityLookFor,
  distanceToNearestRoadEdge,
  footprintClearOfRoads,
  groundHeightAt,
  nearestCityCulture,
  reliefInfoAt,
  removeCollidersFromIndex,
  type SpatialIndex,
} from './worldLogic';
import { AIRPORT_SITES } from './roadNet';
import { LeafAcc, leafMaterial } from './foliage';
import { Scratch } from './scratch';
import { WildlifeSystem, type Species } from './wildlife';

/**
 * The land between the hand-built cities: suburbs that spread out from every city, villages
 * and farms along the highways, and forests, jungle, savanna and desert that match the real
 * climate. It streams in square cells around the player, each cell merged into a couple of
 * meshes, with colliders for houses and tree trunks.
 */

const CELL = 256;
const LOAD_R = 600;
const UNLOAD_R = 820;
const SUBURB_INNER = CITY_FOOTPRINT_HALF + 12;
const SUBURB_OUTER = 1250;

// --------------------------------------------------------------- deterministic random

function hash2(x: number, z: number, salt = 0): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(salt + 1, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function rngFor(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// --------------------------------------------------------------- geometry accumulation

function nonIndexed(g: THREE.BufferGeometry) {
  const n = g.index ? g.toNonIndexed() : g;
  n.deleteAttribute('uv');
  if (!n.attributes.normal) n.computeVertexNormals();
  return n;
}

const T_BOX = nonIndexed(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0));
const T_CYL = nonIndexed(new THREE.CylinderGeometry(1, 1, 1, 7, 1).translate(0, 0.5, 0));
const T_CYL_HI = nonIndexed(new THREE.CylinderGeometry(1, 1, 1, 12, 1).translate(0, 0.5, 0));
const T_CONE = nonIndexed(new THREE.ConeGeometry(1, 1, 7, 1).translate(0, 0.5, 0));
const T_CONE_HI = nonIndexed(new THREE.ConeGeometry(1, 1, 12, 1).translate(0, 0.5, 0));
const T_BLOB = nonIndexed(new THREE.IcosahedronGeometry(1, 0));
const T_BLOB2 = nonIndexed(new THREE.IcosahedronGeometry(1, 1));
const T_DOME = nonIndexed(new THREE.SphereGeometry(1, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2));
const T_PYR = nonIndexed(new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4).translate(0, 0.5, 0));
/** Gable roof prism: unit footprint, ridge along z at height 1. */
const T_GABLE = (() => {
  const v = [
    // left slope
    -0.5, 0, -0.5, 0, 1, 0.5, -0.5, 0, 0.5,
    -0.5, 0, -0.5, 0, 1, -0.5, 0, 1, 0.5,
    // right slope
    0.5, 0, -0.5, 0.5, 0, 0.5, 0, 1, 0.5,
    0.5, 0, -0.5, 0, 1, 0.5, 0, 1, -0.5,
    // gable ends
    -0.5, 0, 0.5, 0, 1, 0.5, 0.5, 0, 0.5,
    -0.5, 0, -0.5, 0.5, 0, -0.5, 0, 1, -0.5,
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
})();

class Acc {
  pos = new Scratch();
  nor = new Scratch();
  col = new Scratch();
  uv: Scratch | null = null;
  private m = new THREE.Matrix4();
  private nm = new THREE.Matrix3();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private v = new THREE.Vector3();
  private s = new THREE.Vector3();
  private c = new THREE.Color();

  add(t: THREE.BufferGeometry, x: number, y: number, z: number, sx: number, sy: number, sz: number, ry: number, color: number, rx = 0, rz = 0, shade = 1) {
    this.e.set(rx, ry, rz, 'YXZ');
    this.q.setFromEuler(this.e);
    this.v.set(x, y, z);
    this.s.set(sx, sy, sz);
    this.m.compose(this.v, this.q, this.s);
    this.nm.getNormalMatrix(this.m);
    this.c.setHex(color).multiplyScalar(shade);
    const p = t.attributes.position.array as Float32Array;
    const n = t.attributes.normal.array as Float32Array;
    const e = this.m.elements;
    const ne = this.nm.elements;
    for (let i = 0; i < p.length; i += 3) {
      const px = p[i];
      const py = p[i + 1];
      const pz = p[i + 2];
      this.pos.push(e[0] * px + e[4] * py + e[8] * pz + e[12], e[1] * px + e[5] * py + e[9] * pz + e[13], e[2] * px + e[6] * py + e[10] * pz + e[14]);
      const nx = n[i];
      const ny = n[i + 1];
      const nz = n[i + 2];
      let ox = ne[0] * nx + ne[3] * ny + ne[6] * nz;
      let oy = ne[1] * nx + ne[4] * ny + ne[7] * nz;
      let oz = ne[2] * nx + ne[5] * ny + ne[8] * nz;
      const l = Math.hypot(ox, oy, oz) || 1;
      ox /= l;
      oy /= l;
      oz /= l;
      this.nor.push(ox, oy, oz);
      this.col.push(this.c.r, this.c.g, this.c.b);
    }
  }

  /** A flat ribbon or patch draped over the terrain, coloured per vertex. */
  drape(x0: number, z0: number, x1: number, z1: number, step: number, lift: number, color: (x: number, z: number) => number) {
    const nx = Math.max(1, Math.round((x1 - x0) / step));
    const nz = Math.max(1, Math.round((z1 - z0) / step));
    const hs: number[] = [];
    for (let j = 0; j <= nz; j++) {
      for (let i = 0; i <= nx; i++) hs.push(groundHeightAt(x0 + ((x1 - x0) * i) / nx, z0 + ((z1 - z0) * j) / nz) + lift);
    }
    for (let j = 0; j < nz; j++) {
      for (let i = 0; i < nx; i++) {
        const xa = x0 + ((x1 - x0) * i) / nx;
        const xb = x0 + ((x1 - x0) * (i + 1)) / nx;
        const za = z0 + ((z1 - z0) * j) / nz;
        const zb = z0 + ((z1 - z0) * (j + 1)) / nz;
        const h00 = hs[j * (nx + 1) + i];
        const h10 = hs[j * (nx + 1) + i + 1];
        const h01 = hs[(j + 1) * (nx + 1) + i];
        const h11 = hs[(j + 1) * (nx + 1) + i + 1];
        this.c.setHex(color((xa + xb) / 2, (za + zb) / 2));
        const quad = [xa, h00, za, xa, h01, zb, xb, h10, za, xb, h10, za, xa, h01, zb, xb, h11, zb];
        for (let k = 0; k < 18; k += 3) {
          this.pos.push(quad[k], quad[k + 1], quad[k + 2]);
          this.nor.push(0, 1, 0);
          this.col.push(this.c.r, this.c.g, this.c.b);
        }
      }
    }
  }

  /** Axis-aligned building block with facade UVs (12 m tiles) on the walls and a flat roof. */
  facadeBox(x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, wall: number, roof: number) {
    const uv = this.uv ?? (this.uv = new Scratch());
    const quad = (pts: number[], n: [number, number, number], col: number, uvs: number[]) => {
      this.c.setHex(col);
      const order = [0, 1, 2, 0, 2, 3];
      for (const k of order) {
        this.pos.push(pts[k * 3], pts[k * 3 + 1], pts[k * 3 + 2]);
        this.nor.push(n[0], n[1], n[2]);
        this.col.push(this.c.r, this.c.g, this.c.b);
        uv.push(uvs[k * 2], uvs[k * 2 + 1]);
      }
    };
    const w = x1 - x0;
    const d = z1 - z0;
    const v0 = 0;
    const v1 = (y1 - y0) / 12;
    // the texture's ground floor sits at v = 0
    quad([x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1], [0, 0, 1], wall, [0, v0, w / 12, v0, w / 12, v1, 0, v1]);
    quad([x1, y0, z0, x0, y0, z0, x0, y1, z0, x1, y1, z0], [0, 0, -1], wall, [0, v0, w / 12, v0, w / 12, v1, 0, v1]);
    quad([x1, y0, z1, x1, y0, z0, x1, y1, z0, x1, y1, z1], [1, 0, 0], wall, [0, v0, d / 12, v0, d / 12, v1, 0, v1]);
    quad([x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0], [-1, 0, 0], wall, [0, v0, d / 12, v0, d / 12, v1, 0, v1]);
    quad([x0, y1, z1, x1, y1, z1, x1, y1, z0, x0, y1, z0], [0, 1, 0], roof, [0.01, 0.01, 0.02, 0.01, 0.02, 0.02, 0.01, 0.02]);
  }

  /** Nothing in it, so nothing to build. */
  get empty() {
    if (this.pos.length) return false;
    for (const s of [this.pos, this.nor, this.col, this.uv]) s?.drop();
    return true;
  }

  /** Positions come out measured from (ox, oz): see recentre.ts. */
  build(ox: number, oz: number): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', this.pos.take(3, ox, oz));
    g.setAttribute('normal', this.nor.take(3));
    g.setAttribute('color', this.col.take(3));
    if (this.uv) g.setAttribute('uv', this.uv.take(2));
    g.computeBoundingSphere();
    return g;
  }
}

// --------------------------------------------------------------- houses by region

type HouseStyle =
  | 'cottage'
  | 'farmhouse'
  | 'flat'
  | 'tinroof'
  | 'hut'
  | 'southasia'
  | 'eastasia'
  | 'stilt'
  | 'hacienda'
  | 'weatherboard'
  | 'cabin';

const pick = <T,>(r: () => number, arr: T[]) => arr[Math.floor(r() * arr.length) % arr.length];

function styleFor(culture: CityCulture, biome: Biome, rural: boolean, r: () => number): HouseStyle {
  if (biome === 'tundra' || biome === 'ice' || (biome === 'boreal' && culture !== 'east-asia')) return 'cabin';
  switch (culture) {
    case 'europe':
      return 'cottage';
    case 'north-america':
      return 'farmhouse';
    case 'north-africa':
    case 'middle-east':
      return 'flat';
    case 'west-africa':
    case 'east-africa':
    case 'southern-africa':
      return rural && r() < 0.45 ? 'hut' : 'tinroof';
    case 'south-asia':
      return 'southasia';
    case 'east-asia':
      return 'eastasia';
    case 'southeast-asia':
      return rural && r() < 0.6 ? 'stilt' : 'tinroof';
    case 'latin-america':
      return 'hacienda';
    case 'oceania':
      return 'weatherboard';
    default:
      return 'cottage';
  }
}

const WIN = 0x2b3a48;
const DOOR = 0x4a3020;

/** Windows along both long walls and a door on the front (+z local). */
function addWindows(a: Acc, cx: number, by: number, cz: number, w: number, d: number, floors: number, floorH: number, ry: number, frame: number) {
  const c = Math.cos(ry);
  const s = Math.sin(ry);
  const place = (lx: number, ly: number, lz: number, sx: number, sy: number, sz: number, col: number) =>
    a.add(T_BOX, cx + lx * c + lz * s, by + ly, cz - lx * s + lz * c, sx, sy, sz, ry, col);
  const n = Math.max(1, Math.floor(w / 3.2));
  for (let f = 0; f < floors; f++) {
    const y = f * floorH + floorH * 0.38;
    for (let i = 0; i < n; i++) {
      const lx = -w / 2 + (w / n) * (i + 0.5);
      if (f === 0 && i === Math.floor(n / 2)) continue; // the door goes here
      for (const side of [1, -1]) {
        place(lx, y - 0.08, side * (d / 2 + 0.02), 1.06, 1.36, 0.06, frame);
        place(lx, y, side * (d / 2 + 0.05), 0.86, 1.1, 0.06, WIN);
      }
    }
    // gable-end windows
    for (const side of [1, -1]) place(side * (w / 2 + 0.05), y, 0, 0.06, 1.0, 0.8, WIN);
  }
  place(-w / 2 + (w / n) * (Math.floor(n / 2) + 0.5), 0, d / 2 + 0.05, 1.0, 2.1, 0.08, DOOR);
}

interface Placed {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** Build one house at (x, z), facing ry (0 = +z). Returns its footprint. */
function buildHouse(a: Acc, style: HouseStyle, x: number, z: number, ry: number, r: () => number, big = 1): Placed & { h: number; doorX: number; doorZ: number } {
  let w = (8 + r() * 4) * big;
  let d = (7 + r() * 3) * big;
  let floors = 1 + (r() < 0.45 ? 1 : 0);
  let floorH = 3;
  if (style === 'hut') {
    w = d = 4.5 + r() * 1.5;
    floors = 1;
    floorH = 2.4;
  }
  if (style === 'southasia') floors = 1 + Math.floor(r() * 3);
  if (style === 'cabin') floors = 1;
  const halfX = Math.abs(Math.cos(ry)) > 0.5 ? w / 2 : d / 2;
  const halfZ = Math.abs(Math.cos(ry)) > 0.5 ? d / 2 : w / 2;
  // sit on the lowest corner, foundation sunk into the slope
  const by = Math.min(
    groundHeightAt(x - halfX, z - halfZ),
    groundHeightAt(x + halfX, z - halfZ),
    groundHeightAt(x - halfX, z + halfZ),
    groundHeightAt(x + halfX, z + halfZ),
  );
  const top = Math.max(
    groundHeightAt(x - halfX, z - halfZ),
    groundHeightAt(x + halfX, z - halfZ),
    groundHeightAt(x - halfX, z + halfZ),
    groundHeightAt(x + halfX, z + halfZ),
  );
  const base = top + 0.25;
  const wallH = floors * floorH;
  const foundation = 0x8a8278;
  a.add(T_BOX, x, by - 0.6, z, w + 0.3, base - by + 0.6, d + 0.3, ry, foundation);
  let roofTop = base + wallH;
  const c = Math.cos(ry);
  const s = Math.sin(ry);
  switch (style) {
    case 'cottage': {
      const wall = pick(r, [0xf1ece1, 0xe8dcc0, 0xd9c7a8, 0xb5654a, 0xece4d4, 0xa75b42, 0xe6e0d0]);
      const roof = pick(r, [0x7a2e1e, 0x3b3f45, 0x8a3b26, 0x4a4f57, 0x6b2a1b]);
      a.add(T_BOX, x, base, z, w, wallH, d, ry, wall);
      const rh = w * 0.55;
      a.add(T_GABLE, x, base + wallH, z, d + 0.8, rh, w + 0.6, ry + Math.PI / 2, roof);
      a.add(T_BOX, x + s * 0 + c * (w * 0.28), base + wallH + rh * 0.4, z - s * (w * 0.28), 0.7, rh * 0.85, 0.7, ry, 0x8a4a35);
      addWindows(a, x, base, z, w, d, floors, floorH, ry, 0xf4f4f0);
      roofTop += rh;
      break;
    }
    case 'farmhouse': {
      const wall = pick(r, [0xf4f1ea, 0xcfd8dc, 0xe9dfc4, 0x9fb3c8, 0xd8c8a8, 0x8fa58c]);
      a.add(T_BOX, x, base, z, w, wallH, d, ry, wall);
      const rh = w * 0.4;
      a.add(T_GABLE, x, base + wallH, z, d + 0.8, rh, w + 0.8, ry + Math.PI / 2, 0x4b4f54);
      // porch along the front
      const pz = d / 2 + 1.2;
      a.add(T_BOX, x + s * pz, base - 0.15, z + c * pz, w * 0.9, 0.2, 2.4, ry, 0xb8a588);
      a.add(T_BOX, x + s * pz, base + 2.6, z + c * pz, w * 0.95, 0.15, 2.6, ry, 0x5a5f66);
      for (const k of [-0.42, 0, 0.42]) {
        a.add(T_CYL, x + c * (w * k) + s * (pz + 1.0), base, z - s * (w * k) + c * (pz + 1.0), 0.09, 2.6, 0.09, 0, 0xf4f4f0);
      }
      addWindows(a, x, base, z, w, d, floors, floorH, ry, 0xffffff);
      roofTop += rh;
      break;
    }
    case 'flat': {
      const wall = pick(r, [0xe7d3ad, 0xd9c19a, 0xf0e6d2, 0xcfb48a, 0xf3efe6]);
      a.add(T_BOX, x, base, z, w, wallH, d, ry, wall);
      a.add(T_BOX, x, base + wallH, z, w + 0.2, 0.6, d + 0.2, ry, wall, 0, 0, 0.94);
      if (r() < 0.25) a.add(T_DOME, x, base + wallH, z, w * 0.22, w * 0.22, w * 0.22, 0, r() < 0.5 ? 0xf8f8f4 : 0x3b82c4);
      addWindows(a, x, base, z, w, d, floors, floorH, ry, wall);
      if (r() < 0.5) a.add(T_CYL, x - c * w * 0.3, base + wallH + 0.6, z + s * w * 0.3, 0.5, 0.9, 0.5, 0, 0x7a7a7a);
      break;
    }
    case 'tinroof': {
      const wall = pick(r, [0xe8dcc8, 0xd6c3a5, 0xc96f4a, 0xf2efe8, 0x9cb8a6, 0xe0b98a, 0xa8c8e0]);
      const roof = pick(r, [0x8e9499, 0x9a5a3a, 0x5a7088, 0x7b8086, 0x8c4a32]);
      a.add(T_BOX, x, base, z, w, wallH, d, ry, wall);
      a.add(T_GABLE, x, base + wallH, z, d + 1.2, 1.1, w + 1.2, ry + Math.PI / 2, roof);
      addWindows(a, x, base, z, w, d, floors, floorH, ry, 0x5a4a3a);
      roofTop += 1.1;
      break;
    }
    case 'hut': {
      const wall = pick(r, [0xa86b42, 0x9c5f38, 0xb87a4f, 0xc49a6c]);
      a.add(T_CYL_HI, x, base, z, w / 2, wallH, w / 2, 0, wall);
      a.add(T_CONE_HI, x, base + wallH - 0.15, z, w / 2 + 0.7, w * 0.62, w / 2 + 0.7, 0, 0xc9a45c);
      a.add(T_BOX, x + s * (w / 2), base, z + c * (w / 2), 0.9, 1.8, 0.2, ry, 0x2a1d12);
      roofTop += w * 0.62;
      break;
    }
    case 'southasia': {
      const wall = pick(r, [0xf5d0a9, 0xbfe3c0, 0xa9d1f5, 0xf5a9c4, 0xf1e7b5, 0xe8e2d6, 0xf0c27a]);
      a.add(T_BOX, x, base, z, w, wallH, d, ry, wall);
      a.add(T_BOX, x, base + wallH, z, w + 0.15, 0.9, d + 0.15, ry, wall, 0, 0, 0.92);
      for (let f = 1; f < floors; f++) {
        a.add(T_BOX, x + s * (d / 2 + 0.6), base + f * floorH - 0.1, z + c * (d / 2 + 0.6), w * 0.7, 0.15, 1.2, ry, 0xd8d2c6);
      }
      a.add(T_CYL, x + c * w * 0.25, base + wallH + 0.9, z - s * w * 0.25, 0.6, 1.1, 0.6, 0, 0x1a1a1a);
      addWindows(a, x, base, z, w, d, floors, floorH, ry, 0x6b5a4a);
      break;
    }
    case 'eastasia': {
      const wall = pick(r, [0xf3f0e8, 0xe8e2d4, 0xd9d2c2, 0xc9b8a0]);
      a.add(T_BOX, x, base, z, w, wallH, d, ry, wall);
      a.add(T_BOX, x, base + wallH - 0.4, z, w + 1.6, 0.25, d + 1.6, ry, 0x3b4450);
      a.add(T_PYR, x, base + wallH - 0.2, z, w + 1.2, w * 0.36, d + 1.2, ry, pick(r, [0x3b4450, 0x2f3540, 0x4a3a32, 0x344a5a]));
      addWindows(a, x, base, z, w, d, floors, floorH, ry, 0x6b4a32);
      roofTop += w * 0.36;
      break;
    }
    case 'stilt': {
      const lift = 1.8;
      for (const lx of [-0.42, 0.42]) {
        for (const lz of [-0.42, 0.42]) {
          a.add(T_CYL, x + c * (lx * w) + s * (lz * d), by - 0.3, z - s * (lx * w) + c * (lz * d), 0.14, base - by + lift + 0.3, 0.14, 0, 0x5a4030);
        }
      }
      const wall = pick(r, [0x8a6a48, 0x9c7b55, 0xb08a5e, 0x6e8a6a]);
      a.add(T_BOX, x, base + lift, z, w, 2.8, d, ry, wall);
      a.add(T_GABLE, x, base + lift + 2.8, z, d + 1.4, w * 0.45, w + 1.4, ry + Math.PI / 2, pick(r, [0x9a5a3a, 0xc9a45c, 0x7b8086]));
      addWindows(a, x, base + lift, z, w, d, 1, 2.8, ry, 0x5a4030);
      roofTop += lift + w * 0.45;
      break;
    }
    case 'hacienda': {
      const wall = pick(r, [0xf3c13a, 0x2bb3a6, 0xe05a47, 0x6c8ae4, 0xf4f0e6, 0xf08ab0, 0x8ac46c]);
      a.add(T_BOX, x, base, z, w, wallH, d, ry, wall);
      a.add(T_GABLE, x, base + wallH, z, d + 0.6, 1.4, w + 0.6, ry + Math.PI / 2, 0xb5532e);
      addWindows(a, x, base, z, w, d, floors, floorH, ry, 0xf4f0e6);
      roofTop += 1.4;
      break;
    }
    case 'weatherboard': {
      const wall = pick(r, [0xf4f1ea, 0xe9e1cc, 0xcfdccf, 0xdcd3c2]);
      a.add(T_BOX, x, base, z, w, wallH, d, ry, wall);
      a.add(T_PYR, x, base + wallH, z, w + 1.4, w * 0.3, d + 1.4, ry, pick(r, [0xa33a2a, 0x3f6b4a, 0x7b8086, 0x2f4a6a]));
      const pz = d / 2 + 1.3;
      a.add(T_BOX, x + s * pz, base + 2.6, z + c * pz, w, 0.12, 2.6, ry, 0x9aa0a6);
      addWindows(a, x, base, z, w, d, floors, floorH, ry, 0xffffff);
      roofTop += w * 0.3;
      break;
    }
    case 'cabin': {
      const wall = pick(r, [0x6b4a2f, 0x8b2a1e, 0x7a5a3a, 0x9c3a26, 0xc9b28a]);
      a.add(T_BOX, x, base, z, w, wallH, d, ry, wall);
      const rh = w * 0.6;
      a.add(T_GABLE, x, base + wallH, z, d + 0.8, rh, w + 0.8, ry + Math.PI / 2, 0x2a2a2a);
      a.add(T_BOX, x + c * (w * 0.25), base + wallH + rh * 0.3, z - s * (w * 0.25), 0.6, rh, 0.6, ry, 0x6a6a6a);
      addWindows(a, x, base, z, w, d, 1, floorH, ry, 0xf4f4f0);
      roofTop += rh;
      break;
    }
  }
  // Outside the front door, which addWindows puts in the middle bay
  const bays = Math.max(1, Math.floor(w / 3.2));
  const along = style === 'hut' ? 0 : -w / 2 + (w / bays) * (Math.floor(bays / 2) + 0.5);
  const doorX = x + c * along + s * (d / 2 + 1.1);
  const doorZ = z - s * along + c * (d / 2 + 1.1);
  return { minX: x - halfX, maxX: x + halfX, minZ: z - halfZ, maxZ: z + halfZ, h: roofTop - base, doorX, doorZ };
}

/** Doors, cornices, shopfronts, balconies and roofs that turn a plain block into a street building. */
function dressBlock(a: Acc, culture: CityCulture, x: number, z: number, hw: number, hd: number, g: number, h: number, wall: number, roof: number, shop: boolean, r: () => number) {
  const trim = new THREE.Color(wall).lerp(new THREE.Color(0xffffff), 0.4).getHex();
  const dark = new THREE.Color(wall).multiplyScalar(0.62).getHex();
  const w = hw * 2;
  const d = hd * 2;
  // pavement apron round the building
  a.add(T_BOX, x, g - 0.4, z, w + 4, 0.48, d + 4, 0, 0xa8a49b);
  a.add(T_BOX, x, g + 3.1, z, w + 0.4, 0.3, d + 0.4, 0, trim);
  a.add(T_BOX, x, g + h - 0.35, z, w + 0.7, 0.45, d + 0.7, 0, trim);
  // ground floor in a darker plaster or glazed shopfronts, with a door on every side
  a.add(T_BOX, x, g - 0.3, z, w + 0.12, 3.4, d + 0.12, 0, shop ? 0x3a3f45 : dark);
  const awn = [0xb91c1c, 0x15803d, 0x1d4ed8, 0xca8a04, 0x0f766e][Math.floor(r() * 5)];
  for (let side = 0; side < 4; side++) {
    const alongX = side < 2;
    const sg = side % 2 ? -1 : 1;
    const span = alongX ? w : d;
    const face = alongX ? hd : hw;
    const put = (al: number, y: number, out: number, sw: number, sh: number, t: number, col: number) =>
      a.add(T_BOX, alongX ? x + al : x + sg * (face + out), g + y, alongX ? z + sg * (face + out) : z + al, alongX ? sw : t, sh, alongX ? t : sw, 0, col);
    put(0, 0.05, 0.1, 1.9, 2.6, 0.12, trim);
    put(0, 0.05, 0.16, 1.5, 2.35, 0.1, shop ? 0x5d7284 : DOOR);
    put(0, 2.75, 0.6, 2.6, 0.12, 1.2, dark);
    const n = Math.max(2, Math.floor(span / 3.6));
    for (let i = 0; i < n; i++) {
      const al = -span / 2 + (span / n) * (i + 0.5);
      if (Math.abs(al) < 1.9) continue;
      put(al, shop ? 0.4 : 1, 0.09, shop ? 2.7 : 1.5, shop ? 2 : 1.5, 0.08, shop ? 0x6f8798 : WIN);
      if (shop) put(al, 2.5, 0.55, 2.9, 0.12, 1.1, awn);
      // balconies above
      if (culture !== 'north-america' && r() < 0.5) {
        for (let y = 6.1; y < h - 2; y += culture === 'europe' ? 6 : 3) {
          put(al, y, 0.5, 2.6, 0.12, 1, trim);
          put(al, y + 0.12, 0.97, 2.6, 0.8, 0.06, culture === 'europe' ? 0x2a2d31 : trim);
        }
      }
    }
  }
  if (culture === 'europe' || culture === 'latin-america') {
    a.add(T_PYR, x, g + h + 0.05, z, w + 0.9, culture === 'europe' ? 4.4 : 2.4, d + 0.9, 0, roof);
    if (culture === 'europe') a.add(T_BOX, x + hw * 0.45, g + h, z, 1.6, 3.6, 0.7, 0, 0x9a6a50);
  } else {
    a.add(T_BOX, x, g + h, z + hd, w + 0.4, 0.8, 0.3, 0, trim);
    a.add(T_BOX, x, g + h, z - hd, w + 0.4, 0.8, 0.3, 0, trim);
    a.add(T_BOX, x + hw, g + h, z, 0.3, 0.8, d, 0, trim);
    a.add(T_BOX, x - hw, g + h, z, 0.3, 0.8, d, 0, trim);
  }
}

/** A landmark for the middle of a village: church, mosque, pagoda or temple. */
function buildVillageCentre(a: Acc, culture: CityCulture, x: number, z: number, lat: number): Placed & { h: number } {
  // stand it on the lowest corner's level with a plinth down the slope
  const hs = [[-6, -6], [6, 6], [-6, 6], [6, -6], [0, 0]].map(([a, b]) => groundHeightAt(x + a, z + b));
  const g = (Math.min(...hs) + groundHeightAt(x, z)) / 2;
  a.add(T_BOX, x, Math.min(...hs) - 0.8, z, 13, g - Math.min(...hs) + 0.86, 13, 0, 0x9c968a);
  const muslim = culture === 'north-africa' || culture === 'middle-east' || (culture === 'west-africa' && lat > 9) || (culture === 'southeast-asia' && lat < 6);
  if (muslim) {
    a.add(T_BOX, x, g - 0.5, z, 12, 7.5, 12, 0, 0xf1e7d0);
    a.add(T_DOME, x, g + 7, z, 4.6, 4.6, 4.6, 0, 0x3c8a6e);
    a.add(T_CYL_HI, x + 7.5, g - 0.5, z - 5, 1.1, 18, 1.1, 0, 0xf1e7d0);
    a.add(T_CONE_HI, x + 7.5, g + 17.5, z - 5, 1.3, 2.8, 1.3, 0, 0x3c8a6e);
    return { minX: x - 6, maxX: x + 8.6, minZ: z - 6.1, maxZ: z + 6, h: 18 };
  }
  if (culture === 'east-asia' || culture === 'southeast-asia') {
    let y = g;
    for (let k = 0; k < 4; k++) {
      const s = 9 - k * 1.8;
      a.add(T_BOX, x, y, z, s, 3, s, 0, 0xb8382a);
      a.add(T_PYR, x, y + 2.8, z, s + 3, 1.6, s + 3, 0, 0x2f3540);
      y += 3.6;
    }
    a.add(T_CONE, x, y + 0.4, z, 0.4, 3, 0.4, 0, 0xd4a72c);
    return { minX: x - 4.5, maxX: x + 4.5, minZ: z - 4.5, maxZ: z + 4.5, h: y - g };
  }
  if (culture === 'south-asia') {
    a.add(T_BOX, x, g, z, 10, 5, 10, 0, 0xf2d6a2);
    let y = g + 5;
    for (let k = 0; k < 5; k++) {
      const s = 7 - k * 1.2;
      a.add(T_BOX, x, y, z, s, 2.4, s, 0, k % 2 ? 0xe8a24a : 0xf2d6a2);
      y += 2.4;
    }
    a.add(T_CONE, x, y, z, 0.8, 2.5, 0.8, 0, 0xd4a72c);
    return { minX: x - 5, maxX: x + 5, minZ: z - 5, maxZ: z + 5, h: y - g };
  }
  // church with a steeple
  const stone = culture === 'europe' ? 0xd8cfbd : 0xf4f1ea;
  a.add(T_BOX, x, g - 0.5, z, 9, 8, 18, 0, stone);
  a.add(T_GABLE, x, g + 7.5, z, 18.6, 4.5, 9.6, Math.PI / 2, 0x4a4f57);
  a.add(T_BOX, x, g - 0.5, z + 10, 4.2, 15, 4.2, 0, stone);
  a.add(T_PYR, x, g + 14.5, z + 10, 4.6, 8, 4.6, 0, 0x3b3f45);
  a.add(T_BOX, x, g + 10, z + 12.15, 1.4, 1.4, 0.1, 0, 0xf4f4f0);
  return { minX: x - 4.5, maxX: x + 4.5, minZ: z - 9, maxZ: z + 12.1, h: 22 };
}

// --------------------------------------------------------------- trees and plants

type TreeKind = 'grass' | 'reed' | 'conifer' | 'broadleaf' | 'birch' | 'jungle' | 'palm' | 'acacia' | 'baobab' | 'saguaro' | 'cypress' | 'olive' | 'shrub' | 'rock' | 'fern' | 'banana' | 'deadshrub';

function addTree(a: Acc, lf: LeafAcc, kind: TreeKind, x: number, z: number, r: () => number, sc: number) {
  const g = groundHeightAt(x, z) - 0.15;
  const rot = r() * Math.PI * 2;
  const tint = 0.85 + r() * 0.3;
  switch (kind) {
    case 'conifer': {
      const h = (9 + r() * 10) * sc;
      const w = h * (0.42 + r() * 0.1);
      a.add(T_CYL, x, g, z, 0.018 * h, h * 0.5, 0.018 * h, 0, 0x4a3322);
      const col = pick(r, [0x44703f, 0x3a633c, 0x4c7845, 0x345c42]);
      for (let k = 0; k < 3; k++) lf.stand('conifer', x, g + h * 0.05, z, w, h, rot + (k * Math.PI) / 3, col, tint);
      // drooping skirts seen from above
      for (let k = 0; k < 2; k++) lf.card('fine', x, g + h * (0.3 + k * 0.27), z, w * (0.85 - k * 0.32), w * (0.85 - k * 0.32), rot + k, Math.PI / 2, 0, 1, 0, col, tint * 0.8);
      return;
    }
    case 'broadleaf': {
      const h = (7 + r() * 8) * sc;
      const lean = (r() - 0.5) * 0.12;
      a.add(T_CYL, x, g, z, 0.034 * h, h * 0.5, 0.034 * h, 0, 0x5a4636, 0, lean);
      for (let k = 0; k < 3; k++) a.add(T_CYL, x, g + h * (0.34 + k * 0.04), z, 0.015 * h, h * 0.36, 0.015 * h, rot + k * 2.1, 0x54412f, 0.7, 0);
      const col = pick(r, [0x5f9440, 0x54863c, 0x6fa049, 0x4a7a36, 0x7c9c48]);
      const cw = h * (0.34 + r() * 0.08);
      lf.crown('broad', x, g + h * 0.7, z, cw, h * 0.3, cw, 15, cw * 1.25, col, tint, r);
      return;
    }
    case 'birch': {
      const h = (8 + r() * 6) * sc;
      a.add(T_CYL, x, g, z, 0.13 * sc, h * 0.85, 0.13 * sc, 0, 0xe8e4da);
      for (let k = 0; k < 4; k++) a.add(T_CYL, x, g + h * (0.12 + k * 0.14), z, 0.135 * sc, 0.12, 0.135 * sc, 0, 0x33302c);
      lf.crown('fine', x, g + h * 0.66, z, h * 0.17, h * 0.34, h * 0.17, 11, h * 0.26, 0xa3c763, tint, r);
      return;
    }
    case 'jungle': {
      const h = (18 + r() * 17) * sc;
      const tw = 0.02 * h;
      a.add(T_CYL, x, g, z, tw, h * 0.86, tw, 0, 0x7a6a56);
      // buttress roots
      for (let k = 0; k < 4; k++) a.add(T_CONE, x + Math.sin(rot + k * 1.57) * tw * 1.3, g, z + Math.cos(rot + k * 1.57) * tw * 1.3, tw * 0.9, h * 0.13, tw * 0.5, rot + k * 1.57, 0x6b5b48);
      const col = pick(r, [0x4f9446, 0x3f8440, 0x5ca24a, 0x35783f]);
      const cw = h * 0.27;
      lf.crown('jungle', x, g + h * 0.88, z, cw, h * 0.13, cw, 20, cw * 0.95, col, tint, r);
      lf.crown('jungle', x + Math.sin(rot) * cw * 0.6, g + h * 0.62, z + Math.cos(rot) * cw * 0.6, cw * 0.5, h * 0.08, cw * 0.5, 6, cw * 0.8, col, tint * 0.85, r);
      // lianas and climbing leaves
      for (let k = 0; k < 2; k++) a.add(T_CYL, x + Math.sin(rot + k * 2.4) * cw * 0.5, g + h * 0.3, z + Math.cos(rot + k * 2.4) * cw * 0.5, 0.05, h * 0.55, 0.05, 0, 0x3f5a2a);
      for (let k = 0; k < 2; k++) lf.stand('jungle', x, g + h * (0.08 + k * 0.2), z, tw * 5, h * 0.18, rot + k * 1.6, 0x4a8a3a, tint * 0.8);
      return;
    }
    case 'palm': {
      const h = (8 + r() * 6) * sc;
      const lean = (r() - 0.5) * 0.4;
      const segs = 4;
      let px = x;
      let py = g;
      for (let k = 0; k < segs; k++) {
        const len = h / segs;
        a.add(T_CYL, px, py, z, 0.2 * sc, len + 0.1, 0.2 * sc, 0, 0x8b7355, 0, lean * (k + 1) * 0.3);
        px -= Math.sin(lean * (k + 1) * 0.3) * len;
        py += Math.cos(lean * (k + 1) * 0.3) * len;
      }
      for (let k = 0; k < 13; k++) {
        const ang = rot + k * 2.4;
        const droop = 0.75 + (k / 13) * 1.15; // young fronds stand, old ones hang
        const len = 3.6 * sc;
        lf.card('frond', px + Math.sin(ang) * Math.sin(droop) * len * 0.48, py + Math.cos(droop) * len * 0.48, z + Math.cos(ang) * Math.sin(droop) * len * 0.48, 1.9 * sc, len, ang, droop, Math.sin(ang) * 0.5, 1, Math.cos(ang) * 0.5, 0x86b04e, tint * (1.1 - k * 0.025));
      }
      a.add(T_BLOB, px, py - 0.4, z, 0.45, 0.45, 0.45, 0, 0x5a4a2a);
      return;
    }
    case 'banana': {
      const h = 2.4 + r() * 1.6;
      a.add(T_CYL, x, g, z, 0.16, h, 0.16, 0, 0x7f9a4a);
      for (let k = 0; k < 7; k++) {
        const ang = rot + (k / 7) * Math.PI * 2;
        lf.card('banana', x + Math.sin(ang) * 0.95, g + h + 0.55, z + Math.cos(ang) * 0.95, 1.5, 2.7, ang, 0.85, Math.sin(ang) * 0.4, 1, Math.cos(ang) * 0.4, 0x7fbf4a, tint);
      }
      return;
    }
    case 'fern': {
      for (let k = 0; k < 3; k++) lf.stand('fern', x, g, z, 2.6 * sc, 1.7 * sc, rot + (k * Math.PI) / 3, 0x5fa04a, tint);
      return;
    }
    case 'acacia': {
      const h = (5.5 + r() * 4) * sc;
      a.add(T_CYL, x, g, z, 0.17 * sc, h * 0.55, 0.17 * sc, 0, 0x5b4636, 0, 0.12);
      for (let k = 0; k < 4; k++) a.add(T_CYL, x, g + h * 0.42, z, 0.09 * sc, h * 0.52, 0.09 * sc, rot + k * 1.57, 0x5b4636, 0.75, 0);
      // flat umbrella crown
      for (let k = 0; k < 9; k++) {
        const ang = k * 2.4 + rot;
        const d = Math.sqrt(k / 9) * h * 0.55;
        lf.card('fine', x + Math.sin(ang) * d, g + h * (0.92 - (k % 3) * 0.035), z + Math.cos(ang) * d, h * 0.62, h * 0.62, ang, Math.PI / 2 - 0.15 + (r() - 0.5) * 0.25, Math.sin(ang) * 0.3, 1, Math.cos(ang) * 0.3, 0x93a653, tint);
        if (k % 2) lf.card('fine', x + Math.sin(ang) * d, g + h * 0.88, z + Math.cos(ang) * d, h * 0.55, h * 0.2, ang, 0, Math.sin(ang), 0.6, Math.cos(ang), 0x86994a, tint * 0.85);
      }
      return;
    }
    case 'baobab': {
      const h = (9 + r() * 4) * sc;
      a.add(T_CYL, x, g, z, 1.6 * sc, h * 0.7, 1.6 * sc, 0, 0x8b7765);
      for (let k = 0; k < 5; k++) {
        const ang = rot + (k / 5) * Math.PI * 2;
        a.add(T_CYL, x, g + h * 0.66, z, 0.22, h * 0.35, 0.22, ang, 0x7d6a58, 0.7, 0);
        lf.crown('fine', x + Math.sin(ang) * h * 0.3, g + h * 0.97, z + Math.cos(ang) * h * 0.3, 1.7, 0.9, 1.7, 4, 2.4, 0x93ad55, tint, r);
      }
      return;
    }
    case 'saguaro': {
      const h = (5 + r() * 5) * sc;
      a.add(T_CYL, x, g, z, 0.32, h, 0.32, 0, 0x4f7a3a);
      a.add(T_BLOB, x, g + h, z, 0.32, 0.3, 0.32, 0, 0x4f7a3a);
      for (const sd of [-1, 1]) {
        if (r() < 0.25) continue;
        const ay = g + h * (0.35 + r() * 0.25);
        a.add(T_CYL, x + sd * 0.55, ay - 0.1, z, 0.22, 0.25, 0.22, 0, 0x4f7a3a, 0, sd * 1.4);
        a.add(T_CYL, x + sd * 0.85, ay, z, 0.22, h * 0.35, 0.22, 0, 0x4f7a3a);
      }
      return;
    }
    case 'cypress': {
      const h = (9 + r() * 6) * sc;
      a.add(T_CYL, x, g, z, 0.16, 1.4, 0.16, 0, 0x4a3322);
      lf.crown('fine', x, g + h * 0.54, z, 1.0 * sc, h * 0.55, 1.0 * sc, 14, h * 0.24, 0x4f7348, tint, r);
      return;
    }
    case 'olive': {
      const h = (3.8 + r() * 2.4) * sc;
      a.add(T_CYL, x, g, z, 0.22, h * 0.55, 0.22, 0, 0x6b5a46, 0, 0.2);
      a.add(T_CYL, x, g + h * 0.25, z, 0.12, h * 0.45, 0.12, rot, 0x6b5a46, 0.6, 0);
      lf.crown('fine', x, g + h * 0.72, z, h * 0.42, h * 0.3, h * 0.42, 10, h * 0.55, 0xa3ae7c, tint, r);
      return;
    }
    case 'shrub': {
      const s = (1 + r() * 1.3) * sc;
      const col = pick(r, [0x6a8442, 0x788f4c, 0x5a7a3c]);
      for (let k = 0; k < 3; k++) lf.stand(k === 2 ? 'broad' : 'fine', x, g - s * 0.25, z, s * 2.1, s * 1.7, rot + (k * Math.PI) / 3, col, tint);
      return;
    }
    case 'deadshrub': {
      const s = (0.7 + r() * 0.9) * sc;
      for (let k = 0; k < 2; k++) lf.stand('twigs', x, g, z, s * 1.9, s * 1.5, rot + (k * Math.PI) / 2, pick(r, [0xb5ab78, 0xc0a878, 0x9f9064]), tint);
      return;
    }
    case 'grass': {
      const s = (0.7 + r() * 0.8) * sc;
      for (let k = 0; k < 2; k++) lf.stand('fern', x, g + 0.05, z, s * 1.7, s, rot + (k * Math.PI) / 2, pick(r, [0xb7b465, 0xa3b45c, 0xc4b672]), tint);
      return;
    }
    case 'reed': {
      for (let k = 0; k < 2; k++) lf.stand('fern', x, g, z, 1.8, 2.4 + r(), rot + (k * Math.PI) / 2, 0x9aa862, tint);
      return;
    }
    case 'rock': {
      const s = (0.8 + r() * 2.2) * sc;
      a.add(T_BLOB, x, g + s * 0.25, z, s * 1.2, s * 0.7, s, rot, pick(r, [0x8a8580, 0x7a746c, 0x9a8f80]), r(), 0, tint);
      return;
    }
  }
}

interface BiomeFlora {
  density: number; // candidates per cell
  forest: number; // 0..1 how patchy (1 = continuous)
  kinds: Array<[TreeKind, number]>;
}

function floraFor(biome: Biome, lat: number, lon: number, coastal: boolean): BiomeFlora {
  const tropical = Math.abs(lat) < 23;
  switch (biome) {
    case 'rainforest':
      return { density: 430, forest: 0.97, kinds: [['jungle', 5], ['palm', coastal ? 3 : 1.2], ['banana', 1.6], ['fern', 5], ['broadleaf', 3]] };
    case 'boreal':
      return { density: 380, forest: 0.8, kinds: [['conifer', 9], ['birch', 2], ['shrub', 1], ['rock', 0.4]] };
    case 'temperate':
      return { density: 300, forest: 0.55, kinds: [['broadleaf', 6], ['conifer', 2], ['birch', 1.2], ['shrub', 2], ['fern', 1]] };
    case 'mediterranean':
      return { density: 150, forest: 0.45, kinds: [['olive', 4], ['cypress', 2.5], ['shrub', 4], ['conifer', 1.5], ['rock', 0.8], ['grass', 3]] };
    case 'savanna':
      if (lon > -20 && lon < 52) return { density: 170, forest: 0.62, kinds: [['acacia', 5], ['baobab', 0.6], ['shrub', 3], ['rock', 0.5], ['grass', 12]] };
      return { density: 160, forest: 0.6, kinds: [['acacia', 3], ['palm', tropical ? 1.6 : 0], ['shrub', 4], ['broadleaf', 2], ['grass', 9]] };
    case 'steppe':
      return { density: 110, forest: 0.5, kinds: [['shrub', 2], ['deadshrub', 2], ['broadleaf', 0.6], ['rock', 0.7], ['grass', 12]] };
    case 'desert':
      if (lon < -100 && lat > 20) return { density: 55, forest: 0.6, kinds: [['saguaro', 3], ['deadshrub', 6], ['rock', 2], ['grass', 2]] };
      return { density: 22, forest: 0.4, kinds: [['deadshrub', 5], ['rock', 3], ['palm', 0.4]] };
    case 'redDesert':
      return { density: 60, forest: 0.6, kinds: [['deadshrub', 5], ['acacia', 0.8], ['rock', 1.5], ['grass', 6]] };
    case 'tundra':
      return { density: 70, forest: 0.6, kinds: [['shrub', 3], ['rock', 2], ['conifer', 0.7], ['grass', 6]] };
    default:
      return { density: 0, forest: 0, kinds: [] };
  }
}

function pickWeighted<T>(r: () => number, items: Array<[T, number]>): T {
  let total = 0;
  for (const [, w] of items) total += w;
  let t = r() * total;
  for (const [k, w] of items) {
    t -= w;
    if (t <= 0) return k;
  }
  return items[0][0];
}

// --------------------------------------------------------------- the streaming system

export interface PedSpot {
  x: number;
  z: number;
  dir: number;
}

interface LoadedCell {
  key: string;
  meshes: THREE.Mesh[];
  buildings: BuildingCollider[];
  props: PropCollider[];
  spots: PedSpot[];
  cx: number;
  cz: number;
  settled: boolean;
}

function nearestCity(x: number, z: number) {
  let best = Infinity;
  let city = WORLD_CITIES[0];
  for (const c of WORLD_CITIES) {
    const d = Math.max(Math.abs(c.x - x), Math.abs(c.z - z));
    if (d < best) {
      best = d;
      city = c;
    }
  }
  return { city, dist: best };
}

export class Countryside {
  readonly group = new THREE.Group();
  readonly wildlife: WildlifeSystem;
  private cells = new Map<string, LoadedCell>();
  private buildMat: THREE.MeshStandardMaterial;
  private plantMat: THREE.MeshStandardMaterial;
  private groundMat: THREE.MeshStandardMaterial;
  private urbanMat: THREE.MeshStandardMaterial;
  private density: number;
  private lowEnd: boolean;
  private getIndex: () => SpatialIndex;

  constructor(getIndex: () => SpatialIndex, lowEnd: boolean, phone: boolean, facade?: { map: THREE.Texture; emissive?: THREE.Texture }) {
    this.getIndex = getIndex;
    this.lowEnd = lowEnd;
    this.density = lowEnd ? 0.5 : phone ? 0.75 : 1;
    this.group.name = 'countryside';
    this.buildMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.02 });
    this.plantMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true });
    this.groundMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.95,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.urbanMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: facade?.map ?? null,
      emissiveMap: facade?.emissive ?? null,
      emissive: facade?.emissive ? new THREE.Color(0xffd9a0) : new THREE.Color(0x000000),
      emissiveIntensity: 0,
      roughness: 0.78,
    });
    this.wildlife = new WildlifeSystem(lowEnd || phone);
    this.group.add(this.wildlife.group);
  }

  /** Window lights for the infill blocks (0 by day, ~1 at night). */
  setNightGlow(v: number) {
    this.urbanMat.emissiveIntensity = v;
  }

  /** Stream cells in and out around the focus. New cells are built a slice at a time, so driving never waits for them. */
  update(px: number, pz: number, active: boolean, now = false) {
    this.group.visible = active;
    if (!active) return;
    for (const [key, cell] of this.cells) {
      const mx = (cell.cx + 0.5) * CELL;
      const mz = (cell.cz + 0.5) * CELL;
      if (Math.max(Math.abs(mx - px), Math.abs(mz - pz)) > UNLOAD_R) this.unload(key);
    }
    if (!this.job && !this.pick(px, pz)) return;
    this.work(px, pz, now);
  }

  /** Take down what is far from a place, before anything new is put up there. */
  leave(px: number, pz: number) {
    this.job = null;
    for (const [key, cell] of this.cells) {
      if (Math.max(Math.abs((cell.cx + 0.5) * CELL - px), Math.abs((cell.cz + 0.5) * CELL - pz)) > UNLOAD_R) this.unload(key);
    }
  }

  /** The same as fill(), a small piece at a time. */
  *steps(px: number, pz: number): Generator<void> {
    this.update(px, pz, this.group.visible);
    while (this.job || this.pick(px, pz)) {
      while (this.job && !this.job.steps.next().done) yield;
      this.job = null;
      yield;
    }
  }

  /** Start on the nearest cell that is still missing. */
  private pick(px: number, pz: number): boolean {
    const ccx = Math.floor(px / CELL);
    const ccz = Math.floor(pz / CELL);
    const span = Math.ceil(LOAD_R / CELL);
    let bestKey: [number, number] | null = null;
    let bestD = Infinity;
    for (let dx = -span; dx <= span; dx++) {
      for (let dz = -span; dz <= span; dz++) {
        const cx = ccx + dx;
        const cz = ccz + dz;
        const key = `${cx},${cz}`;
        if (this.cells.has(key)) continue;
        const mx = (cx + 0.5) * CELL;
        const mz = (cz + 0.5) * CELL;
        const d = Math.max(Math.abs(mx - px), Math.abs(mz - pz));
        if (d > LOAD_R) continue;
        if (d < bestD) {
          bestD = d;
          bestKey = [cx, cz];
        }
      }
    }
    if (!bestKey) return false;
    this.job = { key: `${bestKey[0]},${bestKey[1]}`, cx: bestKey[0], cz: bestKey[1], steps: this.load(bestKey[0], bestKey[1]) };
    return true;
  }

  private job: { key: string; cx: number; cz: number; steps: Generator<void> } | null = null;
  private lastWork = 0;
  private work(px: number, pz: number, now: boolean) {
    const job = this.job!;
    const t0 = performance.now();
    // several simulation steps can share one frame: only the first does any building
    if (!now && t0 - this.lastWork < 7) return;
    const near = Math.max(Math.abs((job.cx + 0.5) * CELL - px), Math.abs((job.cz + 0.5) * CELL - pz)) < 260;
    const budget = near ? 6 : 2.2;
    while (now || performance.now() - t0 < budget) {
      if (job.steps.next().done) {
        this.job = null;
        break;
      }
    }
    this.lastWork = performance.now();
  }

  /** Build every missing cell around the focus right away (after teleports). */
  fill(px: number, pz: number) {
    for (let i = 0; i < 40; i++) {
      const before = this.cells.size;
      const busy = this.job !== null;
      this.update(px, pz, true, true);
      if (!busy && this.cells.size === before) break;
    }
  }

  clear() {
    for (const key of [...this.cells.keys()]) this.unload(key);
  }

  /** Places where people could be walking: village streets and front doors. */
  spotsNear(x: number, z: number, r: number): PedSpot[] {
    const out: PedSpot[] = [];
    for (const cell of this.cells.values()) {
      if (!cell.settled) continue;
      const mx = (cell.cx + 0.5) * CELL;
      const mz = (cell.cz + 0.5) * CELL;
      if (Math.abs(mx - x) > r + CELL || Math.abs(mz - z) > r + CELL) continue;
      for (const s of cell.spots) if ((s.x - x) ** 2 + (s.z - z) ** 2 < r * r) out.push(s);
    }
    return out;
  }

  private unload(key: string) {
    if (this.job?.key === key) this.job = null;
    const cell = this.cells.get(key);
    if (!cell) return;
    for (const m of cell.meshes) {
      m.removeFromParent();
      m.geometry.dispose();
    }
    removeCollidersFromIndex(this.getIndex(), cell.buildings, cell.props);
    this.wildlife.removeGroup(key);
    this.cells.delete(key);
  }

  private *load(cx: number, cz: number): Generator<void> {
    const key = `${cx},${cz}`;
    const x0 = cx * CELL;
    const z0 = cz * CELL;
    const mx = x0 + CELL / 2;
    const mz = z0 + CELL / 2;
    const cell: LoadedCell = { key, meshes: [], buildings: [], props: [], spots: [], cx, cz, settled: false };
    this.cells.set(key, cell);
    // The hand-built Ghana cores and open ocean get nothing
    if (toCoreSource(mx, mz) || (landFactorAt(mx, mz) < 0.3 && landFactorAt(x0, z0) < 0.3 && landFactorAt(x0 + CELL, z0 + CELL) < 0.3)) return;

    const r = rngFor(Math.floor(hash2(cx, cz) * 4294967295));
    const lat = 5.556 - mz / 2000;
    const lon = -0.197 + mx / 2000;
    const biome = biomeAt(lat, lon);
    const culture = nearestCityCulture(mx, mz);
    const { city, dist } = nearestCity(mx, mz);
    const coastal = landFactorAt(mx, mz) < 0.98;

    const build = new Acc();
    const plants = new Acc();
    const leaves = new LeafAcc();
    const ground = new Acc();
    const taken: Placed[] = [];

    const nearCities = WORLD_CITIES.filter((c) => Math.abs(c.x - mx) < 900 && Math.abs(c.z - mz) < 900);
    const nearAirfields = AIRPORT_SITES.filter((a) => Math.abs((a.x1 + a.x2) / 2 - mx) < 1000 && Math.abs((a.z1 + a.z2) / 2 - mz) < 1000);
    const okSpot = (x: number, z: number, pad: number, roadPad: number) => {
      if (landFactorAt(x, z) < 0.96) return false;
      if (toCoreSource(x, z)) return false;
      for (const c of nearCities) {
        if (Math.abs(c.x - x) < CITY_FOOTPRINT_HALF + pad && Math.abs(c.z - z) < CITY_FOOTPRINT_HALF + pad) return false;
      }
      for (const a of nearAirfields) {
        if (x > Math.min(a.x1, a.x2, a.deskX) - 70 - pad && x < Math.max(a.x1, a.x2, a.deskX) + 70 + pad && z > Math.min(a.z1, a.z2, a.deskZ) - 70 - pad && z < Math.max(a.z1, a.z2, a.deskZ) + 70 + pad) return false;
      }
      if (distanceToNearestRoadEdge(x, z) < roadPad) return false;
      if (reliefInfoAt(x, z).canyon > 0.05) return false;
      if (pad >= 2) {
        // nobody builds on a mountainside
        const e = Math.min(pad, 40) + 5;
        const a = groundHeightAt(x - e, z);
        const b = groundHeightAt(x + e, z);
        const c = groundHeightAt(x, z - e);
        const d = groundHeightAt(x, z + e);
        if (Math.max(a, b, c, d) - Math.min(a, b, c, d) > e * 0.55) return false;
      }
      for (const t of taken) if (x > t.minX - pad && x < t.maxX + pad && z > t.minZ - pad && z < t.maxZ + pad) return false;
      return true;
    };

    /** A lane along x or z that breaks off at city limits, airfields and the coast. */
    const lane = (xa: number, za: number, xb: number, zb: number, lift: number, col: number) => {
      const alongX = xb - xa > zb - za;
      const from = alongX ? xa : za;
      const to = alongX ? xb : zb;
      const clear = (v: number) => {
        const x = alongX ? v : (xa + xb) / 2;
        const z = alongX ? (za + zb) / 2 : v;
        if (landFactorAt(x, z) < 0.96 || toCoreSource(x, z)) return false;
        for (const c of nearCities) if (Math.abs(c.x - x) < CITY_FOOTPRINT_HALF && Math.abs(c.z - z) < CITY_FOOTPRINT_HALF) return false;
        for (const a of nearAirfields) {
          if (x > Math.min(a.x1, a.x2, a.deskX) - 60 && x < Math.max(a.x1, a.x2, a.deskX) + 60 && z > Math.min(a.z1, a.z2, a.deskZ) - 60 && z < Math.max(a.z1, a.z2, a.deskZ) + 60) return false;
        }
        return true;
      };
      let start = -1;
      for (let v = from; ; v = Math.min(to, v + 8)) {
        const ok = clear(v);
        if (ok && start < 0) start = v;
        if (start >= 0 && (!ok || v >= to) && v > start) {
          if (alongX) ground.drape(start, za, v, zb, 8, lift, () => col);
          else ground.drape(xa, start, xb, v, 8, lift, () => col);
        }
        if (!ok) start = -1;
        if (v >= to) break;
      }
    };

    // ---- inside a city: fill the empty lots with mid-rise blocks in the city's own style
    const urban = new Acc();
    const sat = ALL_SATELLITE_CITIES.find((c) => c.id === city.id);
    if (sat && dist < CITY_FOOTPRINT_HALF + 20) {
      const look = cityLookFor(sat);
      const pal = CULTURE_PALETTES[sat.culture ?? 'west-africa'];
      const walls = look.walls ?? pal.walls;
      const roofs = [0x6b7280, 0x57534e, 0x78716c, 0x52525b];
      const index = this.getIndex();
      const LOTW = 24;
      for (let lx = Math.ceil(x0 / LOTW) * LOTW; lx < x0 + CELL; lx += LOTW) {
        yield;
        for (let lz = Math.ceil(z0 / LOTW) * LOTW; lz < z0 + CELL; lz += LOTW) {
          if (Math.abs(lx - sat.x) > CITY_FOOTPRINT_HALF - 8 || Math.abs(lz - sat.z) > CITY_FOOTPRINT_HALF - 8) continue;
          const hr = rngFor(Math.floor(hash2(lx, lz, 53) * 4294967295));
          // Towns thin out towards the edge; cities stay dense
          const reach = Math.max(Math.abs(lx - sat.x), Math.abs(lz - sat.z)) / CITY_FOOTPRINT_HALF;
          if (hr() > (sat.isTown ? 1.05 - reach * 0.55 : Math.min(0.95, look.density + 0.2))) continue;
          const hw = 7 + hr() * 4;
          const hd = 7 + hr() * 4;
          const bx = lx + (hr() - 0.5) * 3;
          const bz = lz + (hr() - 0.5) * 3;
          if (!footprintClearOfRoads(bx, bz, hw, hd, 3)) continue;
          if (anyBuildingOverlaps(index, bx - hw, bx + hw, bz - hd, bz + hd, 3)) continue;
          let clash = false;
          for (const t of taken) if (bx - hw < t.maxX + 2 && bx + hw > t.minX - 2 && bz - hd < t.maxZ + 2 && bz + hd > t.minZ - 2) clash = true;
          if (clash) continue;
          // Low-rise neighbourhoods: detached houses with gardens instead of blocks
          if (hr() < (sat.isTown ? 0.35 + reach * 0.6 : look.towerChance < 0.12 ? reach * 0.45 : 0)) {
            const style = styleFor(culture, biome, false, hr);
            const placed = buildHouse(build, style, bx, bz, hr() < 0.5 ? 0 : Math.PI, hr, 1);
            if (footprintClearOfRoads((placed.minX + placed.maxX) / 2, (placed.minZ + placed.maxZ) / 2, (placed.maxX - placed.minX) / 2, (placed.maxZ - placed.minZ) / 2, 1.5)) {
              taken.push(placed);
              cell.buildings.push({ id: `cs-${key}-h${lx}_${lz}`, minX: placed.minX, maxX: placed.maxX, minZ: placed.minZ, maxZ: placed.maxZ, height: placed.h + 2, style: 'house', color: 0xffffff, accentColor: 0x333333, culture, doorX: placed.doorX, doorZ: placed.doorZ });
            }
            continue;
          }
          const centre = 1 - Math.min(1, Math.max(Math.abs(bx - sat.x), Math.abs(bz - sat.z)) / CITY_FOOTPRINT_HALF);
          const h = Math.round(look.mid[0] + hr() * (look.mid[1] - look.mid[0]) * (0.6 + centre * 0.6));
          const corners = [groundHeightAt(bx - hw, bz - hd), groundHeightAt(bx + hw, bz + hd), groundHeightAt(bx - hw, bz + hd), groundHeightAt(bx + hw, bz - hd), groundHeightAt(bx, bz)];
          const g = Math.min(...corners);
          const wall = walls[Math.floor(hr() * walls.length) % walls.length];
          urban.facadeBox(bx - hw, bz - hd, bx + hw, bz + hd, g - 1.2, g + h, wall, roofs[Math.floor(hr() * 4) % 4]);
          const groundShop = hr() < 0.35;
          const roofCol = look.roofs?.[Math.floor(hr() * look.roofs.length)] ?? pal.accents[Math.floor(hr() * pal.accents.length)];
          dressBlock(build, culture, bx, bz, hw, hd, g, h, wall, roofCol, groundShop, hr);
          // rooftop details: plant rooms, water tanks
          if (culture !== 'europe' && hr() < 0.6) build.add(T_BOX, bx + (hr() - 0.5) * hw, g + h, bz + (hr() - 0.5) * hd, 2.5 + hr() * 2, 1.6, 2 + hr() * 2, 0, 0x9ca3af);
          if (sat.culture === 'south-asia' || sat.culture === 'middle-east' || sat.culture === 'west-africa' || sat.culture === 'east-africa') {
            if (hr() < 0.5) build.add(T_CYL, bx - hw * 0.5, g + h, bz - hd * 0.4, 0.7, 1.4, 0.7, 0, 0x1f2937);
          }
          taken.push({ minX: bx - hw, maxX: bx + hw, minZ: bz - hd, maxZ: bz + hd });
          cell.buildings.push({ id: `cs-${key}-u${lx}_${lz}`, minX: bx - hw, maxX: bx + hw, minZ: bz - hd, maxZ: bz + hd, height: h, style: groundShop ? 'shops' : 'apartment', color: wall, accentColor: 0x333333, culture });
        }
      }
    }

    // ---- settlements: suburbs around cities, villages along the highways, lone farms
    let settleDensity = 0;
    let rural = true;
    if (dist < SUBURB_OUTER && dist > CITY_FOOTPRINT_HALF - CELL) {
      settleDensity = 0.9 * (1 - Math.max(0, dist - SUBURB_INNER) / (SUBURB_OUTER - SUBURB_INNER));
      rural = false;
    }
    const roadDist = distanceToNearestRoadEdge(mx, mz);
    let villageC: { x: number; z: number } | null = null;
    if (settleDensity < 0.2 && biome !== 'ice' && hash2(cx, cz, 7) < (roadDist < 220 ? 0.42 : 0.1)) {
      villageC = { x: x0 + 60 + r() * (CELL - 120), z: z0 + 60 + r() * (CELL - 120) };
    }
    const streetCol = rural ? (culture === 'west-africa' || culture === 'east-africa' || culture === 'southern-africa' ? 0x9c6a42 : 0x8a7a62) : 0x4a4d52;
    let houses = 0;
    const GRID = 56;
    const LOT = 17;
    if (settleDensity > 0.05 || villageC) {
      // east-west streets on a world grid so neighbouring cells line up
      for (let sz = Math.ceil(z0 / GRID) * GRID; sz < z0 + CELL; sz += GRID) {
        let minLot = Infinity;
        let maxLot = -Infinity;
        for (let lx = Math.ceil(x0 / LOT) * LOT; lx < x0 + CELL; lx += LOT) {
          yield;
          for (const side of [-1, 1]) {
            const hx = lx + (hash2(lx, sz, side) - 0.5) * 3;
            const hz = sz + side * 13;
            let p = settleDensity;
            if (villageC) {
              const vd = Math.hypot(hx - villageC.x, hz - villageC.z);
              p = Math.max(p, vd < 95 ? 0.85 * (1 - vd / 110) + 0.15 : 0);
            }
            if (hash2(lx, sz * 3 + side, 11) > p * this.density * 1.4) continue;
            if (!okSpot(hx, hz, 2.5, 9)) continue;
            const hr = rngFor(Math.floor(hash2(lx, sz, 19 + side) * 4294967295));
            const style = styleFor(culture, biome, rural, hr);
            const ry = side > 0 ? Math.PI : 0;
            const big = rural ? 1 : 1.05;
            const placed = buildHouse(build, style, hx, hz, ry, hr, big);
            taken.push(placed);
            houses++;
            cell.buildings.push({
              id: `cs-${key}-${houses}`,
              minX: placed.minX,
              maxX: placed.maxX,
              minZ: placed.minZ,
              maxZ: placed.maxZ,
              height: placed.h + 2,
              style: 'house',
              color: 0xffffff,
              accentColor: 0x333333,
              culture,
              doorX: placed.doorX,
              doorZ: placed.doorZ,
            });
            cell.spots.push({ x: placed.doorX, z: sz + side * 3.5, dir: Math.PI / 2 });
            minLot = Math.min(minLot, hx);
            maxLot = Math.max(maxLot, hx);
            // garden trees and a car-free yard
            if (hr() < 0.45) {
              const tx = hx + (hr() - 0.5) * 10;
              const tz = hz + side * 9;
              if (okSpot(tx, tz, 1, 6)) addTree(plants, leaves, biome === 'rainforest' || biome === 'savanna' ? (hr() < 0.5 ? 'palm' : 'broadleaf') : biome === 'boreal' ? 'conifer' : biome === 'mediterranean' ? 'olive' : biome === 'desert' ? 'palm' : 'broadleaf', tx, tz, hr, 0.8);
            }
            // household animals
            if (hr() < 0.2) {
              const pets = ['dog', 'dog', 'husky', 'blackLab', 'terrier', 'dalmatian', 'cat', 'gingerCat', 'blackCat', 'tortoise'] as const;
              this.wildlife.add(pets[Math.floor(hr() * pets.length) % pets.length], placed.doorX, placed.doorZ, key, { roam: 7 });
            }
            if (rural && hr() < 0.35) {
              const farm: Species = culture === 'south-asia' ? 'cow' : culture === 'middle-east' || culture === 'north-africa' ? 'goat' : hr() < 0.5 ? 'chicken' : 'goat';
              for (let k = 0; k < (farm === 'chicken' ? 4 : 2); k++) this.wildlife.add(farm, hx + (hr() - 0.5) * 12, hz + side * (10 + hr() * 4), key, { roam: 6 });
            }
          }
        }
        if (maxLot > minLot) {
          // the street itself, draped over the hills
          const xa = Math.max(x0, minLot - 12);
          const xb = Math.min(x0 + CELL, maxLot + 12);
          lane(xa, sz - 3, xb, sz + 3, 0.12, streetCol);
          for (let px = xa; px < xb; px += 9) cell.spots.push({ x: px, z: sz + (hash2(px, sz) < 0.5 ? -4.2 : 4.2), dir: Math.PI / 2 });
        }
      }
      // north-south cross streets joining the rows
      for (let sx = Math.ceil(x0 / (GRID * 3)) * GRID * 3; sx < x0 + CELL; sx += GRID * 3) {
        if (houses === 0) break;
        let any = false;
        for (const t of taken) if (Math.abs((t.minX + t.maxX) / 2 - sx) < 60) any = true;
        if (!any) continue;
        lane(sx - 3, z0, sx + 3, z0 + CELL, 0.11, streetCol);
      }
      if (villageC && houses > 3) {
        const c = buildVillageCentre(build, culture, villageC.x, villageC.z, lat);
        if (okSpot(villageC.x, villageC.z, 0, 8)) {
          taken.push(c);
          cell.buildings.push({ id: `cs-${key}-c`, minX: c.minX, maxX: c.maxX, minZ: c.minZ, maxZ: c.maxZ, height: c.h, style: 'church', color: 0xffffff, accentColor: 0x333333 });
        }
      }
    }
    cell.settled = houses > 0;

    // ---- farms: fields and fenced pasture with livestock
    const farmable = biome === 'temperate' || biome === 'mediterranean' || biome === 'steppe' || biome === 'savanna' || (biome === 'rainforest' && culture !== 'latin-america');
    if (farmable && rural && hash2(cx, cz, 23) < 0.6) {
      const nFields = 1 + Math.floor(r() * 3);
      for (let f = 0; f < nFields; f++) {
        yield;
        const fw = 50 + r() * 50;
        const fd = 36 + r() * 40;
        const fx = x0 + 10 + r() * (CELL - fw - 20);
        const fz = z0 + 10 + r() * (CELL - fd - 20);
        const cxm = fx + fw / 2;
        const czm = fz + fd / 2;
        let clear = okSpot(cxm, czm, Math.max(fw, fd) / 2, Math.max(fw, fd) / 2 + 6);
        for (const t of taken) if (fx < t.maxX && fx + fw > t.minX && fz < t.maxZ && fz + fd > t.minZ) clear = false;
        if (!clear) continue;
        taken.push({ minX: fx, maxX: fx + fw, minZ: fz, maxZ: fz + fd });
        const pasture = r() < 0.4;
        if (pasture) {
          // fenced paddock with animals
          const posts = Math.floor((fw + fd) * 2 / 4);
          for (let k = 0; k < posts; k++) {
            const t = (k / posts) * (fw + fd) * 2;
            let px: number;
            let pz: number;
            let ry = 0;
            if (t < fw) {
              px = fx + t;
              pz = fz;
            } else if (t < fw + fd) {
              px = fx + fw;
              pz = fz + (t - fw);
              ry = Math.PI / 2;
            } else if (t < fw * 2 + fd) {
              px = fx + fw - (t - fw - fd);
              pz = fz + fd;
            } else {
              px = fx;
              pz = fz + fd - (t - fw * 2 - fd);
              ry = Math.PI / 2;
            }
            const gy = groundHeightAt(px, pz);
            build.add(T_BOX, px, gy - 0.2, pz, 0.12, 1.5, 0.12, 0, 0x7a5a3a);
            build.add(T_BOX, px, gy + 0.6, pz, ry ? 0.06 : 4, 0.08, ry ? 4 : 0.06, 0, 0x8a6a48);
            build.add(T_BOX, px, gy + 1.05, pz, ry ? 0.06 : 4, 0.08, ry ? 4 : 0.06, 0, 0x8a6a48);
          }
          const lat2 = lat;
          const stock: Species =
            culture === 'latin-america' && lat2 < -10 && lon > -76 && lon < -64
              ? 'llama'
              : culture === 'middle-east' || culture === 'north-africa'
                ? (r() < 0.5 ? 'goat' : 'camel')
                : culture === 'south-asia' || culture === 'west-africa' || culture === 'east-africa'
                  ? (r() < 0.6 ? 'cow' : 'goat')
                  : pick(r, ['cow', 'cow', 'sheep', 'sheep', 'horse', 'pig'] as Species[]);
          const n = stock === 'horse' ? 3 : stock === 'cow' ? 5 : 7;
          for (let k = 0; k < n; k++) {
            this.wildlife.add(stock, cxm + (r() - 0.5) * fw * 0.6, czm + (r() - 0.5) * fd * 0.6, key, { roam: Math.min(fw, fd) * 0.35, homeX: cxm, homeZ: czm });
          }
          const grass =
            biome === 'savanna' || biome === 'steppe'
              ? [0xa5975a, 0x9a8c50]
              : biome === 'mediterranean'
                ? [0x8a9150, 0x7d8648]
                : [0x5d8a3a, 0x6a9440];
          ground.drape(fx, fz, fx + fw, fz + fd, 10, 0.08, (x, z) => (Math.sin(x * 0.3) * Math.cos(z * 0.25) > 0.6 ? grass[0] : grass[1]));
        } else {
          const crop =
            biome === 'mediterranean' && culture === 'europe' && r() < 0.35
              ? [0x8a7bbf, 0x5a7a3a] // lavender rows
              : (culture === 'east-asia' || culture === 'southeast-asia' || culture === 'south-asia') && r() < 0.6
                ? [0x7fb86a, 0x5f9aa0] // rice paddy: green rows, water between
                : pick(r, [
                    [0xd9b44a, 0xc9a43a], // wheat
                    [0x6f9a3a, 0x5a4a32], // young crops in rows
                    [0x6b4a32, 0x5a3e2a], // ploughed earth
                    [0xe8c840, 0x6f9a3a], // sunflowers / canola
                    [0x4f8a32, 0x3f7a2a], // maize
                  ]);
          const along = r() < 0.5;
          ground.drape(fx, fz, fx + fw, fz + fd, 4, 0.08, (x, z) => (Math.floor((along ? x : z) / 2) % 2 === 0 ? crop[0] : crop[1]));
          if (r() < 0.5) {
            // a barn at the corner of the field
            const bx = fx + fw + 9;
            const bz = fz + 8;
            if (okSpot(bx, bz, 1, 8)) {
              const g = Math.min(groundHeightAt(bx - 4.5, bz - 6.5), groundHeightAt(bx + 9, bz + 6.5), groundHeightAt(bx - 4.5, bz + 6.5), groundHeightAt(bx + 9, bz - 6.5)) + 0.1;
              const barnCol = culture === 'north-america' || culture === 'europe' ? 0x9a2a22 : 0x8e9499;
              build.add(T_BOX, bx, g - 0.5, bz, 9, 6, 13, 0, barnCol);
              build.add(T_GABLE, bx, g + 5.5, bz, 13.6, 3.5, 9.6, 0, 0x3b3f45);
              build.add(T_BOX, bx, g, bz + 6.55, 3.6, 4, 0.1, 0, 0xf4f4f0);
              if (culture === 'north-america' || culture === 'europe') {
                build.add(T_CYL_HI, bx + 7, g - 0.5, bz, 2, 11, 2, 0, 0xb8bcc0);
                build.add(T_DOME, bx + 7, g + 10.5, bz, 2, 2, 2, 0, 0x9aa0a6);
              }
              cell.buildings.push({ id: `cs-${key}-barn${f}`, minX: bx - 4.5, maxX: bx + 9, minZ: bz - 6.5, maxZ: bz + 6.5, height: 10, style: 'warehouse', color: 0xffffff, accentColor: 0x333333 });
              taken.push({ minX: bx - 4.5, maxX: bx + 9, minZ: bz - 6.5, maxZ: bz + 6.5 });
            }
          }
        }
      }
    }

    // ---- wild herds away from people
    if (rural && houses < 3 && hash2(cx, cz, 31) < 0.55 && biome !== 'ice' || (biome === 'ice' && hash2(cx, cz, 31) < 0.2)) {
      const herd = WildlifeSystem.herdFor(biome, lat, lon, Math.floor(hash2(cx, cz, 37) * 1000));
      const hx = x0 + 40 + r() * (CELL - 80);
      const hz = z0 + 40 + r() * (CELL - 80);
      if (okSpot(hx, hz, 0, 12)) {
        for (const sp of herd) this.wildlife.add(sp, hx + (r() - 0.5) * 14, hz + (r() - 0.5) * 14, key, { roam: 35, homeX: hx, homeZ: hz });
      }
    }

    // ---- vegetation: forest patches by climate
    const flora = floraFor(biome, lat, lon, coastal);
    const n = Math.floor(flora.density * this.density * (rural ? 1 : 0.45));
    for (let i = 0; i < n; i++) {
      if (i % 6 === 0) yield;
      const tx = x0 + r() * CELL;
      const tz = z0 + r() * CELL;
      // large-scale noise decides where the forests are
      const patch = forestPatch(tx, tz);
      if (patch > flora.forest + 0.08 && r() > 0.15) continue;
      if (!okSpot(tx, tz, 1.2, 5)) continue;
      let kind = pickWeighted(r, flora.kinds);
      const ty = groundHeightAt(tx, tz);
      const steep = Math.max(Math.abs(groundHeightAt(tx + 4, tz) - ty), Math.abs(groundHeightAt(tx, tz + 4) - ty)) / 4;
      if (steep > 0.95) continue; // bare cliffs
      // the tree line: broadleaves give way to conifers, then to rock and snow
      const line = Math.max(16, 105 - Math.max(0, Math.abs(lat) - 22) * 2);
      const high = ty - reliefInfoAt(tx, tz).lift;
      if (high > line) {
        if (r() < 0.8) continue;
        kind = 'rock';
      } else if (high > line * 0.45 && (kind === 'broadleaf' || kind === 'palm' || kind === 'jungle' || kind === 'banana' || kind === 'olive')) kind = r() < 0.8 ? 'conifer' : 'shrub';
      addTree(plants, leaves, kind, tx, tz, r, 0.85 + r() * 0.35);
      if (kind !== 'grass' && kind !== 'reed' && kind !== 'shrub' && kind !== 'fern' && kind !== 'rock' && kind !== 'deadshrub' && kind !== 'banana') {
        cell.props.push({ id: `cs-${key}-t${i}`, x: tx, z: tz, radius: kind === 'baobab' ? 1.6 : kind === 'jungle' ? 0.6 : 0.35, height: 8, kind: 'pine' });
      }
    }
    // dunes get scattered rocks; mountains rocks above the tree line
    if (biome === 'desert' || biome === 'redDesert' || biome === 'tundra') {
      for (let i = 0; i < 12 * this.density; i++) {
        const tx = x0 + r() * CELL;
        const tz = z0 + r() * CELL;
        if (okSpot(tx, tz, 1, 6)) addTree(plants, leaves, 'rock', tx, tz, r, biome === 'redDesert' ? 1.6 : 1);
      }
    }

    const shadows = !this.lowEnd;
    yield;
    if (!build.empty) {
      const m = new THREE.Mesh(gpuOnly(build.build(mx, mz)), this.buildMat);
      m.position.set(mx, 0, mz);
      m.castShadow = shadows;
      m.receiveShadow = true;
      this.group.add(m);
      cell.meshes.push(m);
    }
    yield;
    if (!urban.empty) {
      const m = new THREE.Mesh(gpuOnly(urban.build(mx, mz)), this.urbanMat);
      m.position.set(mx, 0, mz);
      m.castShadow = shadows;
      m.receiveShadow = true;
      this.group.add(m);
      cell.meshes.push(m);
    }
    yield;
    if (!plants.empty) {
      const m = new THREE.Mesh(gpuOnly(plants.build(mx, mz)), this.plantMat);
      m.position.set(mx, 0, mz);
      m.castShadow = shadows;
      m.receiveShadow = true;
      this.group.add(m);
      cell.meshes.push(m);
    }
    yield;
    if (!leaves.empty) {
      const m = new THREE.Mesh(gpuOnly(leaves.build(mx, mz)), leafMaterial());
      m.position.set(mx, 0, mz);
      m.castShadow = shadows;
      m.receiveShadow = true;
      this.group.add(m);
      cell.meshes.push(m);
    }
    yield;
    if (!ground.empty) {
      const m = new THREE.Mesh(gpuOnly(ground.build(mx, mz)), this.groundMat);
      m.position.set(mx, 0, mz);
      m.receiveShadow = true;
      this.group.add(m);
      cell.meshes.push(m);
    }
    addCollidersToIndex(this.getIndex(), cell.buildings, cell.props);
  }
}
