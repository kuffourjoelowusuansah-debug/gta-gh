import * as THREE from 'three';
import type { BuildingCollider, ShopType } from './types';
import type { WorldTextureSet } from './textures';

/**
 * Building models for ordinary streets everywhere: homes, terraces, apartment blocks, shops and
 * towers, each built in the manner of its region, with real doors that lead to interiors.
 */

// ------------------------------------------------------------------ geometry kit

type P2 = [number, number];

/** Collects many small parts into one vertex-coloured mesh. */
export class Kit {
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];
  private c = new THREE.Color();
  private ox = 0;
  private oz = 0;

  /** Shift everything added from here on. */
  at(x: number, z: number) {
    this.ox = x;
    this.oz = z;
    return this;
  }

  private tri(a: number[], b: number[], c: number[]) {
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    for (const p of [a, b, c]) {
      this.pos.push(p[0] + this.ox, p[1], p[2] + this.oz);
      this.nor.push(nx, ny, nz);
      this.col.push(this.c.r, this.c.g, this.c.b);
    }
  }

  private quad(a: number[], b: number[], c: number[], d: number[]) {
    this.tri(a, b, c);
    this.tri(a, c, d);
  }

  /** Box standing on y, centred on x and z. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: number) {
    this.c.setHex(color);
    const x0 = x - w / 2;
    const x1 = x + w / 2;
    const z0 = z - d / 2;
    const z1 = z + d / 2;
    const y1 = y + h;
    this.quad([x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1]);
    this.quad([x1, y, z0], [x0, y, z0], [x0, y1, z0], [x1, y1, z0]);
    this.quad([x1, y, z1], [x1, y, z0], [x1, y1, z0], [x1, y1, z1]);
    this.quad([x0, y, z0], [x0, y, z1], [x0, y1, z1], [x0, y1, z0]);
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]);
    this.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]);
    return this;
  }

  /** Upright cylinder or cone (top radius r2). */
  cyl(x: number, y: number, z: number, r: number, h: number, color: number, r2 = r, n = 10) {
    this.c.setHex(color);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const b = ((i + 1) / n) * Math.PI * 2;
      const pa = [x + Math.sin(a) * r, y, z + Math.cos(a) * r];
      const pb = [x + Math.sin(b) * r, y, z + Math.cos(b) * r];
      const qa = [x + Math.sin(a) * r2, y + h, z + Math.cos(a) * r2];
      const qb = [x + Math.sin(b) * r2, y + h, z + Math.cos(b) * r2];
      this.quad(pa, pb, qb, qa);
      if (r2 > 0.001) this.tri([x, y + h, z], qa, qb);
    }
    return this;
  }

  /** Hipped roof; the ridge runs along the longer side. */
  hip(x: number, y: number, z: number, w: number, d: number, h: number, color: number, flat = 0) {
    this.c.setHex(color);
    const x0 = x - w / 2;
    const x1 = x + w / 2;
    const z0 = z - d / 2;
    const z1 = z + d / 2;
    const inset = Math.min(w, d) / 2 - flat;
    const a = [x0 + inset, y + h, z1 - inset];
    const b = [x1 - inset, y + h, z1 - inset];
    const c = [x1 - inset, y + h, z0 + inset];
    const e = [x0 + inset, y + h, z0 + inset];
    this.quad([x0, y, z1], [x1, y, z1], b, a);
    this.quad([x1, y, z0], [x0, y, z0], e, c);
    this.quad([x1, y, z1], [x1, y, z0], c, b);
    this.quad([x0, y, z0], [x0, y, z1], a, e);
    this.quad(a, b, c, e);
    this.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]);
    return this;
  }

  /** Gable roof with its ridge along x; the end walls take `wall`. */
  gable(x: number, y: number, z: number, w: number, d: number, h: number, color: number, wall: number, over = 0.5) {
    this.c.setHex(wall);
    const hw = w / 2;
    const hd = d / 2;
    this.tri([x + hw, y, z + hd], [x + hw, y, z - hd], [x + hw, y + h, z]);
    this.tri([x - hw, y, z - hd], [x - hw, y, z + hd], [x - hw, y + h, z]);
    this.c.setHex(color);
    const drop = (over * h) / hd;
    const X0 = x - hw - over;
    const X1 = x + hw + over;
    const t = 0.16;
    for (const s of [1, -1]) {
      const ez = z + s * (hd + over);
      const lo0 = [X0, y - drop, ez];
      const lo1 = [X1, y - drop, ez];
      const hi0 = [X0, y + h, z];
      const hi1 = [X1, y + h, z];
      const up = (p: number[]) => [p[0], p[1] + t, p[2]];
      if (s > 0) {
        this.quad(up(lo0), up(lo1), up(hi1), up(hi0));
        this.quad(lo1, lo0, hi0, hi1);
        this.quad(lo0, lo1, up(lo1), up(lo0));
      } else {
        this.quad(up(lo1), up(lo0), up(hi0), up(hi1));
        this.quad(lo0, lo1, hi1, hi0);
        this.quad(lo1, lo0, up(lo0), up(lo1));
      }
      this.quad(up(lo0), up(hi0), hi0, lo0);
      this.quad(lo1, hi1, up(hi1), up(lo1));
    }
    return this;
  }

  get empty() {
    return this.pos.length === 0;
  }

  mesh(mat: THREE.Material, shadow = false): THREE.Mesh {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    const m = new THREE.Mesh(g, mat);
    m.castShadow = shadow;
    m.receiveShadow = shadow;
    return m;
  }
}

/** Walls round a footprint, with texture coordinates in metres; can taper and twist. */
function shell(pts: P2[], y0: number, y1: number, tileW: number, tileH: number, s0 = 1, s1 = 1, r0 = 0, r1 = 0): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const turn = ([x, z]: P2, s: number, r: number): P2 => [(x * Math.cos(r) + z * Math.sin(r)) * s, (-x * Math.sin(r) + z * Math.cos(r)) * s];
  let u = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const a0 = turn(a, s0, r0);
    const b0 = turn(b, s0, r0);
    const a1 = turn(a, s1, r1);
    const b1 = turn(b, s1, r1);
    const nx = -(b0[1] - a0[1]) / (len * s0 || 1);
    const nz = (b0[0] - a0[0]) / (len * s0 || 1);
    const quad = [a0[0], y0, a0[1], b0[0], y0, b0[1], b1[0], y1, b1[1], a0[0], y0, a0[1], b1[0], y1, b1[1], a1[0], y1, a1[1]];
    pos.push(...quad);
    for (let k = 0; k < 6; k++) nor.push(nx, 0, nz);
    const ua = u / tileW;
    const ub = (u + len) / tileW;
    const va = y0 / tileH;
    const vb = y1 / tileH;
    uv.push(ua, va, ub, va, ub, vb, ua, va, ub, vb, ua, vb);
    u += len;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

/** Footprints, walked so that the walls face outwards. */
const rect = (w: number, d: number): P2[] => [
  [-w / 2, d / 2],
  [w / 2, d / 2],
  [w / 2, -d / 2],
  [-w / 2, -d / 2],
];
const cutRect = (w: number, d: number, c: number): P2[] => [
  [-w / 2 + c, d / 2],
  [w / 2 - c, d / 2],
  [w / 2, d / 2 - c],
  [w / 2, -d / 2 + c],
  [w / 2 - c, -d / 2],
  [-w / 2 + c, -d / 2],
  [-w / 2, -d / 2 + c],
  [-w / 2, d / 2 - c],
];
const rounded = (w: number, d: number, n = 28): P2[] =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const s = Math.sin(a);
    const c = Math.cos(a);
    return [Math.sign(s) * Math.pow(Math.abs(s), 0.62) * (w / 2), Math.sign(c) * Math.pow(Math.abs(c), 0.62) * (d / 2)] as P2;
  });

// ------------------------------------------------------------------ materials

let solidMat: THREE.MeshStandardMaterial | null = null;
let glassMat: THREE.MeshStandardMaterial | null = null;
let lobbyMat: THREE.MeshStandardMaterial | null = null;
const solid = () => (solidMat ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }));
const glass = () => (glassMat ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.45 }));
const lobby = () => (lobbyMat ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, emissive: 0xffd9a0, emissiveIntensity: 0.28 }));

const tex = new Map<string, THREE.MeshStandardMaterial>();
function towerMat(t: WorldTextureSet, tint: number) {
  const k = `t${tint}`;
  let m = tex.get(k);
  if (!m || m.map !== t.skyscraperMap) {
    m = new THREE.MeshStandardMaterial({
      color: tint,
      map: t.skyscraperMap,
      emissive: 0xffe2b0,
      emissiveMap: t.skyscraperEmissive,
      emissiveIntensity: 0.4,
      metalness: 0.4,
      roughness: 0.22,
      side: THREE.FrontSide,
    });
    tex.set(k, m);
  }
  return m;
}
function wallMat(t: WorldTextureSet, tint: number) {
  const k = `w${tint}`;
  let m = tex.get(k);
  if (!m || m.map !== t.facadeMap) {
    m = new THREE.MeshStandardMaterial({
      color: tint,
      map: t.facadeMap,
      bumpMap: t.facadeBump,
      bumpScale: 0.05,
      emissive: 0xffffff,
      emissiveMap: t.facadeEmissive,
      emissiveIntensity: 0.28,
      roughness: 0.82,
    });
    tex.set(k, m);
  }
  return m;
}
let shopM: THREE.MeshStandardMaterial | null = null;
function shopMat(t: WorldTextureSet) {
  if (!shopM || shopM.map !== t.shopfrontMap) {
    shopM = new THREE.MeshStandardMaterial({ map: t.shopfrontMap, emissive: 0xffffff, emissiveMap: t.shopfrontEmissive, emissiveIntensity: 0.4, roughness: 0.5 });
  }
  return shopM;
}

const tone = (hex: number, k: number) => {
  const c = new THREE.Color(hex);
  if (k > 0) c.lerp(new THREE.Color(0xffffff), k);
  else c.multiplyScalar(1 + k);
  return c.getHex();
};

const GLASS = 0x33475a;

const seedOf = (b: BuildingCollider) => Math.abs(Math.round(((b.minX + b.maxX) * 0.37 + (b.minZ + b.maxZ) * 0.71) * 3)) % 9973;

// ------------------------------------------------------------------ doors

/** A big plot is a small estate: houses side by side. */
export function homeGrid(w: number, d: number) {
  return { nx: Math.max(1, Math.round(w / 17)), nz: Math.max(1, Math.round(d / 17)) };
}

/** What lies behind the front door of an ordinary building, or null when it is not a place to go in. */
export function interiorFor(b: BuildingCollider): Exclude<ShopType, 'garage'> | null {
  if (b.shopType === 'garage') return null;
  if (b.enterable && b.shopType) return b.shopType;
  switch (b.style) {
    case 'house':
    case 'villa':
    case 'lodge':
    case 'townhouse':
      return 'home';
    case 'apartment':
      return 'apartment';
    case 'shops':
    case 'market':
    case 'diner':
      return 'store';
    case 'skyscraper':
    case 'artdeco':
    case 'modern':
      return 'office';
    case 'warehouse':
    case 'container':
    case 'industrial':
      return 'depot';
    case 'mosque':
    case 'palace':
    case 'church':
      return 'prayer';
    default:
      return null;
  }
}

/** Where you stand to use the door of `b` nearest to (px, pz). */
export function nearestDoor(b: BuildingCollider, px: number, pz: number): { x: number; z: number } {
  if (b.doorX !== undefined && b.doorZ !== undefined) return { x: b.doorX, z: b.doorZ };
  const w = b.maxX - b.minX;
  const d = b.maxZ - b.minZ;
  const cx = (b.minX + b.maxX) / 2;
  const cz = (b.minZ + b.maxZ) / 2;
  const out = 1;
  const spots: Array<{ x: number; z: number }> = [];
  if (b.style === 'house' || b.style === 'villa' || b.style === 'townhouse') {
    const n = b.style === 'townhouse' ? Math.max(2, Math.round(w / 8)) : homeGrid(w, d).nx;
    for (let i = 0; i < n; i++) {
      const x = b.minX + (w / n) * (i + 0.5);
      spots.push({ x, z: b.maxZ + out }, { x, z: b.minZ - out });
    }
  } else {
    spots.push({ x: cx, z: b.maxZ + out }, { x: cx, z: b.minZ - out }, { x: b.maxX + out, z: cz }, { x: b.minX - out, z: cz });
  }
  let best = spots[0];
  let bd = Infinity;
  for (const s of spots) {
    const q = (s.x - px) ** 2 + (s.z - pz) ** 2;
    if (q < bd) {
      bd = q;
      best = s;
    }
  }
  return best;
}

const ROOM_NAMES: Record<string, string> = { home: 'House', apartment: 'Apartment Block', office: 'Office Building', store: 'Shop', depot: 'Warehouse', prayer: 'House of Worship' };
export const doorLabel = (b: BuildingCollider) => b.label ?? ROOM_NAMES[interiorFor(b) ?? ''] ?? 'Building';

// ------------------------------------------------------------------ parts

/** Entrance on a wall: side 0 = +z, 1 = -z, 2 = +x, 3 = -x. `face` is the wall's distance from the centre. */
function entrance(k: Kit, g: Kit, side: number, face: number, offset: number, wide: number, tall: number, frame: number, leaf: number | null, canopy: number | null) {
  const s = side % 2 === 0 ? 1 : -1;
  const put = (kit: Kit, along: number, y: number, out: number, w: number, h: number, t: number, c: number) => {
    if (side < 2) kit.box(offset + along, y, s * (face + out), w, h, t, c);
    else kit.box(s * (face + out), y, offset + along, t, h, w, c);
  };
  put(k, 0, 0, 0.55, wide + 1.1, 0.14, 1.1, 0x9b978e); // step
  put(k, -wide / 2 - 0.12, 0.14, 0.08, 0.24, tall + 0.2, 0.24, frame);
  put(k, wide / 2 + 0.12, 0.14, 0.08, 0.24, tall + 0.2, 0.24, frame);
  put(k, 0, tall + 0.14, 0.08, wide + 0.48, 0.24, 0.24, frame);
  if (leaf === null) {
    // glazed double doors
    put(g, 0, 0.14, 0.03, wide, tall, 0.08, 0x54687a);
    put(k, 0, 0.14, 0.09, 0.08, tall, 0.06, frame);
    put(k, -0.16, 1, 0.14, 0.05, 0.5, 0.05, 0xd4d4d8);
    put(k, 0.16, 1, 0.14, 0.05, 0.5, 0.05, 0xd4d4d8);
  } else {
    put(k, 0, 0.14, 0.03, wide, tall, 0.1, leaf);
    for (const y of [0.4, 1.35]) put(k, 0, y, 0.09, wide * 0.62, 0.68, 0.03, tone(leaf, -0.25));
    put(k, wide * 0.36, 1.08, 0.12, 0.09, 0.09, 0.09, 0xd4a72c);
  }
  if (canopy !== null) put(k, 0, tall + 0.55, 0.85, wide + 1.6, 0.16, 1.7, canopy);
}

function windowOn(k: Kit, g: Kit, side: number, face: number, along: number, y: number, w: number, h: number, frame: number, shutter: number | null) {
  const s = side % 2 === 0 ? 1 : -1;
  const put = (kit: Kit, a: number, yy: number, out: number, ww: number, hh: number, t: number, c: number) => {
    if (side < 2) kit.box(along + a, yy, s * (face + out), ww, hh, t, c);
    else kit.box(s * (face + out), yy, along + a, t, hh, ww, c);
  };
  put(k, 0, y - 0.1, 0.02, w + 0.2, h + 0.2, 0.08, frame);
  put(g, 0, y, 0.05, w, h, 0.06, GLASS);
  put(k, 0, y, 0.09, 0.06, h, 0.04, frame);
  put(k, 0, y + h * 0.55, 0.09, w, 0.05, 0.04, frame);
  put(k, 0, y - 0.2, 0.12, w + 0.4, 0.1, 0.24, tone(frame, -0.12));
  if (shutter !== null) {
    put(k, -w / 2 - 0.32, y - 0.04, 0.06, 0.5, h + 0.08, 0.07, shutter);
    put(k, w / 2 + 0.32, y - 0.04, 0.06, 0.5, h + 0.08, 0.07, shutter);
  }
}

// ------------------------------------------------------------------ homes

function buildHomes(group: THREE.Group, b: BuildingCollider, w: number, d: number, sw: boolean) {
  const k = new Kit();
  const g = new Kit();
  const cul = b.culture ?? 'west-africa';
  const seed = seedOf(b);
  const { nx, nz } = homeGrid(w, d);
  const uw = w / nx;
  const ud = d / nz;
  const DOORS = [0x1e3a5f, 0x14532d, 0x7f1d1d, 0x5b3a21, 0x2f2f2f, 0x8a5a2b];
  for (let ix = 0; ix < nx; ix++) {
    for (let iz = 0; iz < nz; iz++) {
      const s = seed + ix * 7 + iz * 13;
      const hw = uw * (nx > 1 ? 0.84 : 0.94);
      const hd = ud * (nz > 1 ? 0.84 : 0.94);
      k.at(-w / 2 + uw * (ix + 0.5), -d / 2 + ud * (iz + 0.5));
      g.at(-w / 2 + uw * (ix + 0.5), -d / 2 + ud * (iz + 0.5));
      const floors = b.style === 'villa' || b.height > 7.2 || (s % 3 === 0 && b.height > 6) ? 2 : 1;
      const fh = 3.1;
      const H = 0.4 + floors * fh;
      const wall = tone(b.color, ((s % 5) - 2) * 0.05);
      const trim = tone(b.color, 0.55);
      const roof = tone(b.accentColor, ((s % 3) - 1) * 0.08);
      const flat = cul === 'middle-east' || cul === 'north-africa' || cul === 'south-asia' || b.style === 'villa';
      const shutter = cul === 'europe' || cul === 'latin-america' ? [0x35524a, 0x5a3a2a, 0x3d5573][s % 3] : null;
      k.box(0, -0.6, 0, hw + 0.4, 1, hd + 0.4, 0x8a8378);
      // An upper floor set back over part of the ground floor breaks up the box
      const upW = floors === 2 && s % 2 === 0 ? hw * 0.68 : hw;
      const upX = upW < hw ? ((s % 4 < 2 ? 1 : -1) * (hw - upW)) / 2 : 0;
      k.box(0, 0.4, 0, hw, fh, hd, wall);
      if (floors === 2) {
        k.box(upX, 0.4 + fh, 0, upW, fh, hd, wall);
        k.box(0, 0.3 + fh, 0, hw + 0.24, 0.2, hd + 0.24, trim);
      }
      // Windows and doors on all sides
      const n = Math.max(2, Math.floor(hw / 3.6));
      for (let f = 0; f < floors; f++) {
        const y = 0.4 + f * fh + 1;
        const fw = f ? upW : hw;
        const fx = f ? upX : 0;
        const m = Math.max(2, Math.round((n * fw) / hw));
        for (const side of [0, 1]) {
          for (let i = 0; i < m; i++) {
            const along = fx - fw / 2 + (fw / m) * (i + 0.5);
            if (f === 0 && Math.abs(along) < 1.7) continue;
            windowOn(k, g, side, hd / 2, along, y, 1.25, 1.35, 0xf4f2ec, shutter);
          }
        }
        for (const side of [2, 3]) {
          const face = fw / 2 + (side === 2 ? fx : -fx);
          for (const along of hd > 9 ? [-hd * 0.25, hd * 0.25] : [0]) windowOn(k, g, side, face, along, y, 1.1, 1.3, 0xf4f2ec, null);
        }
      }
      const porch = cul === 'north-america' || cul === 'oceania' || cul === 'west-africa' || cul === 'east-africa' || cul === 'southern-africa' || cul === 'southeast-asia';
      for (const side of [0, 1]) {
        if (hd / 2 + 0.2 < ud / 2 + 1) entrance(k, g, side, hd / 2, 0, 1.15, 2.2, trim, DOORS[(s + side) % DOORS.length], porch && side === 0 ? null : tone(roof, -0.1));
      }
      if (porch) {
        const pw = Math.min(hw * 0.8, 7);
        k.box(0, 0, hd / 2 + 0.8, pw, 0.16, 1.6, 0xa39a8a);
        k.box(0, 2.85, hd / 2 + 0.85, pw + 0.4, 0.18, 1.9, roof);
        for (const px of [-0.5, -0.17, 0.17, 0.5]) k.cyl(px * (pw - 0.4), 0.16, hd / 2 + 1.5, 0.11, 2.7, trim, 0.09, 8);
      }
      // Roofs
      const drawRoof = (x: number, y: number, rw: number) => {
        if (flat) {
          for (const e of [1, -1]) {
            k.box(x, y, e * (hd / 2 - 0.1), rw + 0.2, 0.8, 0.3, trim);
            k.box(x + e * (rw / 2 - 0.1), y, 0, 0.3, 0.8, hd + 0.2, trim);
          }
          k.box(x, y, 0, rw, 0.08, hd, 0xb5ac9c);
        } else if (cul === 'europe' || cul === 'north-america' || cul === 'latin-america') {
          k.gable(x, y, 0, rw, hd, cul === 'latin-america' ? hd * 0.22 : hd * 0.42, roof, wall);
        } else {
          k.hip(x, y - 0.05, 0, rw + 1.4, hd + 1.4, Math.min(rw, hd) * (cul === 'east-asia' ? 0.38 : 0.3), roof);
        }
      };
      if (floors === 2) {
        drawRoof(upX, H, upW);
        if (upW < hw) {
          // the ground-floor roof becomes a terrace with a railing
          const tx = -Math.sign(upX) * (hw / 2 - (hw - upW) / 2);
          k.box(tx, 0.4 + fh, hd / 2 - 0.1, hw - upW, 0.9, 0.1, 0xe7e5e4);
          k.box(tx, 0.4 + fh, -hd / 2 + 0.1, hw - upW, 0.9, 0.1, 0xe7e5e4);
          k.box(-Math.sign(upX) * (hw / 2 - 0.05), 0.4 + fh, 0, 0.1, 0.9, hd, 0xe7e5e4);
        }
      } else drawRoof(0, H, hw);
      if (cul === 'europe' || cul === 'north-america') {
        k.box(upX + upW * 0.3, H, hd * 0.14, 0.8, hd * 0.42 + 1.1, 0.7, 0x8a4a35);
        k.box(upX + upW * 0.3, H + hd * 0.42 + 1.1, hd * 0.14, 0.95, 0.18, 0.85, 0x6f6a62);
      }
      if (cul === 'west-africa' || cul === 'south-asia' || cul === 'middle-east' || cul === 'north-africa') {
        const tx = upX - upW * 0.28;
        k.cyl(tx, H + (flat ? 0.08 : 1.2), -hd * 0.25, 0.6, 1.3, s % 2 ? 0x1f2937 : 0x2c6ea3, 0.6, 12);
      }
      // front garden: hedge and path
      if (s % 3 && nz === 1) {
        for (const e of [-1, 1]) k.box(e * (hw / 2 - 1.2), 0, hd / 2 + 1.1, 2, 0.7, 0.7, 0x3f6b3a);
      }
    }
  }
  group.add(k.mesh(solid(), !sw), g.mesh(glass()));
}

// ------------------------------------------------------------------ terraces, blocks, shops

function buildBlock(group: THREE.Group, b: BuildingCollider, w: number, d: number, t: WorldTextureSet, sw: boolean) {
  const k = new Kit();
  const g = new Kit();
  const seed = seedOf(b);
  const cul = b.culture ?? 'west-africa';
  const bw = w - 0.6;
  const bd = d - 0.6;
  const trim = tone(b.color, 0.35);
  const dark = tone(b.color, -0.3);
  const slate = tone(b.accentColor, 0.05);
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = !sw;
    m.receiveShadow = true;
    group.add(m);
  };

  if (b.style === 'townhouse') {
    const units = Math.max(2, Math.round(w / 8));
    const uw = bw / units;
    const DOORS = [0x1e3a8a, 0x14532d, 0x7f1d1d, 0x111827, 0x854d0e];
    for (let u = 0; u < units; u++) {
      const x = -bw / 2 + uw * (u + 0.5);
      const h = Math.max(6.6, b.height - 3 + ((seed + u) % 3) * 0.7);
      const col = tone(b.color, (((seed + u * 7) % 5) - 2) * 0.09);
      const wallGeo = shell(rect(uw - 0.05, bd), 0, h, 12, 12);
      wallGeo.translate(x, 0, 0);
      add(wallGeo, wallMat(t, col));
      k.at(x, 0);
      g.at(x, 0);
      k.gable(0, h, 0, uw - 0.05, bd, bd * 0.24, tone(slate, ((seed + u) % 3) * 0.06), col, 0.2);
      k.box(uw * 0.4, h, bd * 0.16, 0.7, bd * 0.24 + 1, 0.8, 0x8a4a35);
      for (const side of [0, 1]) {
        const s = side ? -1 : 1;
        k.box(0, h - 0.35, s * (bd / 2 + 0.12), uw, 0.35, 0.3, trim);
        k.box(0, 3.4, s * (bd / 2 + 0.06), uw, 0.16, 0.16, trim);
        entrance(k, g, side, bd / 2, 0, 1.1, 2.25, 0xf4f2ec, DOORS[(seed + u) % 5], trim);
        // bay window beside the door
        const bx = uw * 0.32;
        k.box(bx, 0, s * (bd / 2 + 0.35), 1.7, 0.8, 0.7, trim);
        g.box(bx, 0.8, s * (bd / 2 + 0.3), 1.5, 1.6, 0.6, GLASS);
        k.box(bx, 2.4, s * (bd / 2 + 0.35), 1.8, 0.2, 0.8, trim);
      }
    }
    group.add(k.mesh(solid(), !sw), g.mesh(glass()));
    return;
  }

  const shops = b.style === 'shops' || b.style === 'diner';
  const gh = shops ? 4.4 : 3.8;
  const mansard = cul === 'europe';
  const top = b.height;
  // Ground floor
  if (shops) add(shell(rect(bw, bd), 0, gh, 24, gh), shopMat(t));
  else {
    k.box(0, 0, 0, bw, gh, bd, dark);
    for (const side of [0, 1, 2, 3]) {
      const span = side < 2 ? bw : bd;
      const face = (side < 2 ? bd : bw) / 2;
      const n = Math.max(2, Math.floor(span / 4));
      for (let i = 0; i < n; i++) {
        const along = -span / 2 + (span / n) * (i + 0.5);
        if (Math.abs(along) < 2.6) continue;
        windowOn(k, g, side, face, along, 1, 1.9, 1.9, trim, null);
      }
    }
  }
  // Upper floors
  add(shell(rect(bw, bd), gh, top, 12, 12), wallMat(t, b.color));
  k.box(0, gh - 0.15, 0, bw + 0.5, 0.4, bd + 0.5, trim);
  // string courses and corner piers
  if (cul === 'europe' || cul === 'north-america' || cul === 'latin-america' || cul === 'north-africa') {
    for (let y = gh + 6; y < top - 3; y += 6) k.box(0, y, 0, bw + 0.26, 0.18, bd + 0.26, trim);
    for (const ex of [1, -1]) for (const ez of [1, -1]) k.box(ex * (bw / 2 - 0.4), gh, ez * (bd / 2 - 0.4), 1, top - gh, 1, trim);
  }
  k.box(0, top - 0.1, 0, bw + 0.8, 0.5, bd + 0.8, trim);
  // Roof
  if (mansard) {
    const rh = 3.6;
    const slope = 1.5;
    k.hip(0, top + 0.4, 0, bw + 0.2, bd + 0.2, rh, slate, Math.min(bw, bd) / 2 - slope);
    const n = Math.max(2, Math.floor(bw / 5));
    for (let i = 0; i < n; i++) {
      const x = -bw / 2 + (bw / n) * (i + 0.5);
      for (const s of [1, -1]) {
        k.box(x, top + 0.8, s * (bd / 2 - 0.75), 1.5, 2.1, 1.3, trim);
        g.box(x, top + 1.1, s * (bd / 2 - 0.1), 1, 1.4, 0.08, GLASS);
      }
    }
    for (const x of [-0.3, 0.3]) {
      k.box(bw * x, top + rh, 0, 2.4, 1.6, 0.8, 0x9a6a50);
      for (const c of [-0.7, 0, 0.7]) k.cyl(bw * x + c, top + rh + 1.6, 0, 0.14, 0.5, 0xb5654a, 0.12, 6);
    }
  } else {
    for (const s of [1, -1]) {
      k.box(0, top + 0.4, s * (bd / 2 - 0.1), bw + 0.2, 0.9, 0.3, trim);
      k.box(s * (bw / 2 - 0.1), top + 0.4, 0, 0.3, 0.9, bd, trim);
    }
    k.box(0, top + 0.3, 0, bw, 0.12, bd, 0x7d786f);
    k.box(-bw * 0.18, top + 0.4, bd * 0.12, Math.min(6, bw * 0.3), 2.8, Math.min(5, bd * 0.3), trim);
    for (let i = 0; i < 4; i++) {
      k.box(bw * (0.08 + i * 0.1), top + 0.4, -bd * 0.2, 1.3, 0.9, 1.3, 0xb8bcc2);
      k.cyl(bw * (0.08 + i * 0.1), top + 1.3, -bd * 0.2, 0.45, 0.08, 0x3f3f46, 0.45, 10);
    }
    if (cul !== 'north-america') k.cyl(bw * 0.3, top + 0.4, bd * 0.25, 0.9, 1.8, 0x26313d, 0.9, 12);
    else {
      // timber water tank on legs
      for (const ex of [-0.8, 0.8]) for (const ez of [-0.8, 0.8]) k.box(bw * 0.3 + ex, top + 0.4, bd * 0.25 + ez, 0.15, 2, 0.15, 0x3f3f46);
      k.cyl(bw * 0.3, top + 2.4, bd * 0.25, 1.4, 2.4, 0x7a5a3c, 1.4, 14).cyl(bw * 0.3, top + 4.8, bd * 0.25, 1.55, 1, 0x4a3a2c, 0.05, 14);
    }
  }
  if (shops) {
    // A striped awning over each shop
    const n = Math.max(2, Math.round(bw / 6));
    const cols = [0xb91c1c, 0x15803d, 0x1d4ed8, 0xca8a04, 0x7c2d12, 0x0f766e];
    for (const side of [1, -1]) {
      for (let u = 0; u < n; u++) {
        const x = -bw / 2 + (bw / n) * (u + 0.5);
        if (Math.abs(x) < 2) continue;
        const col = cols[(seed + u) % cols.length];
        const aw = bw / n - 0.6;
        const strips = 6;
        for (let q = 0; q < strips; q++) {
          k.box(x - aw / 2 + (aw / strips) * (q + 0.5), gh - 1.05, side * (bd / 2 + 0.95), aw / strips, 0.28, 0.06, q % 2 ? 0xf5f5f0 : col);
          k.box(x - aw / 2 + (aw / strips) * (q + 0.5), gh - 0.8, side * (bd / 2 + 0.5), aw / strips, 0.08, 1, q % 2 ? 0xf5f5f0 : col);
        }
      }
    }
  } else {
    // Balconies, one per flat
    const n = Math.max(2, Math.floor(bw / 5.5));
    const floors = Math.floor((top - gh - 1) / 3);
    const rail = cul === 'europe' ? 0x2a2d31 : tone(b.color, 0.5);
    for (let f = 0; f < floors; f++) {
      const y = gh + f * 3 + 0.25;
      if (cul === 'europe' && f % 2) continue;
      for (const s of [1, -1]) {
        for (let i = 0; i < n; i++) {
          if ((i + f + seed) % 3 === 2 && cul !== 'europe') continue;
          const x = -bw / 2 + (bw / n) * (i + 0.5);
          const out = cul === 'europe' ? 0.7 : 1.3;
          const lw = bw / n - 1.6;
          k.box(x, y, s * (bd / 2 + out / 2), lw, 0.14, out, trim);
          k.box(x, y + 0.14, s * (bd / 2 + out - 0.04), lw, 0.85, 0.06, rail);
          for (const e of [1, -1]) k.box(x + e * (lw / 2 - 0.03), y + 0.14, s * (bd / 2 + out / 2), 0.06, 0.85, out, rail);
        }
      }
    }
  }
  for (const side of [0, 1, 2, 3]) entrance(k, g, side, (side < 2 ? bd : bw) / 2, 0, 2, 2.6, shops ? 0x27272a : trim, shops ? null : 0x3b2a20, dark);
  group.add(k.mesh(solid(), !sw), g.mesh(glass()));
}

// ------------------------------------------------------------------ offices and towers

function buildTower(group: THREE.Group, b: BuildingCollider, w: number, d: number, t: WorldTextureSet, sw: boolean) {
  const k = new Kit();
  const g = new Kit();
  const warm = new Kit();
  const seed = seedOf(b);
  const cul = b.culture ?? 'north-america';
  const H = b.height;
  const tints = [0xc9d6e2, 0xaebfcc, 0xd8d2c4, 0x9fb8c4, 0xb9c4b8, 0xe2dccf, 0x8fa6ba];
  const mat = towerMat(t, tints[(seed + (b.color % 7)) % tints.length]);
  const steel = [0x5d6872, 0x8a8f94, 0xb9b2a4, 0x3f4a54][seed % 4];
  // the texture repeats 2 x 3 by itself: one tile is 18 m wide and 42 m (12 storeys) tall
  const TW = 36;
  const TH = 126;
  const add = (geo: THREE.BufferGeometry) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = !sw;
    m.receiveShadow = true;
    group.add(m);
  };
  const L = 5.4;
  let kind = seed % 6;
  if (H < 45) kind = 6;
  else if (kind === 4 && cul !== 'middle-east' && cul !== 'east-asia' && cul !== 'southeast-asia') kind = 2;
  const cap = (cw: number, cd: number, y: number) => k.box(0, y, 0, cw, 0.3, cd, 0x8d8a83);
  const plant = (cw: number, cd: number, y: number) => {
    k.box(0, y, 0, cw * 0.5, 3.2, cd * 0.45, steel);
    k.box(cw * 0.18, y + 3.2, 0, 2.4, 1, 2.4, 0xb8bcc2);
  };

  // Glazed lobby behind a colonnade
  const lw = w - 1.6;
  const ld = d - 1.6;
  warm.box(0, 0, 0, lw, L, ld, 0xb8a888);
  for (const side of [0, 1]) {
    const s = side ? -1 : 1;
    const nx = Math.max(4, Math.round(w / 5));
    for (let i = 0; i <= nx; i++) k.box(-w / 2 + 0.4 + ((w - 0.8) / nx) * i, 0, s * (d / 2 - 0.4), 0.55, L, 0.55, steel);
    const nz = Math.max(4, Math.round(d / 5));
    for (let i = 1; i < nz; i++) k.box(s * (w / 2 - 0.4), 0, -d / 2 + 0.4 + ((d - 0.8) / nz) * i, 0.55, L, 0.55, steel);
    for (let i = 0; i < nx; i++) g.box(-w / 2 + 0.4 + ((w - 0.8) / nx) * (i + 0.5), 0.3, s * (ld / 2 + 0.04), (w - 0.8) / nx - 0.5, 4.2, 0.06, 0x7d90a0);
    for (let i = 0; i < nz; i++) g.box(s * (lw / 2 + 0.04), 0.3, -d / 2 + 0.4 + ((d - 0.8) / nz) * (i + 0.5), 0.06, 4.2, (d - 0.8) / nz - 0.5, 0x7d90a0);
  }
  k.box(0, L, 0, w + 0.4, 0.7, d + 0.4, steel);
  for (const side of [0, 1, 2, 3]) entrance(k, g, side, (side < 2 ? d : w) / 2 - 0.35, 0, 2.6, 2.9, 0x27303a, null, steel);

  const y0 = L + 0.7;
  if (kind === 6) {
    // Mid-rise offices: ribbon floors with projecting slabs and a roof terrace
    const hw = w - 0.8;
    const hd = d - 0.8;
    add(shell(rect(hw, hd), y0, H, TW, TH));
    for (let y = y0 + 3.5; y < H; y += 3.5) k.box(0, y - 0.2, 0, hw + 0.5, 0.35, hd + 0.5, tone(steel, 0.35));
    if (seed % 2) for (let i = 1; i < 6; i++) for (const s of [1, -1]) k.box(-hw / 2 + (hw / 6) * i, y0, s * (hd / 2 + 0.2), 0.3, H - y0, 0.5, steel);
    cap(hw + 0.6, hd + 0.6, H);
    for (const s of [1, -1]) {
      g.box(0, H + 0.3, s * (hd / 2), hw, 1, 0.06, 0x8fa3b3);
      g.box(s * (hw / 2), H + 0.3, 0, 0.06, 1, hd, 0x8fa3b3);
    }
    plant(hw, hd, H + 0.3);
  } else if (kind === 0) {
    // Setbacks with stone piers and a stepped crown
    const steps: Array<[number, number, number]> = [
      [0.96, y0, H * 0.45],
      [0.76, H * 0.45, H * 0.78],
      [0.54, H * 0.78, H * 0.96],
    ];
    for (const [s, a, c] of steps) {
      add(shell(rect(w * s, d * s), a, c, TW, TH));
      cap(w * s + 0.6, d * s + 0.6, c);
      const n = Math.max(3, Math.round((w * s) / 4.5));
      for (let i = 0; i <= n; i++) {
        for (const e of [1, -1]) {
          k.box(-(w * s) / 2 + ((w * s) / n) * i, a, e * ((d * s) / 2 + 0.12), 0.7, c - a + 0.8, 0.45, tone(steel, 0.3));
          k.box(e * ((w * s) / 2 + 0.12), a, -(d * s) / 2 + ((d * s) / n) * i, 0.45, c - a + 0.8, 0.7, tone(steel, 0.3));
        }
      }
    }
    k.box(0, H * 0.96, 0, w * 0.36, H * 0.05, d * 0.36, tone(steel, 0.2));
    k.cyl(0, H * 1.01, 0, 0.7, H * 0.12, 0xc8ccd0, 0.05, 8);
  } else if (kind === 1) {
    // Slab with vertical fins
    const sw1 = w * 0.94;
    const sd = d * 0.7;
    add(shell(rect(sw1, sd), y0, H, TW, TH));
    const n = Math.round(sw1 / 3);
    for (let i = 0; i <= n; i++) for (const e of [1, -1]) k.box(-sw1 / 2 + (sw1 / n) * i, y0, e * (sd / 2 + 0.3), 0.22, H - y0 + 1.6, 0.7, tone(steel, 0.4));
    for (const e of [1, -1]) k.box(e * (sw1 / 2 + 0.2), y0, 0, 0.6, H - y0 + 1.6, sd + 0.8, tone(steel, 0.15));
    cap(sw1, sd, H);
    plant(sw1, sd, H + 0.3);
    k.box(0, y0 - 0.1, 0, w, 0.25, d, 0x6b8a5a); // planted podium roof
  } else if (kind === 2) {
    // Rounded tower with sun-shade rings
    const pts = rounded(w * 0.92, d * 0.92);
    add(shell(pts, y0, H, TW, TH));
    const ring = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x * 1.035, -z * 1.035)));
    for (let y = y0 + 14; y <= H + 1; y += 14) {
      const e = new THREE.ExtrudeGeometry(ring, { depth: 0.45, bevelEnabled: false });
      e.rotateX(-Math.PI / 2);
      e.translate(0, Math.min(y, H), 0);
      e.deleteAttribute('uv');
      group.add(new THREE.Mesh(e, ringMat(steel)));
    }
    k.cyl(0, H + 0.4, 0, Math.min(w, d) * 0.24, 4, steel, Math.min(w, d) * 0.24, 18);
  } else if (kind === 3) {
    // Tapering, chamfered shaft to a sloped glass crown
    const pts = cutRect(w * 0.94, d * 0.94, Math.min(w, d) * 0.16);
    const seg = 5;
    for (let i = 0; i < seg; i++) {
      const s0 = 1 - 0.3 * (i / seg);
      const s1 = 1 - 0.3 * ((i + 1) / seg);
      add(shell(pts, y0 + ((H - y0) * i) / seg, y0 + ((H - y0) * (i + 1)) / seg, TW, TH, s0, s1));
    }
    add(shell(pts, H, H + H * 0.1, TW, TH, 0.7, 0.18));
    k.cyl(0, H * 1.1, 0, Math.min(w, d) * 0.1, H * 0.13, 0xd4d8dc, 0.05, 8);
  } else if (kind === 4) {
    // Twisting tower
    const pts = cutRect(w * 0.74, d * 0.74, Math.min(w, d) * 0.06);
    const seg = 18;
    const total = Math.PI * 0.42;
    for (let i = 0; i < seg; i++) {
      add(shell(pts, y0 + ((H - y0) * i) / seg, y0 + ((H - y0) * (i + 1)) / seg, TW, TH, 1, 1, (total * i) / seg, (total * (i + 1)) / seg));
    }
    k.cyl(0, H, 0, w * 0.4, 0.5, steel, w * 0.4, 20).cyl(0, H + 0.5, 0, w * 0.2, 4, steel, w * 0.16, 14);
  } else {
    // Two interlocking blocks of different heights
    const a = shell(rect(w * 0.52, d * 0.92), y0, H, TW, TH);
    a.translate(-w * 0.2, 0, 0);
    add(a);
    const c = shell(rect(w * 0.46, d * 0.74), y0, H * 0.76, TW, TH);
    c.translate(w * 0.24, 0, 0);
    add(c);
    k.box(-w * 0.2, H, 0, w * 0.52 + 0.4, 1.4, d * 0.92 + 0.4, steel);
    k.box(w * 0.24, H * 0.76, 0, w * 0.46, 0.3, d * 0.74, 0x6b8a5a);
    k.box(w * 0.045, y0, 0, 0.9, H * 0.9, d * 0.95, tone(steel, 0.3));
    k.cyl(-w * 0.2, H + 1.4, 0, 0.35, H * 0.1, 0xd4d8dc, 0.06, 6);
  }
  group.add(k.mesh(solid(), !sw), g.mesh(glass()), warm.mesh(lobby()));
}

const rings = new Map<number, THREE.MeshStandardMaterial>();
function ringMat(c: number) {
  let m = rings.get(c);
  if (!m) rings.set(c, (m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0.4 })));
  return m;
}

/** Fill `group` with the model of an ordinary building. False when the style is not one of these. */
export function buildArchitecture(group: THREE.Group, b: BuildingCollider, t: WorldTextureSet, sw: boolean): boolean {
  const w = b.maxX - b.minX;
  const d = b.maxZ - b.minZ;
  switch (b.style) {
    case 'house':
    case 'villa':
      buildHomes(group, b, w, d, sw);
      return true;
    case 'townhouse':
    case 'apartment':
    case 'shops':
    case 'diner':
      buildBlock(group, b, w, d, t, sw);
      return true;
    case 'skyscraper':
      buildTower(group, b, w, d, t, sw);
      return true;
    default:
      return false;
  }
}

/** Entrance porches on the four sides of the grander public buildings, whose walls stand back from the plot edge. */
export function addPorticos(group: THREE.Group, b: BuildingCollider) {
  if (!interiorFor(b) || b.doorX !== undefined || b.style === 'house' || b.style === 'villa' || b.style === 'townhouse' || b.style === 'apartment' || b.style === 'shops' || b.style === 'skyscraper') return;
  const k = new Kit();
  const g = new Kit();
  const w = b.maxX - b.minX;
  const d = b.maxZ - b.minZ;
  const stone = tone(b.color, 0.15);
  const deep = Math.min(w, d) * 0.16 + 1;
  for (const side of [0, 1, 2, 3]) {
    const s = side % 2 ? -1 : 1;
    const face = (side < 2 ? d : w) / 2 - 0.3;
    if (side < 2) k.box(0, 0, s * (face - deep / 2), 4.6, 4.2, deep, stone).box(0, 4.2, s * (face - deep / 2), 5.2, 0.4, deep + 0.5, tone(b.color, -0.2));
    else k.box(s * (face - deep / 2), 0, 0, deep, 4.2, 4.6, stone).box(s * (face - deep / 2), 4.2, 0, deep + 0.5, 0.4, 5.2, tone(b.color, -0.2));
    entrance(k, g, side, face, 0, 2.2, 3, tone(b.color, -0.35), b.style === 'mosque' || b.style === 'palace' || b.style === 'church' ? 0x5b3a21 : null, null);
  }
  group.add(k.mesh(solid()), g.mesh(glass()));
}
