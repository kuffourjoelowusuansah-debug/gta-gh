// The International Space Station in metres: pressurised modules you can float through, and everything outside.
// +Z is forward (the visiting-vehicle port), +X is port, +Y points away from the Earth. The modules' centre line is
// 1.35 m above y = 0, which is the "deck" of the cabin.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Parts, body, box, cyl, lathe, rod } from './aircraft';

export const ISS_AXIS = 1.35;
const CEIL = 2.7;

export interface IssModule {
  name: string;
  axis: 'z' | 'x';
  /** Position of the centre line on the other axis. */
  c: number;
  a: number;
  b: number;
  /** Half width of the cabin and radius of the hull. */
  hw: number;
  r: number;
}

export const ISS_MODULES: IssModule[] = [
  { name: 'Harmony', axis: 'z', c: 0, a: 0.9, b: 7.9, hw: 1.45, r: 2.2 },
  { name: 'Destiny Laboratory', axis: 'z', c: 0, a: -7.6, b: 0.5, hw: 1.45, r: 2.2 },
  { name: 'Unity', axis: 'z', c: 0, a: -13.1, b: -8.0, hw: 1.45, r: 2.2 },
  { name: 'Zarya', axis: 'z', c: 0, a: -27.5, b: -15.2, hw: 1.2, r: 2.05 },
  { name: 'Zvezda', axis: 'z', c: 0, a: -40, b: -27.9, hw: 1.35, r: 2.08 },
  { name: 'Kibo Laboratory', axis: 'x', c: 4.4, a: 2.4, b: 13.3, hw: 1.45, r: 2.2 },
  { name: 'Columbus Laboratory', axis: 'x', c: 4.4, a: -9, b: -2.4, hw: 1.45, r: 2.2 },
  { name: 'Tranquility · Cupola', axis: 'x', c: -10.5, a: 2.4, b: 8.9, hw: 1.45, r: 2.2 },
  { name: 'Quest Airlock', axis: 'x', c: -10.5, a: -7.6, b: -2.4, hw: 1.35, r: 2.0 },
];
const HATCH = 0.95;
const CUPOLA = { x: 6, z: -10.5 };

export interface Rect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

const modRect = (m: IssModule): Rect => (m.axis === 'z' ? { minX: m.c - m.hw, maxX: m.c + m.hw, minZ: m.a, maxZ: m.b } : { minX: m.a, maxX: m.b, minZ: m.c - m.hw, maxZ: m.c + m.hw });

/** Every open part of the cabin seen from above: modules and the hatchways between them. */
export const ISS_FLOOR: Rect[] = [
  ...ISS_MODULES.map(modRect),
  { minX: -HATCH, maxX: HATCH, minZ: -28.2, maxZ: 7.9 },
  { minX: -2.6, maxX: 2.6, minZ: 4.4 - HATCH, maxZ: 4.4 + HATCH },
  { minX: -2.6, maxX: 2.6, minZ: -10.5 - HATCH, maxZ: -10.5 + HATCH },
];

/** Nearest place inside the cabin that keeps `inset` clear of the walls. */
export function clampToIss(x: number, z: number, inset = 0.42): { x: number; z: number } {
  let best = { x, z };
  let d = Infinity;
  for (const r of ISS_FLOOR) {
    // hatchways run into the modules they join, so only their sides need the inset
    const long = r.maxX - r.minX > r.maxZ - r.minZ;
    const hatch = Math.min(r.maxX - r.minX, r.maxZ - r.minZ) < 2;
    const ix = hatch && long ? 0 : inset;
    const iz = hatch && !long ? inset * 0.9 : inset;
    const cx = Math.max(r.minX + ix, Math.min(r.maxX - ix, x));
    const cz = Math.max(r.minZ + (hatch && !long ? 0 : iz), Math.min(r.maxZ - (hatch && !long ? inset : iz), z));
    const q = (cx - x) ** 2 + (cz - z) ** 2;
    if (q < d) {
      d = q;
      best = { x: cx, z: cz };
    }
  }
  return best;
}

export const insideIss = (x: number, z: number, inset = 0.2) => {
  const c = clampToIss(x, z, inset);
  return Math.abs(c.x - x) < 1e-6 && Math.abs(c.z - z) < 1e-6;
};

export function issModuleAt(x: number, z: number): string {
  let best = ISS_MODULES[0];
  let d = Infinity;
  for (const m of ISS_MODULES) {
    const r = modRect(m);
    const q = Math.max(r.minX - x, 0, x - r.maxX) + Math.max(r.minZ - z, 0, z - r.maxZ);
    if (q < d) {
      d = q;
      best = m;
    }
  }
  return best.name;
}

/** Keep a spacewalker outside the hull, truss and arrays' masts. */
export function pushOutOfIss(p: { x: number; y: number; z: number }, r = 0.6): boolean {
  let hit = false;
  const seg = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, rad: number) => {
    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;
    const t = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.y - ay) * dy + (p.z - az) * dz) / (dx * dx + dy * dy + dz * dz)));
    const ox = p.x - ax - dx * t;
    const oy = p.y - ay - dy * t;
    const oz = p.z - az - dz * t;
    const l = Math.hypot(ox, oy, oz) || 1;
    if (l < rad + r) {
      hit = true;
      p.x += (ox / l) * (rad + r - l);
      p.y += (oy / l) * (rad + r - l);
      p.z += (oz / l) * (rad + r - l);
    }
  };
  seg(0, ISS_AXIS, -41, 0, ISS_AXIS, 16, 2.15);
  seg(-9, ISS_AXIS, 4.4, 17, ISS_AXIS, 4.4, 2.15);
  seg(-8, ISS_AXIS, -10.5, 13, ISS_AXIS, -10.5, 2.15);
  seg(-54, TRUSS_Y, TRUSS_Z, 54, TRUSS_Y, TRUSS_Z, 1.9);
  return hit;
}

const TRUSS_Y = 6.4;
const TRUSS_Z = -3.6;

// ------------------------------------------------------------------ materials

/** White blankets and debris shields: stitched panels, faint stains. */
function hullMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.18 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; varying vec3 vNn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vNn = normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vP; varying vec3 vNn;
float h13(vec3 p){ p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
vec3 q = vP / vec3(0.92, 0.7, 0.92); vec3 e = abs(fract(q) - 0.5); vec3 w = fwidth(q) * 1.2 + 0.018;
vec3 ln = smoothstep(0.5 - w, vec3(0.5), e) * step(abs(vNn), vec3(0.85));
float seam = max(ln.x, max(ln.y, ln.z)) * clamp(1.0 - fwidth(q.z + q.x) * 1.5, 0.0, 1.0);
float cell = h13(floor(q) + 0.5);
diffuseColor.rgb *= (0.9 + 0.14 * cell) * (1.0 - seam * 0.42);`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + (vec3(h13(floor(vP * 9.0)), h13(floor(vP * 9.0) + 3.1), h13(floor(vP * 9.0) + 7.7)) - 0.5) * 0.09);');
  };
  return m;
}

function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, repeat?: [number, number]) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}

// ------------------------------------------------------------------ outside

export function buildIssExterior(visitor: boolean): THREE.Group {
  const g = new THREE.Group();
  const hull = hullMaterial();
  const metal = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.75, roughness: 0.38, side: THREE.DoubleSide });
  const dull = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.1, roughness: 0.8, side: THREE.DoubleSide });
  const H = new Parts();
  const M = new Parts();
  const D = new Parts();
  const Y = ISS_AXIS;
  /** A turned body lying along an axis: [radius, distance]. */
  const turn = (pts: Array<[number, number]>, axis: 'z' | 'x' | 'y', color: number, x: number, y: number, z: number, P = H) => {
    const l = lathe(pts, 40);
    if (axis === 'z') l.rotateX(Math.PI / 2);
    if (axis === 'x') l.rotateZ(-Math.PI / 2);
    // rotation flips nothing: outside stays outside
    P.add(l, color, x, y, z);
  };
  const rail = (m: IssModule, ang: number, from: number, to: number) => {
    const rr = m.r + 0.1;
    const u = Math.cos(ang) * rr;
    const v = Math.sin(ang) * rr;
    const pt = (s: number, k = 1): [number, number, number] => (m.axis === 'z' ? [m.c + u * k, Y + v * k, s] : [s, Y + v * k, m.c + u * k]);
    rod(M, 0xd8b24a, pt(from), pt(to), 0.022, 5);
    for (const s of [from, to]) rod(M, 0xc9ced4, pt(s), pt(s, m.r / rr), 0.022, 5);
  };
  const shell = (m: IssModule, col: number) => {
    const { a, b, r } = m;
    // end cones, rings and a slightly proud debris shield
    turn([[1.05, a - 0.35], [1.2, a - 0.3], [r * 0.93, a + 0.25], [r * 0.95, a + 0.35], [r, a + 0.4], [r, b - 0.4], [r * 0.95, b - 0.35], [r * 0.93, b - 0.25], [1.2, b + 0.3], [1.05, b + 0.35]].map(([q, d]) => [q, d] as [number, number]).reverse().reverse(), m.axis, col, m.axis === 'z' ? m.c : 0, Y, m.axis === 'z' ? 0 : m.c);
    const overCupola = m.name.startsWith('Tranq');
    for (const d of overCupola ? [a + 0.42, b - 0.42] : [a + 0.42, (a + b) / 2, b - 0.42]) {
      const t = new THREE.TorusGeometry(r + 0.012, 0.045, 6, 44);
      if (m.axis === 'x') t.rotateY(Math.PI / 2);
      M.add(t, 0xb9bfc6, m.axis === 'z' ? m.c : d, Y, m.axis === 'z' ? d : m.c);
    }
    const n = Math.max(1, Math.floor((b - a - 1) / 1.7));
    for (const ang of overCupola ? [0.7, 2.4] : [0.7, 2.4, 3.9, 5.5]) for (let k = 0; k < n; k++) rail(m, ang, a + 0.7 + k * 1.7, a + 1.75 + k * 1.7);
  };
  for (const m of ISS_MODULES) {
    if (m.name === 'Zarya' || m.name === 'Zvezda' || m.name.startsWith('Quest')) continue;
    shell(m, m.name.startsWith('Kibo') ? 0xe3e5e8 : m.name.startsWith('Columbus') ? 0xd5d9de : 0xe9e9e6);
  }
  // forward adapter with its docking ring
  turn([[1.15, 8.2], [1.0, 8.8], [0.82, 9.6], [0.8, 10.0], [0.62, 10.0]], 'z', 0x3a3d42, 0, Y, 0, D);
  turn([[0.86, 9.75], [0.9, 9.95], [0.7, 10.02]], 'z', 0xc9ced4, 0, Y, 0, M);
  // adapter between Unity and Zarya
  turn([[1.2, -15.4], [1.12, -14.8], [0.95, -14.0], [1.15, -13.2]], 'z', 0x34373c, 0, Y, 0, D);
  // Zarya: grey-green blankets, propellant tanks strapped to its sides
  turn([[0.9, -27.8], [1.5, -27.5], [2.03, -26.6], [2.05, -20.4], [2.0, -20.1], [2.0, -15.9], [1.2, -15.0]], 'z', 0xc9cbc2, 0, Y, 0);
  for (let k = 0; k < 8; k++) {
    const an = (k / 8) * Math.PI * 2 + 0.4;
    turn([[0.02, -19.7], [0.2, -19.4], [0.24, -18.8], [0.24, -17.2], [0.2, -16.7], [0.02, -16.4]], 'z', k % 2 ? 0x8d9a86 : 0xb7b9ae, Math.cos(an) * 2.12, Y + Math.sin(an) * 2.12, 0);
  }
  // Zvezda: narrow forward sphere, stepped body, engines at the back
  turn([[1.0, -41.0], [1.5, -40.6], [2.12, -40.1], [2.22, -39.6], [2.22, -34.2], [2.11, -33.4], [2.11, -28.3], [1.2, -27.6]], 'z', 0xdcdcd4, 0, Y, 0);
  for (const s of [-1, 1]) turn([[0.3, -42.0], [0.24, -41.6], [0.12, -41.1]], 'z', 0x6d6a66, s * 1.55, Y - 0.6, 0, M);
  // Quest: wide equipment lock, slim crew lock, gas tanks
  turn([[1.0, -8.9], [1.02, -7.9], [2.1, -7.6], [2.14, -5.0], [2.09, -4.6], [2.09, -2.5], [1.15, -2.0]], 'x', 0xe6e6e2, 0, Y, -10.5);
  for (const [dy, dz] of [[2.35, -0.9], [2.35, 0.9]]) turn([[0.02, -7.0], [0.4, -6.8], [0.5, -6.3], [0.4, -5.8], [0.02, -5.6]], 'x', 0xf1f1ef, 0, Y + dy, -10.5 + dz);
  // cupola: a dome of shuttered windows looking straight down
  turn([[1.35, Y - 2.05], [1.42, Y - 2.35]], 'y', 0xc9ced4, CUPOLA.x, 0, CUPOLA.z, M);
  for (let k = 0; k < 6; k++) {
    const an = (k / 6) * Math.PI * 2;
    const s = box(1.0, 0.04, 0.62);
    s.translate(0, 0, 0.36);
    s.rotateX(0.5);
    s.translate(0, 0, 1.45);
    s.rotateY(an);
    D.add(s, 0xe8e8e4, CUPOLA.x, Y - 2.35, CUPOLA.z);
  }
  // Leonardo storage module and Bishop airlock on Tranquility
  turn([[1.1, 9.3], [2.1, 9.8], [2.12, 13.0], [1.4, 13.5], [0.02, 13.6]].reverse().map((p) => p as [number, number]).reverse(), 'x', 0xdedfdc, 0, Y, -10.5);
  // Kibo: storage module on top, open experiment platform, small robot arm
  turn([[0.02, 0], [1.9, 0.25], [2.18, 0.7], [2.18, 3.5], [1.9, 3.9], [0.02, 4.05]], 'y', 0xe2e4e6, 4.9, Y + 2.35, 4.4);
  H.add(box(5.2, 1.0, 3.9), 0xd9dcdf, 16.6, Y - 0.55, 4.4);
  for (let k = 0; k < 9; k++) {
    const sx = 14.8 + (k % 3) * 1.75;
    const sz = 4.4 + (Math.floor(k / 3) - 1) * 1.35;
    (k % 4 === 1 ? M : H).add(box(1.1, 0.7 + (k % 3) * 0.28, 1.0), k % 4 === 1 ? 0xd9a441 : 0xf0f0ee, sx, Y + 0.3 + (k % 3) * 0.14, sz);
  }
  rod(H, 0xf0f0ee, [13.6, Y + 1.7, 5.3], [16.4, Y + 3.0, 5.7], 0.13, 10);
  rod(H, 0xf0f0ee, [16.4, Y + 3.0, 5.7], [19.6, Y + 1.8, 5.2], 0.13, 10);
  // Columbus payload boxes
  for (const dz of [-0.9, 0.9]) M.add(box(1.0, 1.1, 1.2), 0xd9a441, -9.9, Y + 0.3, 4.4 + dz);

  // ---- integrated truss: four longerons, battens and diagonals, equipment inside
  const T = 1.55;
  const bay = 2.7;
  for (const [sy, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) rod(M, 0xc3c8ce, [-54, TRUSS_Y + sy * T, TRUSS_Z + sz * T], [54, TRUSS_Y + sy * T, TRUSS_Z + sz * T], 0.09, 6);
  for (let k = 0; k <= 40; k++) {
    const x = -54 + k * bay;
    for (const s of [-1, 1]) {
      rod(M, 0xaab0b7, [x, TRUSS_Y - T, TRUSS_Z + s * T], [x, TRUSS_Y + T, TRUSS_Z + s * T], 0.055, 5);
      rod(M, 0xaab0b7, [x, TRUSS_Y + s * T, TRUSS_Z - T], [x, TRUSS_Y + s * T, TRUSS_Z + T], 0.055, 5);
      if (k < 40) {
        const f = k % 2 ? 1 : -1;
        rod(M, 0xaab0b7, [x, TRUSS_Y - f * T, TRUSS_Z + s * T], [x + bay, TRUSS_Y + f * T, TRUSS_Z + s * T], 0.045, 5);
        rod(M, 0xaab0b7, [x, TRUSS_Y + s * T, TRUSS_Z - f * T], [x + bay, TRUSS_Y + s * T, TRUSS_Z + f * T], 0.045, 5);
      }
    }
    if (k < 40 && k % 3 !== 1) H.add(box(1.5 + (k % 4) * 0.3, 1.1 + (k % 5) * 0.25, 1.7), k % 7 === 3 ? 0xc99a3c : 0xe4e5e4, x + bay / 2, TRUSS_Y + ((k * 7) % 5) * 0.1 - 0.2, TRUSS_Z);
  }
  // struts down to Destiny
  for (const sx of [-1, 1]) for (const dz of [-1.4, 1.4]) rod(M, 0xc3c8ce, [sx * 1.6, TRUSS_Y - T, TRUSS_Z + dz], [sx * 0.95, Y + 1.95, TRUSS_Z + dz * 1.6], 0.11, 8);
  // rail cart, and the big robot arm on it reaching out over the laboratories
  H.add(box(3.2, 0.7, 2.6), 0xe9e9e6, 6, TRUSS_Y - 0.2, TRUSS_Z + T + 0.6);
  const arm: Array<[number, number, number]> = [[6, TRUSS_Y + 0.4, TRUSS_Z + 2.7], [6, TRUSS_Y + 1.3, TRUSS_Z + 3.2], [9.2, TRUSS_Y + 5.4, TRUSS_Z + 7.6], [4.6, TRUSS_Y + 2.2, TRUSS_Z + 13.0], [4.6, TRUSS_Y + 1.2, TRUSS_Z + 13.6]];
  for (let k = 0; k < arm.length - 1; k++) rod(H, 0xf4f4f1, arm[k], arm[k + 1], k === 1 || k === 2 ? 0.19 : 0.24, 14);
  for (const q of arm) M.add(new THREE.SphereGeometry(0.32, 14, 10), 0xc9ced4, q[0], q[1], q[2]);

  // ---- radiators: folded white panels hanging aft
  for (const sx of [-1, 1]) {
    for (const o of [-3.7, 0, 3.7]) {
      const x = sx * 15 + o;
      for (let k = 0; k < 8; k++) {
        const p = box(3.3, 0.05, 2.75);
        p.rotateX(k % 2 ? 0.09 : -0.09);
        D.add(p, 0xf6f6f3, x, TRUSS_Y - 0.6, TRUSS_Z - 3.6 - k * 2.78);
      }
      for (const e of [-1.2, 1.2]) rod(M, 0xb0b6bc, [x + e, TRUSS_Y - 0.75, TRUSS_Z - 1.6], [x + e, TRUSS_Y - 0.75, TRUSS_Z - 25], 0.04, 5);
    }
  }
  // ---- small Russian arrays and docked craft
  const cells = canvasTex(256, 256, (c) => {
    c.fillStyle = '#0d1430';
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 8; i++) {
      for (let j = 0; j < 8; j++) {
        const s = (i * 5 + j * 3) % 4;
        c.fillStyle = ['#1a2350', '#1d2859', '#161e47', '#202b60'][s];
        c.beginPath();
        c.roundRect(i * 32 + 1.5, j * 32 + 1.5, 29, 29, 5);
        c.fill();
        c.fillStyle = 'rgba(190,200,230,0.24)';
        for (const o of [9, 16, 23]) c.fillRect(i * 32 + 2, j * 32 + o, 28, 0.8);
      }
    }
    c.fillStyle = '#c08a3a';
    c.fillRect(0, 0, 256, 1.6);
    c.fillRect(0, 128, 256, 1.6);
  });
  cells.wrapS = cells.wrapT = THREE.RepeatWrapping;
  const solarFront = new THREE.MeshPhysicalMaterial({ map: cells, metalness: 0.35, roughness: 0.28, clearcoat: 0.6, emissive: 0x0a1233, emissiveIntensity: 0.35 });
  const solarBack = new THREE.MeshStandardMaterial({ color: 0xb9762f, metalness: 0.35, roughness: 0.55 });
  const front: THREE.BufferGeometry[] = [];
  const back: THREE.BufferGeometry[] = [];
  const mtx = new THREE.Matrix4();
  /** Blanket in the XZ plane tilted about its long (z) axis. */
  const blanket = (w: number, l: number, x: number, y: number, z: number, tilt: number) => {
    for (const side of [1, -1]) {
      const p = new THREE.PlaneGeometry(w, l, 1, 1);
      const uv = p.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / 2.3, (uv.getY(i) * l) / 2.3);
      p.rotateX((-side * Math.PI) / 2);
      p.translate(0, side * 0.012, 0);
      p.applyMatrix4(mtx.makeRotationZ(tilt));
      p.translate(x, y, z);
      (side > 0 ? front : back).push(p);
    }
  };
  for (const s of [-1, 1]) {
    // Zvezda's pair
    blanket(1, 1, 0, -400, 0, 0);
    for (const zc of [-37.2]) {
      const p = new THREE.PlaneGeometry(12, 3.2);
      const uv = p.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 5, uv.getY(i) * 1.4);
      p.rotateX(-Math.PI / 2);
      const q = p.clone().rotateX(Math.PI);
      front.push(p.translate(s * 9.6, Y + 0.1, zc));
      back.push(q.translate(s * 9.6, Y + 0.09, zc));
      rod(M, 0xb9bfc6, [s * 1.9, Y + 0.05, zc], [s * 15.6, Y + 0.05, zc], 0.07, 6);
    }
  }
  /** Soyuz or Progress seen from outside: orbital module, descent module, service module and arrays. */
  const soyuz = (place: (o: THREE.BufferGeometry) => THREE.BufferGeometry) => {
    const add = (o: THREE.BufferGeometry, c: number, P = H) => P.add(place(o), c);
    add(lathe([[0.35, 0], [0.5, 0.25], [1.05, 0.7], [1.13, 1.5], [0.95, 2.3], [0.6, 2.55]], 26), 0x6f7a63);
    add(lathe([[0.6, 2.55], [0.85, 2.7], [1.08, 3.6], [1.1, 4.4]], 26), 0x6f7a63);
    add(lathe([[1.1, 4.4], [1.1, 5.9], [1.3, 6.6], [1.3, 7.0], [0.3, 7.05]], 26), 0xd9d8d0);
    add(lathe([[0.12, 6.95], [0.28, 7.35]], 16), 0x6d6a66, M);
    for (const s of [-1, 1]) {
      const p = box(4.0, 1.4, 0.04);
      p.translate(s * 3.3, 5.6, 0);
      add(p, 0x1a2350, D);
    }
  };
  // below Zarya on the Rassvet module, and at the very back
  turn([[1.0, Y - 5.8], [1.1, Y - 5.4], [1.1, Y - 2.6], [0.8, Y - 2.0]], 'y', 0xd4d3c8, 0, 0, -17.2);
  soyuz((o) => o.rotateX(Math.PI).translate(0, Y - 5.9, -17.2));
  soyuz((o) => o.rotateX(-Math.PI / 2).rotateZ(0.6).translate(0, Y, -41.2));
  // Poisk with another airlock, on top of Zvezda
  turn([[0.8, Y + 1.4], [1.15, Y + 2.0], [1.15, Y + 4.4], [0.6, Y + 5.0], [0.02, Y + 5.1]], 'y', 0xd4d3c8, 0, 0, -29.6);
  // Nauka laboratory below Zvezda
  turn([[0.8, Y - 11.4], [1.6, Y - 11.0], [2.05, Y - 9.8], [2.05, Y - 5.2], [1.45, Y - 4.2], [1.4, Y - 2.4], [0.9, Y - 1.8]], 'y', 0xd9d8cc, 0, 0, -29.6);

  // ---- eight main array wings on their rotating joints
  for (const sx of [-1, 1]) {
    for (const x0 of [35, 49.5]) {
      const x = sx * x0;
      const tilt = sx * 0.42;
      for (const sz of [-1, 1]) {
        const z0 = TRUSS_Z + sz * 3.0;
        for (const o of [-1, 1]) {
          const dx = o * 2.85;
          blanket(4.6, 33, x + dx * Math.cos(tilt), TRUSS_Y + dx * Math.sin(tilt), z0 + sz * 17.4, tilt);
          H.add(box(4.8, 0.32, 0.4).applyMatrix4(mtx.makeRotationZ(tilt)), 0xe6e6e2, x + dx * Math.cos(tilt), TRUSS_Y + dx * Math.sin(tilt), z0 + sz * 0.7);
          H.add(box(4.7, 0.16, 0.24).applyMatrix4(mtx.makeRotationZ(tilt)), 0xe6e6e2, x + dx * Math.cos(tilt), TRUSS_Y + dx * Math.sin(tilt), z0 + sz * 34.0);
        }
        // folding mast: three battened rods
        for (const [mx, my] of [[-0.35, -0.2], [0.35, -0.2], [0, 0.4]]) rod(M, 0xd9dde1, [x + mx, TRUSS_Y + my, z0 - sz * 1.4], [x + mx, TRUSS_Y + my, z0 + sz * 34], 0.035, 5);
        for (let k = 0; k < 22; k++) {
          const z = z0 + sz * k * 1.55;
          rod(M, 0xc3c8ce, [x - 0.35, TRUSS_Y - 0.2, z], [x + 0.35, TRUSS_Y - 0.2, z], 0.02, 4);
          rod(M, 0xc3c8ce, [x + 0.35, TRUSS_Y - 0.2, z], [x, TRUSS_Y + 0.4, z + sz * 0.7], 0.02, 4);
        }
      }
      // radiator of each power module
      for (let k = 0; k < 5; k++) D.add(box(2.6, 2.3, 0.05), 0xf6f6f3, x + sx * 2.6, TRUSS_Y - 3 - k * 2.35, TRUSS_Z);
    }
    // big gear of the alpha joint
    const j = new THREE.TorusGeometry(1.55, 0.14, 8, 36);
    j.rotateY(Math.PI / 2);
    M.add(j, 0xe6e6e2, sx * 27.5, TRUSS_Y, TRUSS_Z);
  }
  // antennas
  const dish = lathe([[0.03, 0], [0.4, 0.07], [0.75, 0.24], [0.92, 0.4]], 26);
  dish.rotateX(-0.5);
  D.add(dish, 0xf1f1ef, 2.2, TRUSS_Y + 3.4, TRUSS_Z);
  rod(M, 0xb9bfc6, [2.2, TRUSS_Y + 1.5, TRUSS_Z], [2.2, TRUSS_Y + 3.4, TRUSS_Z], 0.06, 6);

  if (visitor) {
    // crew capsule on the forward port, its nose cap swung open
    turn([[0.75, 10.05], [1.0, 10.5], [1.5, 11.6], [1.86, 12.9], [2.0, 13.8], [2.0, 14.1]], 'z', 0xf4f4f2, 0, Y, 0);
    turn([[1.84, 14.1], [1.84, 17.6], [0.3, 17.6]], 'z', 0xe2e4e6, 0, Y, 0);
    D.add(cyl(1.86, 1.86, 3.3, 36, true).rotateX(Math.PI / 2), (x) => (x > 0 ? 0x10182e : 0xdfe1e3), 0, Y, 15.9);
    H.add(body([[-0.9, 0.05, 0.05, 0], [-0.3, 0.6, 0.2, 0], [0.4, 0.75, 0.3, 0], [0.8, 0.1, 0.1, 0]], 12, 16).rotateX(1.2), 0xf4f4f2, 0, Y + 1.7, 10.4);
    for (let k = 0; k < 4; k++) {
      const an = k * (Math.PI / 2) + Math.PI / 4;
      const f = box(0.06, 1.0, 2.2);
      f.translate(0, 2.3, 16.3);
      f.rotateZ(an);
      D.add(f, 0x1b1e23, 0, Y, 0);
    }
    for (const an of [0.5, Math.PI - 0.5]) {
      const w = new THREE.CircleGeometry(0.25, 20);
      w.rotateY(Math.PI / 2);
      w.rotateY(0.34);
      w.rotateZ(an);
      w.translate(Math.cos(an) * 1.63, Math.sin(an) * 1.63, 11.95);
      D.add(w, 0x0a0f18, 0, Y, 0);
    }
  }
  const hm = H.mesh(hull);
  g.add(hm, M.mesh(metal, false), D.mesh(dull, false));
  g.add(new THREE.Mesh(mergeGeometries(front, false)!, solarFront), new THREE.Mesh(mergeGeometries(back, false)!, solarBack));
  return g;
}

// ------------------------------------------------------------------ inside

/** Rack fronts: eight designs side by side. */
function rackAtlas() {
  const S = 512;
  return canvasTex(S * 4, S * 2, (c) => {
    let seed = 7;
    const R = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const pick = <T,>(l: T[]) => l[Math.floor(R() * l.length)];
    const drawer = (x: number, y: number, w: number, h: number, col: string) => {
      c.fillStyle = col;
      c.beginPath();
      c.roundRect(x, y, w, h, 6);
      c.fill();
      c.strokeStyle = 'rgba(40,46,54,0.55)';
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.35)';
      c.fillRect(x + 4, y + 3, w - 8, 3);
      c.fillStyle = '#5b6470';
      for (const [a, b] of [[8, 8], [w - 12, 8], [8, h - 12], [w - 12, h - 12]]) c.fillRect(x + a, y + b, 4, 4);
    };
    const label = (x: number, y: number, w: number) => {
      c.fillStyle = '#fdfdfb';
      c.fillRect(x, y, w, 13);
      c.fillStyle = '#23272d';
      for (let q = x + 3; q < x + w - 5; q += 5 + R() * 4) c.fillRect(q, y + 4, 3 + R() * 2, 5);
    };
    for (let t = 0; t < 8; t++) {
      const X = (t % 4) * S;
      const Yy = Math.floor(t / 4) * S;
      c.save();
      c.translate(X, Yy);
      c.beginPath();
      c.rect(0, 0, S, S);
      c.clip();
      c.fillStyle = ['#d9dcda', '#cfd4d6', '#dcd8cc', '#d4d8dc'][t % 4];
      c.fillRect(0, 0, S, S);
      if (t === 0 || t === 1 || t === 5) {
        // instrument drawers with screens
        let y = 14;
        while (y < S - 60) {
          const h = 60 + R() * 70;
          const split = R() < 0.6;
          const cols = split ? [14, S / 2 + 4] : [14];
          for (const x of cols) {
            const w = split ? S / 2 - 22 : S - 28;
            drawer(x, y, w, h - 8, pick(['#e6e8e7', '#c5cbd0', '#b2bac1', '#3b434c', '#dfe2e0']));
            label(x + 16, y + 14, 60 + R() * 40);
            const k = R();
            if (k < 0.35 && h > 80) {
              c.fillStyle = '#0a121c';
              c.fillRect(x + w * 0.45, y + 14, w * 0.45, h - 36);
              c.fillStyle = pick(['#54d3a4', '#5ab6ff', '#ffd166']);
              for (let r = 0; r < 5; r++) c.fillRect(x + w * 0.47, y + 20 + r * 9, w * (0.1 + R() * 0.28), 3);
            } else {
              for (let r = 0; r < 6; r++) {
                c.fillStyle = pick(['#30363d', '#e34d3d', '#4fc37a', '#f2c14e', '#8c96a0']);
                c.beginPath();
                c.arc(x + w * 0.5 + r * 15, y + h * 0.55, 4.5, 0, 7);
                c.fill();
              }
            }
          }
          y += h;
        }
      } else if (t === 2 || t === 6) {
        // white cargo bags held by straps
        for (let i = 0; i < 3; i++) {
          for (let j = 0; j < 4; j++) {
            const x = 12 + i * 165;
            const y = 12 + j * 124;
            const gr = c.createLinearGradient(x, y, x, y + 114);
            gr.addColorStop(0, '#f7f6f1');
            gr.addColorStop(1, '#c9c7bd');
            c.fillStyle = gr;
            c.beginPath();
            c.roundRect(x, y, 156, 114, 22);
            c.fill();
            c.strokeStyle = 'rgba(90,88,78,0.5)';
            c.lineWidth = 2;
            c.stroke();
            label(x + 40, y + 30 + R() * 24, 70);
            c.fillStyle = '#3f6fb0';
            c.fillRect(x + 70, y, 14, 114);
          }
        }
        c.strokeStyle = 'rgba(240,150,40,0.8)';
        c.lineWidth = 7;
        for (const y of [128, 252, 376]) {
          c.beginPath();
          c.moveTo(0, y);
          c.lineTo(S, y + 4);
          c.stroke();
        }
      } else if (t === 3) {
        // glove box and big workbench
        drawer(16, 16, S - 32, 250, '#e9ebea');
        c.fillStyle = '#9fc7d8';
        c.beginPath();
        c.roundRect(60, 44, S - 120, 150, 26);
        c.fill();
        for (const x of [160, 352]) {
          c.fillStyle = '#d8d2c2';
          c.beginPath();
          c.arc(x, 214, 38, 0, 7);
          c.fill();
          c.fillStyle = '#7c786c';
          c.beginPath();
          c.arc(x, 214, 25, 0, 7);
          c.fill();
        }
        for (let i = 0; i < 4; i++) drawer(16 + i * 121, 282, 114, 214, i % 2 ? '#c6ccd2' : '#e2e4e2');
        label(180, 24, 150);
      } else if (t === 4) {
        // soft blue panels with straps and pockets
        for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) drawer(12 + i * 248, 12 + j * 165, 240, 156, j % 2 ? '#7f9cc0' : '#a9bbd0');
        for (let i = 0; i < 5; i++) label(40 + (i % 2) * 250, 40 + i * 90, 90);
      } else {
        // smooth lockers
        for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) drawer(10 + i * 248, 10 + j * 124, 242, 116, t === 7 ? '#dcd9b8' : '#e8eae8');
        for (let i = 0; i < 4; i++) label(150 + (i % 2) * 180, 60 + i * 120, 70);
      }
      c.restore();
    }
  });
}

export interface IssInterior {
  group: THREE.Group;
  /** Loose items that drift. */
  floaters: Array<{ mesh: THREE.Object3D; x: number; y: number; z: number; p: number }>;
}

export function buildIssInterior(): IssInterior {
  const g = new THREE.Group();
  const map = rackAtlas();
  const rackMat = new THREE.MeshStandardMaterial({ map, roughness: 0.65, metalness: 0.05, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.05 });
  const plain = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.08, side: THREE.DoubleSide, emissive: 0x20242a, emissiveIntensity: 0.2 });
  const metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.75, side: THREE.DoubleSide });
  const lightMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff8ea, emissiveIntensity: 1.7 });
  const screenMat = new THREE.MeshStandardMaterial({ color: 0x0a1420, emissive: 0x4fa8e8, emissiveIntensity: 0.9 });
  const racks: THREE.BufferGeometry[] = [];
  const lights: THREE.BufferGeometry[] = [];
  const screens: THREE.BufferGeometry[] = [];
  const P = new Parts();
  const M = new Parts();
  const V = new THREE.Vector3();
  const strip = (o: THREE.BufferGeometry) => {
    const n = o.index ? o.toNonIndexed() : o;
    n.deleteAttribute('uv');
    return n;
  };
  for (const [mi, m] of ISS_MODULES.entries()) {
    const russian = m.name === 'Zarya' || m.name === 'Zvezda';
    const len = m.b - m.a;
    const n = Math.round(len / 1.08);
    const bw = len / n;
    const mid = (m.a + m.b) / 2;
    // local frame: s along the module, u across, y up
    const put = (o: THREE.BufferGeometry, s: number, u: number, y: number) => {
      if (m.axis === 'x') o.rotateY(Math.PI / 2);
      return o.translate(m.axis === 'z' ? m.c + u : s, y, m.axis === 'z' ? s : m.c - u);
    };
    const world = (s: number, u: number): [number, number] => (m.axis === 'z' ? [m.c + u, s] : [s, m.c - u]);
    for (let k = 0; k < n; k++) {
      const s = m.a + (k + 0.5) * bw;
      // which hatches or windows interrupt this bay
      for (const wall of [0, 1, 2, 3]) {
        // 0 left, 1 right, 2 deck, 3 overhead
        const u = wall === 0 ? -m.hw : m.hw;
        const [wx, wz] = world(s, wall < 2 ? u : 0);
        if (wall < 2 && m.axis === 'z' && ((Math.abs(wz - 4.4) < HATCH + bw * 0.5 - 0.05 && m.name === 'Harmony') || (Math.abs(wz + 10.5) < HATCH + bw * 0.5 - 0.05 && m.name === 'Unity'))) continue;
        if (wall === 2 && Math.hypot(wx - CUPOLA.x, wz - CUPOLA.z) < 1.35) continue;
        const tile = russian ? [7, 6, 2, 7, 4][(k * 3 + wall + mi) % 5] : wall === 2 ? [4, 7, 4, 2][(k + mi) % 4] : [0, 1, 3, 5, 2, 6, 1, 0][(k * 5 + wall * 3 + mi) % 8];
        const w = bw - 0.07;
        const h = wall < 2 ? CEIL - 0.62 : m.hw * 2 - 0.62;
        const p = new THREE.PlaneGeometry(w, h, 1, 6);
        const pos = p.attributes.position;
        const uv = p.attributes.uv;
        for (let i = 0; i < pos.count; i++) {
          const q = pos.getY(i) / (h / 2);
          pos.setZ(i, -0.1 * (1 - q * q) * 1.0); // racks are slightly hollow
          uv.setXY(i, ((tile % 4) + 0.01 + uv.getX(i) * 0.98) / 4, 1 - (Math.floor(tile / 4) + 0.01 + (1 - uv.getY(i)) * 0.98) / 2);
        }
        p.computeVertexNormals();
        if (wall === 0) p.rotateY(Math.PI / 2);
        else if (wall === 1) p.rotateY(-Math.PI / 2);
        else {
          p.rotateY(Math.PI / 2);
          p.rotateZ(wall === 2 ? 0 : 0);
          // lay flat: width along the module
          p.rotateZ(wall === 2 ? Math.PI / 2 : -Math.PI / 2);
        }
        racks.push(put(p, s, wall < 2 ? u : 0, wall < 2 ? CEIL / 2 : wall === 2 ? 0.0 : CEIL));
      }
      // frame posts between bays
      for (const u of [-m.hw + 0.01, m.hw - 0.01]) {
        const at = m.a + k * bw;
        const [, wz] = world(at, u);
        if (m.axis === 'z' && ((m.name === 'Harmony' && Math.abs(wz - 4.4) < HATCH) || (m.name === 'Unity' && Math.abs(wz + 10.5) < HATCH))) continue;
        P.add(put(box(0.05, CEIL - 0.5, 0.07), at, u, CEIL / 2), 0xb4bac0);
      }
    }
    // liner behind the racks so no gap opens onto space
    const line = (s0: number, s1: number, wall: number) => {
      const u = m.hw + 0.13;
      const o = wall < 2 ? box(0.01, CEIL + 0.26, s1 - s0) : box(u * 2, 0.01, s1 - s0);
      P.add(put(o, (s0 + s1) / 2, wall === 0 ? -u : wall === 1 ? u : 0, wall < 2 ? CEIL / 2 : wall === 2 ? -0.13 : CEIL + 0.13), 0x8d959d);
    };
    const gap = m.name === 'Harmony' ? 4.4 : m.name === 'Unity' ? -10.5 : null;
    for (const wall of [0, 1, 2, 3]) {
      const cut = wall < 2 && gap !== null ? [gap - HATCH, gap + HATCH] : wall === 2 && m.name.startsWith('Tranq') ? [CUPOLA.x - 1.5, CUPOLA.x + 1.5] : null;
      if (cut) {
        line(m.a, cut[0], wall);
        line(cut[1], m.b, wall);
      } else line(m.a, m.b, wall);
    }
    // corner standoffs: light strips above, cable trays and air ducts below
    for (const su of [-1, 1]) {
      for (const top of [true, false]) {
        const y = top ? CEIL - 0.16 : 0.16;
        const f = box(0.44, 0.03, len);
        f.rotateZ(su * (top ? 1 : -1) * -0.785);
        P.add(put(f, mid, su * (m.hw - 0.16), y), top ? 0xe4e6e6 : 0xc9cdd0);
        if (top) {
          for (let k = 0; k < Math.floor(len / 1.9); k++) {
            const l = box(0.17, 0.03, 1.2);
            l.rotateZ(su * -0.785);
            lights.push(strip(put(l, m.a + 0.95 + k * 1.9, su * (m.hw - 0.185), y - 0.025)));
          }
        } else {
          for (const [o, col] of [[0.05, 0x3a4048], [0.1, 0xd6d8d8], [0.15, 0x456fa8]] as Array<[number, number]>) P.add(put(cyl(0.022, 0.022, len - 0.2, 6).rotateX(Math.PI / 2), mid, su * (m.hw - 0.09 - o), 0.15 + o * 0.9), col);
        }
      }
      // blue handrails along the racks
      for (let k = 0; k < Math.floor(len / 2.2); k++) {
        const s = m.a + 1.1 + k * 2.2;
        const [, wz] = world(s, su * m.hw);
        if (m.axis === 'z' && ((m.name === 'Harmony' && Math.abs(wz - 4.4) < 1.7) || (m.name === 'Unity' && Math.abs(wz + 10.5) < 1.7))) continue;
        for (const y of [0.62, 2.08]) {
          M.add(put(cyl(0.016, 0.016, 0.62, 8).rotateX(Math.PI / 2), s, su * (m.hw - 0.09), y), 0x2f6fb8);
          for (const e of [-0.29, 0.29]) M.add(put(cyl(0.014, 0.014, 0.1, 6).rotateZ(Math.PI / 2), s + e, su * (m.hw - 0.045), y), 0xb9bfc6);
        }
      }
      // laptops on arms
      if (mi % 2 === 0 || !russian) {
        const s = m.a + len * (su > 0 ? 0.32 : 0.72);
        const [, wz] = world(s, 0);
        if (!(m.name === 'Harmony' && Math.abs(wz - 4.4) < 1.6) && !(m.name === 'Unity' && Math.abs(wz + 10.5) < 1.6)) {
          M.add(put(cyl(0.012, 0.012, 0.26, 6).rotateZ(Math.PI / 2), s, su * (m.hw - 0.13), 1.4), 0x8c949c);
          P.add(put(box(0.03, 0.26, 0.38), s, su * (m.hw - 0.27), 1.5), 0x23282e);
          P.add(put(box(0.24, 0.02, 0.38), s, su * (m.hw - 0.4), 1.36), 0x2d333a);
          screens.push(strip(put(box(0.008, 0.22, 0.34), s, su * (m.hw - 0.289), 1.5)));
        }
      }
    }
    // end walls: a hatch frame where the module opens into the next, solid otherwise
    for (const [s, dir] of [[m.a, 1], [m.b, -1]] as Array<[number, number]>) {
      const sh = new THREE.Shape();
      sh.moveTo(-m.hw, 0);
      sh.lineTo(m.hw, 0);
      sh.lineTo(m.hw, CEIL);
      sh.lineTo(-m.hw, CEIL);
      const blind = (m.name.startsWith('Kibo') && dir < 0) || (m.name.startsWith('Columbus') && dir > 0) || (m.name.startsWith('Tranq') && dir < 0) || (m.name.startsWith('Quest') && dir > 0) || (m.name === 'Zvezda' && dir > 0) || (m.name === 'Harmony' && dir < 0);
      const holes = m.name.startsWith('Kibo') && blind ? [[-0.62, 1.6, 0.27], [0.62, 1.6, 0.27]] : [];
      if (!blind) {
        const h = new THREE.Path();
        const q = HATCH - 0.1;
        const y0 = 0.28;
        const y1 = CEIL - 0.28;
        const c = 0.24;
        h.moveTo(-q + c, y0);
        h.lineTo(q - c, y0);
        h.quadraticCurveTo(q, y0, q, y0 + c);
        h.lineTo(q, y1 - c);
        h.quadraticCurveTo(q, y1, q - c, y1);
        h.lineTo(-q + c, y1);
        h.quadraticCurveTo(-q, y1, -q, y1 - c);
        h.lineTo(-q, y0 + c);
        h.quadraticCurveTo(-q, y0, -q + c, y0);
        sh.holes.push(h);
      }
      for (const [hx, hy, hr] of holes) {
        const h = new THREE.Path();
        h.absarc(hx, hy, hr, 0, Math.PI * 2, true);
        sh.holes.push(h);
        const ring = new THREE.TorusGeometry(hr + 0.03, 0.035, 8, 30);
        M.add(put(ring.translate(hx, hy, 0), s + dir * 0.02, 0, 0), 0xb9bfc6);
      }
      P.add(put(new THREE.ShapeGeometry(sh, 8), s, 0, 0), russian ? 0xc9c8ae : 0xdfe2e2);
      if (blind && !holes.length) {
        // closed hatch with its window and crank
        P.add(put(box(1.5, 1.8, 0.08), s + dir * 0.05, 0, CEIL / 2), 0xeef0ef);
        const r1 = new THREE.TorusGeometry(0.17, 0.03, 8, 24);
        M.add(put(r1, s + dir * 0.1, 0, CEIL / 2 + 0.35), 0x9aa2aa);
        P.add(put(new THREE.CircleGeometry(0.16, 20), s + dir * 0.096, 0, CEIL / 2 + 0.35), 0x05080f);
        M.add(put(box(0.5, 0.05, 0.05), s + dir * 0.12, 0, CEIL / 2 - 0.15), 0xd8b24a);
      }
      // orange fire extinguisher and emergency placard
      const e = new THREE.CapsuleGeometry(0.06, 0.26, 4, 10);
      P.add(put(e, s + dir * 0.12, m.hw - 0.2, 0.8), 0xd63a2a);
    }
  }
  // hatch tunnels
  const tunnel = (axis: 'z' | 'x', c: number, a: number, b: number) => {
    const q = HATCH - 0.1;
    for (const [w, h, u, y] of [[0.05, CEIL - 0.56, -q, CEIL / 2], [0.05, CEIL - 0.56, q, CEIL / 2], [q * 2, 0.05, 0, 0.28], [q * 2, 0.05, 0, CEIL - 0.28]]) {
      const o = axis === 'z' ? box(w, h, b - a) : box(b - a, h, w);
      P.add(o, 0xeceeee, axis === 'z' ? c + u : (a + b) / 2, y, axis === 'z' ? (a + b) / 2 : c + u);
    }
    if (b - a > 1) for (const t of [0.3, 0.7]) P.add(axis === 'z' ? box(q * 2 + 0.02, 0.1, 0.06) : box(0.06, 0.1, q * 2), 0xe08a2a, axis === 'z' ? c : a + (b - a) * t, CEIL - 0.34, axis === 'z' ? a + (b - a) * t : c);
  };
  tunnel('z', 0, 0.5, 0.9);
  tunnel('z', 0, -8.0, -7.6);
  tunnel('z', 0, -15.2, -13.1);
  tunnel('z', 0, -27.9, -27.5);
  for (const c of [4.4, -10.5]) {
    tunnel('x', c, 1.45, 2.4);
    tunnel('x', c, -2.4, -1.45);
    // wall around each side hatch
    const zs = c > 0 ? 7 / Math.round(7 / 1.08) : 5.1 / Math.round(5.1 / 1.08);
    for (const s of [-1, 1]) {
      const w = HATCH + zs;
      for (const o of [-1, 1]) P.add(box(0.03, CEIL, w - HATCH + 0.12), 0xdfe2e2, s * 1.44, CEIL / 2, c + o * (HATCH - 0.1 + (w - HATCH + 0.12) / 2));
      P.add(box(0.03, 0.3, HATCH * 2), 0xdfe2e2, s * 1.44, 0.14, c);
      P.add(box(0.03, 0.3, HATCH * 2), 0xdfe2e2, s * 1.44, CEIL - 0.14, c);
    }
  }
  // ---- cupola: collar in the deck, six trapezoid windows around a big round one
  const cx = CUPOLA.x;
  const cz = CUPOLA.z;
  const collar = new THREE.Shape();
  collar.moveTo(-1.65, -1.45);
  collar.lineTo(1.65, -1.45);
  collar.lineTo(1.65, 1.45);
  collar.lineTo(-1.65, 1.45);
  const ho = new THREE.Path();
  ho.absarc(0, 0, 1.12, 0, Math.PI * 2, true);
  collar.holes.push(ho);
  P.add(new THREE.ShapeGeometry(collar, 32).rotateX(-Math.PI / 2), 0xd5d9da, cx, 0.02, cz);
  P.add(cyl(1.12, 1.18, 0.72, 40, true), 0xe4e6e6, cx, -0.34, cz);
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xbfe0ff, transparent: true, opacity: 0.09, roughness: 0.02, metalness: 0, clearcoat: 1, depthWrite: false, side: THREE.DoubleSide });
  const y0 = -0.7;
  const y1 = -1.35;
  const hex = (k: number, r: number, y: number): [number, number, number] => [cx + Math.sin((k * Math.PI) / 3) * r, y, cz + Math.cos((k * Math.PI) / 3) * r];
  for (let k = 0; k < 6; k++) {
    rod(P, 0xe4e6e6, hex(k, 1.2, y0), hex(k, 0.56, y1), 0.05, 8);
    rod(P, 0xe4e6e6, hex(k, 1.2, y0), hex(k + 1, 1.2, y0), 0.06, 8);
    rod(P, 0xe4e6e6, hex(k, 0.56, y1), hex(k + 1, 0.56, y1), 0.05, 8);
    const q = new THREE.BufferGeometry();
    q.setAttribute('position', new THREE.Float32BufferAttribute([hex(k, 1.2, y0), hex(k + 1, 1.2, y0), hex(k, 0.56, y1), hex(k + 1, 1.2, y0), hex(k + 1, 0.56, y1), hex(k, 0.56, y1)].flat(), 3));
    q.computeVertexNormals();
    g.add(new THREE.Mesh(q, glass));
  }
  g.add(new THREE.Mesh(new THREE.CircleGeometry(0.5, 32).rotateX(-Math.PI / 2).translate(cx, y1, cz), glass));
  // ---- furniture: treadmill and exercise machine in Tranquility, galley table in Zvezda, spacesuits in Quest
  P.add(box(1.5, 0.12, 0.7), 0x2a2f35, 3.7, 0.12, -9.75);
  for (const e of [-0.3, 0.3]) rod(M, 0xb9bfc6, [3.05, 0.15, -9.75 + e], [3.05, 1.15, -9.75 + e], 0.025, 8);
  P.add(box(0.12, 0.2, 0.6), 0x3d454e, 3.05, 1.2, -9.75);
  P.add(box(1.3, 0.05, 0.75), 0xd9d3b4, 0.62, 0.95, -35.2, 0, Math.PI / 2, 0);
  for (const [dx, dz, col] of [[0, -0.3, 0xc23b2e], [0.1, 0.1, 0xe8e2d0], [-0.1, 0.35, 0x3f7a4b], [0.12, 0.45, 0xe0a030]]) P.add(box(0.14, 0.05, 0.1), col, 0.62 + dx, 1.0, -35.2 + dz);
  rod(M, 0x8c949c, [0.62, 0.05, -35.2], [0.62, 0.95, -35.2], 0.04, 10);
  for (const dz of [-0.85, 0.85]) {
    // white suits standing in their racks
    const x = -5.6;
    const z = -10.5 + dz;
    P.add(new THREE.CapsuleGeometry(0.26, 0.42, 6, 16), 0xf4f4f1, x, 1.35, z);
    P.add(box(0.46, 0.72, 0.22), 0xe4e4e0, x, 1.4, z + Math.sign(dz) * 0.28);
    P.add(new THREE.SphereGeometry(0.19, 20, 14), 0xf4f4f1, x, 1.92, z);
    M.add(new THREE.SphereGeometry(0.165, 20, 14), 0xd9a441, x, 1.92, z - Math.sign(dz) * 0.05);
    for (const s of [-1, 1]) {
      P.add(new THREE.CapsuleGeometry(0.085, 0.5, 4, 10), 0xf4f4f1, x + s * 0.34, 1.28, z, 0, 0, s * 0.18);
      P.add(new THREE.CapsuleGeometry(0.11, 0.55, 4, 10), 0xf4f4f1, x + s * 0.14, 0.62, z);
      P.add(new THREE.TorusGeometry(0.112, 0.015, 6, 16).rotateX(Math.PI / 2), 0xd0392b, x + s * 0.14, 0.72, z);
    }
  }
  // flags over the Unity hatch and mission patches
  for (const [k, cols] of [[0xffffff, 0xb22234], [0xffffff, 0x0039a6], [0xffffff, 0xbc002d], [0x003399, 0xffcc00], [0xff0000, 0xffffff]].entries()) {
    P.add(box(0.2, 0.13, 0.008), cols[0], -0.56 + k * 0.28, 2.52, -8.03);
    P.add(box(0.2, 0.045, 0.01), cols[1], -0.56 + k * 0.28, 2.52, -8.032);
  }

  const rm = new THREE.Mesh(mergeGeometries(racks.map((r) => (r.index ? r.toNonIndexed() : r)), false)!, rackMat);
  g.add(rm, P.mesh(plain, false), M.mesh(metal, false), new THREE.Mesh(mergeGeometries(lights, false)!, lightMat), new THREE.Mesh(mergeGeometries(screens, false)!, screenMat));
  void V;

  // drifting things: a cargo bag, a food pouch, a ball of water, a camera, a free-flying robot
  const floaters: IssInterior['floaters'] = [];
  const drift = (o: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(o, mat);
    g.add(mesh);
    floaters.push({ mesh, x, y, z, p: floaters.length * 1.7 });
  };
  const std = (color: number, roughness = 0.6, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  drift(new THREE.CapsuleGeometry(0.16, 0.14, 6, 14), std(0xf3f1ea), 0.55, 1.9, -4.6);
  drift(new THREE.BoxGeometry(0.14, 0.18, 0.03, 3, 3, 1), std(0xc0b48c, 0.3, 0.5), 0.1, 1.45, -34.6);
  drift(new THREE.IcosahedronGeometry(0.07, 3), new THREE.MeshPhysicalMaterial({ color: 0xcfeaff, roughness: 0.02, transparent: true, opacity: 0.55, clearcoat: 1 }), -0.4, 1.7, -33.5);
  drift(new THREE.BoxGeometry(0.16, 0.11, 0.09), std(0x1d2126, 0.5), 6.4, 1.3, -10.1);
  drift(new THREE.BoxGeometry(0.3, 0.3, 0.3, 2, 2, 2), std(0x4d9de0, 0.4), 7.5, 1.8, 4.7);
  drift(new THREE.BoxGeometry(0.2, 0.28, 0.02), std(0xffffff), -5.4, 1.6, 4.2);
  // soft light in every module
  for (const [x, z] of [[0, 4.4], [0, -4], [0, -10.5], [0, -21], [0, -34], [8, 4.4], [-6, 4.4], [5, -10.5]]) {
    const l = new THREE.PointLight(0xfff6e6, 2.6, 9, 1.6);
    l.position.set(x, 2.2, z);
    g.add(l);
  }
  return { group: g, floaters };
}

// ------------------------------------------------------------------ the Earth below

const NOISE = `
float h2(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float n3(vec3 p){ vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h2(i), h2(i + vec3(1,0,0)), f.x), mix(h2(i + vec3(0,1,0)), h2(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h2(i + vec3(0,0,1)), h2(i + vec3(1,0,1)), f.x), mix(h2(i + vec3(0,1,1)), h2(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ float a = 0.5; float s = 0.0; for (int i = 0; i < 6; i++) { s += a * n3(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }`;

/** A living planet: map colours broken up with fine detail, moving weather, sun glint and a hazy limb. */
export function earthMaterial(map: THREE.Texture, sun: THREE.Vector3): THREE.ShaderMaterial {
  const uniforms = { map: { value: map }, sun: { value: sun.clone().normalize() }, time: { value: 0 } };
  return new THREE.ShaderMaterial({
      uniforms,
      vertexShader: `varying vec3 vL; varying vec3 vN; varying vec3 vW; varying vec2 vUv;
        void main(){ vL = normalize(position); vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform sampler2D map; uniform vec3 sun; uniform float time; varying vec3 vL; varying vec3 vN; varying vec3 vW; varying vec2 vUv; ${NOISE}
        void main(){
          // jitter the lookup so coasts stay crisp when the map is stretched
          vec3 p = vL * 60.0;
          vec2 j = vec2(fbm(p) - 0.5, fbm(p + 19.0) - 0.5) * vec2(0.006, 0.01);
          vec3 c = texture2D(map, vUv + j).rgb;
          float sea = smoothstep(0.02, 0.12, c.b - max(c.r, c.g * 0.82));
          float d = fbm(vL * 220.0);
          c *= mix(0.68 + 0.64 * d, 0.94 + 0.12 * d, sea);
          float day = clamp(dot(vN, sun) * 1.25 + 0.12, 0.0, 1.0);
          vec3 v = normalize(cameraPosition - vW);
          float glint = pow(max(0.0, dot(reflect(-sun, vN), v)), 60.0) * sea;
          // weather: large systems broken into fine cells, with a shadow underneath
          vec3 q = vL * 9.0 + vec3(time * 0.004, 0.0, time * 0.003);
          vec3 warp = vec3(fbm(q * 1.4), fbm(q * 1.4 + 5.0), fbm(q * 1.4 + 9.0)) - 0.5;
          float big = fbm(q + warp * 2.2);
          float fine = fbm(vL * 90.0 + warp * 7.0);
          float cl = smoothstep(0.5, 0.74, big * 0.72 + fine * 0.36);
          float shade = smoothstep(0.5, 0.74, fbm(q + warp * 2.2 + sun * 0.05) * 0.72 + fine * 0.36);
          c = mix(c * (1.0 - shade * 0.35), vec3(0.96, 0.97, 1.0) * (0.72 + 0.36 * fine), cl * 0.92);
          c = c * (0.03 + day * 1.12) + vec3(1.0, 0.9, 0.7) * glint * 0.7 * (1.0 - cl);
          float rim = pow(1.0 - max(0.0, dot(vN, v)), 2.6);
          c = mix(c, vec3(0.42, 0.66, 1.0) * (0.12 + day), clamp(rim * 0.9, 0.0, 0.85));
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    });
}

/** The planet filling the sky below the station, with real continents, weather and a thin blue limb. */
export function buildEarthBelow(map: THREE.Texture, sun: THREE.Vector3): THREE.Group {
  const g = new THREE.Group();
  const R = 2000;
  g.position.y = -R * 1.064;
  const mat = earthMaterial(map, sun);
  const uniforms = mat.uniforms;
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(R, 160, 100),
    mat,
  );
  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(R * 1.022, 160, 80),
    new THREE.ShaderMaterial({
      uniforms: { sun: uniforms.sun },
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `varying vec3 vN; varying vec3 vW; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform vec3 sun; varying vec3 vN; varying vec3 vW;
        void main(){ vec3 v = normalize(vW - cameraPosition); float d = max(0.0, dot(vN, v)); float a = pow(smoothstep(0.0, 0.21, d), 2.4); float day = clamp(dot(vN, sun) * 1.4 + 0.25, 0.03, 1.0); gl_FragColor = vec4(vec3(0.24, 0.52, 1.0) * a * day * 1.3, 1.0); }`,
    }),
  );
  ball.userData.uniforms = uniforms;
  g.add(ball, halo);
  g.userData.ball = ball;
  // start over the Gulf of Guinea, heading north-east
  ball.rotation.set(0, 0, 0);
  return g;
}

export interface IssStage {
  group: THREE.Group;
  update: (t: number, dt: number) => void;
}

export function createIssStage(earthMap: THREE.Texture, sun: THREE.Vector3): IssStage {
  const group = new THREE.Group();
  const outside = buildIssExterior(true);
  const inside = buildIssInterior();
  const earth = buildEarthBelow(earthMap, sun);
  const ball = earth.userData.ball as THREE.Mesh;
  const u = ball.userData.uniforms as { time: { value: number } };
  group.add(outside, inside.group, earth);
  // Equirectangular spheres have the pole on +Y: lay the planet over so that the tropics pass underneath, then roll.
  const base = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0.35));
  const roll = new THREE.Quaternion();
  const axis = new THREE.Vector3(1, 0, 0.2).normalize();
  return {
    group,
    update(t, dt) {
      void dt;
      u.time.value = t;
      ball.quaternion.copy(roll.setFromAxisAngle(axis, -t * 0.0016)).multiply(base);
      for (const f of inside.floaters) {
        f.mesh.position.set(f.x + Math.sin(t * 0.11 + f.p) * 0.12, f.y + Math.sin(t * 0.17 + f.p * 2) * 0.1, f.z + Math.cos(t * 0.13 + f.p) * 0.14);
        f.mesh.rotation.set(t * 0.13 + f.p, t * 0.09, t * 0.07 + f.p);
      }
    },
  };
}

/** Helmet and life-support pack worn on a spacewalk: fixed to the head and the back of a character. */
export function buildEvaSuit(): { helmet: THREE.Group; pack: THREE.Group } {
  const white = new THREE.MeshStandardMaterial({ color: 0xf3f3f0, roughness: 0.6 });
  const visor = new THREE.MeshPhysicalMaterial({ color: 0xd9a441, metalness: 0.95, roughness: 0.08, clearcoat: 1 });
  const helmet = new THREE.Group();
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.2, 26, 18), white);
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.185, 26, 18, Math.PI * 0.5 - 1.05, 2.1, 0.75, 1.35), visor);
  face.scale.setScalar(1.1);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.03, 8, 24), new THREE.MeshStandardMaterial({ color: 0xb9bfc6, metalness: 0.7, roughness: 0.3 }));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -0.15;
  helmet.add(shell, face, ring);
  const pack = new THREE.Group();
  const P = new Parts();
  P.add(new THREE.CapsuleGeometry(0.17, 0.36, 6, 14).scale(1.25, 1, 0.75), 0xf3f3f0);
  P.add(box(0.36, 0.2, 0.2), 0xe2e2de, 0, -0.3, 0);
  P.add(box(0.08, 0.34, 0.02), 0xd0392b, 0.13, 0.02, -0.12);
  pack.add(P.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 })));
  return { helmet, pack };
}
