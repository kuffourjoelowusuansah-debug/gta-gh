// Aeroplanes, rockets, the lunar rover and the saucer, built from real sections: lofted fuselages, wings with an
// aerofoil profile, turbofans you can see into, engine bells turned on a lathe. Parts are merged per material.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type Paint = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => number;
const _c = new THREE.Color();
const _e = new THREE.Euler();

/** Collects coloured geometry for one material. */
export class Parts {
  private list: THREE.BufferGeometry[] = [];

  add(g: THREE.BufferGeometry, color: number | Paint, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const n = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k);
    if (rx || ry || rz) n.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(_e.set(rx, ry, rz)));
    n.translate(x, y, z);
    const p = n.attributes.position;
    const nor = n.attributes.normal;
    const col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      _c.setHex(typeof color === 'number' ? color : color(p.getX(i), p.getY(i), p.getZ(i), nor.getX(i), nor.getY(i), nor.getZ(i)));
      _c.toArray(col, i * 3);
    }
    n.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.list.push(n);
    return this;
  }

  mesh(mat: THREE.Material, shadow = true): THREE.Mesh {
    const m = new THREE.Mesh(mergeGeometries(this.list, false)!, mat);
    m.castShadow = shadow;
    m.receiveShadow = shadow;
    return m;
  }
}

/** One slice of a body: position along z, half width, half height, centre height, squareness (2 = ellipse). */
export type Slice = [z: number, rx: number, ry: number, cy: number, sq?: number];

const at = (s: Slice, a: number, out = 1): [number, number, number] => {
  const e = 2 / (s[4] ?? 2);
  const c = Math.cos(a);
  const n = Math.sin(a);
  return [Math.sign(c) * Math.abs(c) ** e * s[1] * out, s[3] + Math.sign(n) * Math.abs(n) ** e * s[2] * out, s[0]];
};

/** Smoothly interpolated slice at z (slices run from tail to nose). */
const sliceAt = (ss: Slice[], z: number): Slice => {
  let i = 0;
  while (i < ss.length - 2 && ss[i + 1][0] < z) i++;
  const a = ss[i];
  const b = ss[i + 1];
  const t = Math.min(1, Math.max(0, (z - a[0]) / (b[0] - a[0])));
  const p = ss[Math.max(0, i - 1)];
  const n = ss[Math.min(ss.length - 1, i + 2)];
  const h = b[0] - a[0];
  const cub = (k: 1 | 2 | 3) => {
    // monotone tangents, so straight stretches stay straight
    const d = (b[k] - a[k]) / h;
    const d0 = a === p ? d : (a[k] - p[k]) / (a[0] - p[0]);
    const d1 = b === n ? d : (n[k] - b[k]) / (n[0] - b[0]);
    const m0 = d0 * d <= 0 ? 0 : (2 * d0 * d) / (d0 + d);
    const m1 = d1 * d <= 0 ? 0 : (2 * d1 * d) / (d1 + d);
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * h * m0 + (-2 * t3 + 3 * t2) * b[k] + (t3 - t2) * h * m1;
  };
  return [z, Math.max(0.002, cub(1)), Math.max(0.002, cub(2)), cub(3), (a[4] ?? 2) * (1 - t) + (b[4] ?? 2) * t];
};

function grid(nu: number, nv: number, f: (u: number, v: number) => [number, number, number], flip = false): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) pos.push(...f(i / nu, j / nv));
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const a = i * (nv + 1) + j;
      const b = a + nv + 1;
      if (flip) idx.push(a, a + 1, b, a + 1, b + 1, b);
      else idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export const body = (ss: Slice[], along: number, around: number) => {
  const z0 = ss[0][0];
  const z1 = ss[ss.length - 1][0];
  // rings gather towards the nose and tail where the shape changes fastest
  return grid(along, around, (u, v) => at(sliceAt(ss, z0 + (z1 - z0) * (0.5 - 0.5 * Math.cos(Math.PI * u) * (0.6 + 0.4 * Math.abs(Math.cos(Math.PI * u))))), v * Math.PI * 2), true);
};

/** A pane or panel lying on the skin of a body. */
const panel = (ss: Slice[], z0: number, z1: number, a0: number, a1: number, lift = 1.006, n = 1, m = 1) =>
  grid(n, m, (u, v) => at(sliceAt(ss, z0 + (z1 - z0) * u), a0 + (a1 - a0) * v, lift), true);

/** A stripe on one side of a body between two heights that may change along z. */
const band = (ss: Slice[], z0: number, z1: number, y0: (z: number) => number, y1: (z: number) => number, side: number, lift = 1.005, n = 40) =>
  grid(n, 2, (u, v) => {
    const z = z0 + (z1 - z0) * u;
    const c = sliceAt(ss, z);
    const k = Math.max(-1, Math.min(1, (y0(z) + (y1(z) - y0(z)) * v - c[3]) / c[2]));
    const sn = Math.sign(k) * Math.abs(k) ** ((c[4] ?? 2) / 2);
    const a = Math.asin(sn);
    return at(c, side > 0 ? a : Math.PI - a, lift);
  }, side > 0);

/** Everything behind a slanted line, as a shell over the tail. */
const tailShell = (ss: Slice[], from: number, edge0: (y: number) => number, edge1: ((y: number) => number) | null, lift: number) =>
  grid(24, 48, (u, v) => {
    const a = v * Math.PI * 2;
    let z = -3.5;
    const solve = (e: (y: number) => number) => {
      for (let i = 0; i < 8; i++) z = e(at(sliceAt(ss, z), a)[1]);
      return z;
    };
    const near = solve(edge0);
    const far = edge1 ? solve(edge1) : from;
    return at(sliceAt(ss, far + (near - far) * u), a, lift);
  }, true);

/** A lifting surface through stations: x, y, leading edge z, chord, thickness ratio. side mirrors it. */
type Station = [x: number, y: number, le: number, chord: number, thick: number];
function wing(st: Station[], side: number, vertical = false): THREE.BufferGeometry {
  const M = 11;
  const prof: Array<[number, number]> = [];
  for (let i = 0; i <= M; i++) {
    const c = (1 + Math.cos((i / M) * Math.PI)) / 2;
    prof.push([c, 1]);
  }
  for (let i = 1; i <= M; i++) prof.push([(1 - Math.cos((i / M) * Math.PI)) / 2, -1]);
  const y4 = (c: number, t: number) => 5 * t * (0.2969 * Math.sqrt(c) - 0.126 * c - 0.3516 * c * c + 0.2843 * c ** 3 - 0.1036 * c ** 4);
  const f = (u: number, v: number): [number, number, number] => {
    const s = st[Math.round(u * (st.length - 1))];
    const [c, up] = prof[Math.round(v * (prof.length - 1))];
    const camber = vertical ? 0 : 0.02 * Math.sin(Math.PI * c);
    const h = (up * y4(c, s[4]) + camber) * s[3];
    return vertical ? [s[0] + h, s[1], s[2] - c * s[3]] : [s[0] * side, s[1] + h, s[2] - c * s[3]];
  };
  let g = grid(st.length - 1, prof.length - 1, f);
  // face outwards: the upper side (or the +x side of a fin) must look up (or right)
  const nn = g.attributes.normal;
  if ((vertical ? nn.getX(5) : nn.getY(5)) < 0) g = grid(st.length - 1, prof.length - 1, f, true);
  // tip cap
  const tip = st[st.length - 1];
  if (tip[3] > 0.05) {
    const cap = new THREE.SphereGeometry(1, 8, 6);
    cap.scale(vertical ? tip[3] * tip[4] * 0.5 : 0.04, vertical ? 0.04 : tip[3] * tip[4] * 0.5, tip[3] * 0.46);
    cap.translate(vertical ? tip[0] : tip[0] * side, tip[1], tip[2] - tip[3] * 0.46);
    for (const k of ['uv']) cap.deleteAttribute(k);
    return mergeGeometries([g, cap], false)!;
  }
  return g;
}

export const lathe = (pts: Array<[number, number]>, seg = 28) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
export const cyl = (r0: number, r1: number, h: number, seg = 12, open = false) => new THREE.CylinderGeometry(r0, r1, h, seg, 1, open);
export const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
/** A strut between two points. */
export function rod(p: Parts, col: number, a: [number, number, number], b: [number, number, number], r: number, seg = 7) {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const g = cyl(r, r, d.length(), seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  p.add(g, col, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
}

const lamp = (color: number, r: number, x: number, y: number, z: number, power = 2.6) => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: power }));
  m.position.set(x, y, z);
  return m;
};

const mats = () => ({
  paint: new THREE.MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, metalness: 0.12, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.15 }),
  metal: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.88, roughness: 0.3, side: THREE.DoubleSide }),
  dull: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.08, roughness: 0.85, side: THREE.DoubleSide }),
  glass: new THREE.MeshPhysicalMaterial({ vertexColors: true, metalness: 0.4, roughness: 0.05, clearcoat: 1, envMapIntensity: 1.6 }),
});

export interface CraftParts {
  paintMat: THREE.MeshPhysicalMaterial;
  wheels: THREE.Group[];
  frontSteerPivots: THREE.Group[];
  headlightMeshes: THREE.Mesh[];
  propeller?: THREE.Group;
  flameCone?: THREE.Mesh;
  /** Undercarriage that folds away in flight. */
  gear?: THREE.Group;
  /** Landing legs: 0 folded .. 1 out, set through rotation.x of each hinge. */
  legs?: THREE.Group[];
}

/** A wheel (or pair) on an oleo strut: returned as a spinning group inside a steerable pivot. */
function undercarriage(gear: THREE.Group, x: number, top: number, z: number, r: number, twin: boolean, M: ReturnType<typeof mats>) {
  const pivot = new THREE.Group();
  pivot.position.set(x, r, z);
  const leg = new Parts();
  leg.add(cyl(r * 0.17, r * 0.17, top - r, 10), 0xdfe3e8, 0, (top - r) / 2, 0);
  leg.add(cyl(r * 0.27, r * 0.27, (top - r) * 0.55, 10), 0xaeb4bb, 0, (top - r) * 0.72, 0);
  rod(leg, 0xaeb4bb, [0, r * 0.7, -r * 0.2], [0, (top - r) * 0.6, -r * 0.62], r * 0.07);
  leg.add(cyl(r * 0.13, r * 0.13, twin ? r * 1.4 : r * 0.7, 8), 0xaeb4bb, 0, 0, 0, 0, 0, Math.PI / 2);
  pivot.add(leg.mesh(M.metal));
  const spin = new THREE.Group();
  const tyre = new Parts();
  const hub = new Parts();
  for (const s of twin ? [-1, 1] : [0]) {
    tyre.add(lathe([[r * 0.55, -r * 0.24], [r * 0.86, -r * 0.27], [r * 0.98, -r * 0.16], [r, 0], [r * 0.98, r * 0.16], [r * 0.86, r * 0.27], [r * 0.55, r * 0.24]], 22), 0x17181a, s * r * 0.52, 0, 0, 0, 0, Math.PI / 2);
    hub.add(lathe([[0.001, -r * 0.16], [r * 0.3, -r * 0.2], [r * 0.56, -r * 0.13], [r * 0.56, r * 0.13], [r * 0.3, r * 0.2], [0.001, r * 0.16]], 14), 0xc9ced4, s * r * 0.52, 0, 0, 0, 0, Math.PI / 2);
  }
  spin.add(tyre.mesh(M.dull), hub.mesh(M.metal, false));
  pivot.add(spin);
  gear.add(pivot);
  return { pivot, spin };
}

// ------------------------------------------------------------------ jetliner

/** Twin-engine airliner, 11.4 units long (the caller scales it). Axis at y 1.85. */
export function buildJetliner(root: THREE.Group, accent: number): CraftParts {
  const M = mats();
  const F: Slice[] = [
    [-6.75, 0.05, 0.1, 2.5],
    [-6.3, 0.2, 0.3, 2.42],
    [-5.3, 0.55, 0.62, 2.22],
    [-4.1, 0.89, 0.92, 2.01],
    [-2.9, 1.06, 1.06, 1.87],
    [-2.2, 1.08, 1.08, 1.85],
    [3.7, 1.08, 1.08, 1.85],
    [4.6, 1.02, 1.03, 1.83],
    [5.5, 0.8, 0.83, 1.75],
    [6.15, 0.51, 0.55, 1.66],
    [6.55, 0.24, 0.27, 1.6],
    [6.7, 0.03, 0.03, 1.58],
  ];
  const dark = new THREE.Color(accent).multiplyScalar(0.55).getHex();
  const skin = new Parts();
  skin.add(body(F, 110, 48), 0xf4f6f8);
  // the airline colour sweeps up into the tail behind a gold line; the belly is grey
  const sweep = (d: number) => (y: number) => -3.3 + d + (y - 1.85) * 1.25;
  skin.add(tailShell(F, -6.74, sweep(0), null, 1.004), accent);
  skin.add(tailShell(F, 0, sweep(0.2), sweep(0), 1.004), dark);
  skin.add(tailShell(F, 0, sweep(0.3), sweep(0.2), 1.004), 0xf2b632);
  for (const s of [-1, 1]) skin.add(band(F, -3.6, 5.9, () => 0.76, () => 1.34, s, 1.002, 60), 0xb9c0c8);
  // belly fairing where the wings pass through
  skin.add(body([[-2.1, 0.1, 0.05, 1.0], [-1.4, 0.92, 0.4, 1.12, 2.6], [1.3, 0.95, 0.42, 1.12, 2.6], [2.3, 0.1, 0.05, 1.0]], 20, 24), 0xb9c0c8);
  const metal = new Parts();
  const dull = new Parts();
  const glass = new Parts();
  // doors: outlines on the skin
  for (const side of [0, Math.PI]) {
    for (const dz of [4.1, -3.6]) {
      const flip = side ? 1 : -1;
      const a = side ? Math.PI - 0.62 : 0.62;
      const b = side ? Math.PI + 0.36 : -0.36;
      for (const [z0, z1, a0, a1] of [[dz, dz + 0.02, a, b], [dz + 0.42, dz + 0.44, a, b], [dz, dz + 0.44, a, a - (side ? -0.02 : 0.02)], [dz, dz + 0.44, b, b + (side ? -0.02 : 0.02)]]) dull.add(panel(F, z0, z1, flip > 0 ? a0 : a1, flip > 0 ? a1 : a0, 1.004, 1, 10), 0x8b939c);
    }
    // cabin windows
    for (let z = -3.05; z < 3.95; z += 0.235) {
      const lo = side ? Math.PI - 0.14 : 0.14;
      const hi = side ? Math.PI - 0.3 : 0.3;
      glass.add(panel(F, z, z + 0.105, Math.min(lo, hi), Math.max(lo, hi), 1.005, 1, 2), 0x1b2530);
    }
  }
  // flight deck glazing: six panes
  for (let k = 0; k < 6; k++) {
    const a = Math.PI / 2 - 1.17 + k * 0.395;
    const side = Math.abs(k - 2.5) / 2.5;
    glass.add(panel(F, 5.42 - side * 0.3, 5.86 - side * 0.16, a, a + 0.36, 1.008, 4, 4), 0x10161d);
  }
  for (const s of [-1, 1]) {
    // swept wing with a trailing-edge kink and a blended winglet
    const W: Station[] = [
      [0.4, 1.2, 1.75, 3.25, 0.13],
      [0.95, 1.22, 1.45, 2.85, 0.125],
      [2.35, 1.36, 0.62, 1.86, 0.115],
      [4.2, 1.56, -0.46, 1.24, 0.1],
      [5.75, 1.73, -1.37, 0.74, 0.1],
      [5.98, 1.79, -1.52, 0.68, 0.09],
      [6.12, 1.93, -1.68, 0.6, 0.085],
      [6.2, 2.2, -1.88, 0.48, 0.08],
      [6.26, 2.62, -2.16, 0.3, 0.08],
    ];
    skin.add(wing(W, s), (x, y) => (y > 1.95 ? accent : 0xd5dadf));
    // flap-track fairings and control-surface gaps
    for (const x of [1.7, 3.05, 4.2]) dull.add(body([[-0.55, 0.01, 0.01, 0], [-0.2, 0.05, 0.07, 0], [0.35, 0.05, 0.08, 0], [0.6, 0.01, 0.01, 0]], 8, 8), 0xc5cbd2, s * x, 1.26 + (x - 1.7) * 0.11, -1.15 - (x - 1.7) * 0.3);
    // tailplane
    skin.add(wing([[0.25, 2.32, -4.75, 1.45, 0.1], [1.2, 2.42, -5.3, 1.05, 0.1], [2.35, 2.55, -5.95, 0.6, 0.09]], s), 0xd5dadf);
    // turbofan
    const ex = s * 2.05;
    const ey = 0.88;
    const ez = 1.55;
    const cowl = lathe([[0.33, -0.95], [0.44, -0.72], [0.53, -0.2], [0.555, 0.3], [0.54, 0.72], [0.5, 0.86]], 32);
    skin.add(cowl, accent, ex, ey, ez, Math.PI / 2, 0, 0);
    metal.add(lathe([[0.5, 0.86], [0.475, 0.925], [0.44, 0.9], [0.42, 0.78]], 32), 0xe6eaee, ex, ey, ez, Math.PI / 2, 0, 0);
    dull.add(lathe([[0.42, 0.78], [0.42, 0.3], [0.001, 0.28]], 28), 0x24282d, ex, ey, ez, Math.PI / 2, 0, 0);
    for (let k = 0; k < 22; k++) {
      const a = (k / 22) * Math.PI * 2;
      metal.add(box(0.012, 0.3, 0.13), 0x8c949c, ex + Math.cos(a) * 0.26, ey + Math.sin(a) * 0.26, ez + 0.42, 0.0, 0.85, a - Math.PI / 2);
    }
    metal.add(lathe([[0.12, 0], [0.085, 0.12], [0.001, 0.24]], 14), 0x3b4148, ex, ey, ez + 0.4, Math.PI / 2, 0, 0);
    // hot section and plug
    metal.add(lathe([[0.16, -1.3], [0.24, -1.12], [0.27, -0.85]], 22), 0x6d6660, ex, ey, ez, Math.PI / 2, 0, 0);
    metal.add(lathe([[0.001, -1.55], [0.09, -1.3], [0.13, -1.05]], 14), 0x57514c, ex, ey, ez, Math.PI / 2, 0, 0);
    // pylon
    skin.add(body([[-0.9, 0.02, 0.05, 0.4], [-0.2, 0.07, 0.16, 0.42], [0.6, 0.07, 0.13, 0.5], [1.0, 0.01, 0.03, 0.52]], 10, 8), 0xd5dadf, ex, ey, 0.95);
  }
  // fin
  skin.add(wing([[0, 2.55, -3.55, 2.35, 0.09], [0, 2.95, -4.1, 2.05, 0.09], [0, 4.55, -5.35, 0.98, 0.09], [0, 4.7, -5.55, 0.7, 0.08]], 1, true), (x, y, z) => {
    const band = (z + 5.1) * 0.55 + y - 3.55;
    return band > -0.09 && band < 0.09 ? 0xf2b632 : accent;
  });
  const chassis = new THREE.Group();
  chassis.add(skin.mesh(M.paint), metal.mesh(M.metal), dull.mesh(M.dull), glass.mesh(M.glass, false));
  const headlightMeshes: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    const l = lamp(0xffffff, 0.06, s * 0.98, 1.25, 1.35, 2.8);
    chassis.add(l);
    headlightMeshes.push(l);
  }
  chassis.add(lamp(0xef4444, 0.05, 6.28, 2.6, -2.2), lamp(0x22c55e, 0.05, -6.28, 2.6, -2.2), lamp(0xff3b30, 0.06, 0, 2.95, -0.2, 1.4), lamp(0xffffff, 0.04, 0, 2.5, -6.78));
  const gear = new THREE.Group();
  const nose = undercarriage(gear, 0, 1.0, 4.55, 0.2, true, M);
  const wheels = [nose.spin];
  for (const s of [-1, 1]) wheels.push(undercarriage(gear, s * 1.18, 1.3, -0.75, 0.29, true, M).spin);
  chassis.add(gear);
  root.add(chassis);
  return { paintMat: M.paint, wheels, frontSteerPivots: [nose.pivot], headlightMeshes, gear };
}

// ------------------------------------------------------------------ light aircraft

/** High-wing four-seater. */
export function buildSkyhawk(root: THREE.Group, accent: number): CraftParts {
  const M = mats();
  const F: Slice[] = [
    [-3.75, 0.05, 0.12, 1.62],
    [-3.2, 0.13, 0.22, 1.56],
    [-1.8, 0.31, 0.39, 1.45, 2.4],
    [-0.7, 0.47, 0.57, 1.42, 2.8],
    [0.15, 0.56, 0.69, 1.45, 3.1],
    [1.05, 0.57, 0.69, 1.45, 3.1],
    [1.55, 0.55, 0.55, 1.33, 3],
    [2.0, 0.52, 0.44, 1.24, 2.7],
    [2.75, 0.45, 0.39, 1.22, 2.5],
    [3.15, 0.35, 0.33, 1.22, 2.2],
    [3.24, 0.2, 0.2, 1.22],
  ];
  const skin = new Parts();
  const metal = new Parts();
  const dull = new Parts();
  const glass = new Parts();
  skin.add(body(F, 80, 40), 0xf8f9fa);
  const line = (d: number) => (z: number) => 1.24 + (z < 0 ? -z * 0.075 : 0) + d;
  for (const s of [-1, 1]) {
    skin.add(band(F, -3.6, 3.0, line(-0.055), line(0.045), s), accent);
    skin.add(band(F, -3.6, 3.0, line(0.075), line(0.1), s), 0x2a2f36);
  }
  // glazing: windscreen, door and rear windows
  glass.add(panel(F, 1.06, 1.62, 0.42, Math.PI - 0.42, 1.007, 8, 18), 0x24313c);
  for (const s of [0, 1]) {
    for (const [z0, z1] of [[0.32, 0.98], [-0.42, 0.24], [-0.98, -0.5]]) {
      const a0 = 0.2;
      const a1 = 0.88;
      glass.add(panel(F, z0, z1, s ? Math.PI - a1 : a0, s ? Math.PI - a0 : a1, 1.007, 4, 6), 0x24313c);
    }
  }
  const span = 4.95;
  for (const s of [-1, 1]) {
    skin.add(wing([[0, 2.17, 1.12, 1.5, 0.13], [2.6, 2.21, 1.12, 1.5, 0.13], [4.75, 2.27, 0.98, 1.08, 0.12], [span, 2.27, 0.86, 0.8, 0.1]], s), (x) => (Math.abs(x) > 4.35 ? accent : 0xf8f9fa));
    // lift strut
    const st = new Parts();
    void st;
    skin.add(wing([[0.48, 1.02, 0.72, 0.17, 0.3], [2.45, 2.14, 0.72, 0.17, 0.3]], s), 0xf0f2f4);
    skin.add(wing([[0.05, 1.68, -2.95, 0.98, 0.09], [1.62, 1.7, -3.16, 0.62, 0.09]], s), 0xf8f9fa);
    rod(metal, 0xcfd4d9, [s * 0.46, 0.92, 0.12], [s * 1.12, 0.36, -0.02], 0.045);
    // wheel fairings
    skin.add(body([[-0.62, 0.02, 0.04, 0], [-0.2, 0.09, 0.15, 0.02], [0.18, 0.11, 0.19, 0.03], [0.36, 0.03, 0.06, 0.02]], 14, 14), accent, s * 1.18, 0.37, 0.05);
    dull.add(lathe([[0.04, 0], [0.045, 0.14]], 8), 0x2b2b2b, s * 0.2, 0.82, 2.5, 0.5, 0, 0);
    // air intakes either side of the propeller
    dull.add(new THREE.SphereGeometry(0.1, 10, 8), 0x101214, s * 0.24, 1.24, 3.13);
  }
  skin.add(wing([[0, 1.68, -2.3, 1.42, 0.07], [0, 1.98, -2.62, 1.12, 0.09], [0, 2.92, -3.22, 0.68, 0.09]], 1, true), (x, y) => (y > 2.45 ? accent : 0xf8f9fa));
  metal.add(cyl(0.006, 0.006, 0.5, 5), 0x333333, 0.1, 2.45, -0.2, -0.4, 0, 0);
  const chassis = new THREE.Group();
  chassis.add(skin.mesh(M.paint), metal.mesh(M.metal), dull.mesh(M.dull), glass.mesh(M.glass, false));
  // propeller: two twisted blades, a polished spinner, and the disc they blur into
  const prop = new THREE.Group();
  prop.position.set(0, 1.22, 3.32);
  const pm = new Parts();
  for (const s of [0, Math.PI]) {
    pm.add(grid(8, 2, (u, v) => {
      const r = 0.1 + u * 0.82;
      const w = 0.085 * Math.sin(Math.PI * Math.min(1, 0.28 + u * 0.66));
      const tw = 0.95 - u * 0.65;
      return [(v - 0.5) * 2 * w * Math.cos(tw), r, (v - 0.5) * 2 * w * Math.sin(tw)];
    }), (x, y) => (Math.abs(y) > 0.84 ? 0xe04030 : 0x3a3f45), 0, 0, 0, 0, 0, s);
  }
  pm.add(lathe([[0.15, -0.06], [0.14, 0.06], [0.09, 0.2], [0.001, 0.3]], 18), 0xe4e8ec, 0, 0, 0, Math.PI / 2, 0, 0);
  prop.add(pm.mesh(M.metal));
  const blur = new THREE.Mesh(new THREE.CircleGeometry(0.92, 28), new THREE.MeshBasicMaterial({ color: 0x4b5158, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false }));
  prop.add(blur);
  chassis.add(prop);
  const light = lamp(0xffffff, 0.06, -0.0, 0.98, 3.12, 2.8);
  chassis.add(light, lamp(0xef4444, 0.05, span, 2.3, 0.5), lamp(0x22c55e, 0.05, -span, 2.3, 0.5), lamp(0xff3b30, 0.05, 0, 2.98, -3.5, 1.4));
  const gear = new THREE.Group();
  const nose = undercarriage(gear, 0, 0.95, 2.45, 0.2, false, M);
  const wheels = [nose.spin];
  for (const s of [-1, 1]) wheels.push(undercarriage(gear, s * 1.18, 0.4, 0.05, 0.22, false, M).spin);
  chassis.add(gear);
  root.add(chassis);
  return { paintMat: M.paint, wheels, frontSteerPivots: [nose.pivot], headlightMeshes: [light], propeller: prop };
}

// ------------------------------------------------------------------ rocket

/** Exhaust: a bright core with shock diamonds, fading outwards and downwards. */
function flame(r: number, len: number): THREE.Mesh {
  const g = new THREE.CylinderGeometry(r, r * 0.5, len, 24, 24, true);
  g.translate(0, -len / 2, 0);
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: `varying float vY; varying vec3 vN; varying vec3 vV;
        void main() { vY = -position.y / ${len.toFixed(1)}; vec3 p = position; p.xz *= 1.0 + 0.75 * sin(min(1.0, vY * 1.6) * 1.57) - vY * 0.8;
          vec4 mv = modelViewMatrix * vec4(p, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying float vY; varying vec3 vN; varying vec3 vV;
        void main() { float core = pow(abs(dot(vN, vV)), 1.6); float d = 0.7 + 0.3 * sin(vY * 46.0); float f = pow(1.0 - vY, 1.7);
          vec3 c = mix(vec3(1.0, 0.36, 0.08), vec3(1.0, 0.9, 0.7), core * (1.0 - vY * 0.7));
          gl_FragColor = vec4(c * (1.4 + core * d * 1.6) * f * core, 1.0); }`,
    }),
  );
  m.frustumCulled = false;
  return m;
}

/** Two-stage launcher with a crew capsule, grid fins and landing legs. 18.5 m tall. */
export function buildRocket(root: THREE.Group, accent: number): CraftParts {
  const M = mats();
  const skin = new Parts();
  const metal = new Parts();
  const dull = new Parts();
  const glass = new Parts();
  const soot = (y: number) => {
    // reused boosters carry the scorch marks of their last landing
    const k = Math.max(0, Math.min(1, (6.6 - y) / 4.6)) * (0.62 + 0.25 * Math.sin(y * 5));
    return new THREE.Color(0xf3f4f5).lerp(new THREE.Color(0x4a4744), k).getHex();
  };
  const R = 1.2;
  const first: Array<[number, number]> = [];
  for (let y = 1.25; y <= 11.0; y += 0.325) first.push([R, y]);
  skin.add(lathe(first, 48), (x, y) => (Math.abs((y % 2.45) - 0.06) < 0.05 ? 0xaeb3b8 : soot(y)));
  dull.add(lathe([[R + 0.003, 11.0], [R + 0.003, 12.3]], 48), 0x1c1e21);
  const second: Array<[number, number]> = [];
  for (let y = 12.3; y <= 14.4; y += 0.35) second.push([R, y]);
  skin.add(lathe(second, 48), 0xf3f4f5);
  // trunk with solar cells, then the capsule
  skin.add(lathe([[R, 14.4], [1.12, 14.6], [1.12, 15.6]], 48), (x, y, z) => (y > 14.55 && x > 0 ? 0x111c33 : 0xf3f4f5));
  skin.add(lathe([[1.13, 15.6], [1.13, 15.72], [1.04, 16.2], [0.85, 16.95], [0.62, 17.55], [0.5, 17.78], [0.3, 18.0], [0.001, 18.12]], 48), 0xf8f9fa);
  for (let k = 0; k < 4; k++) {
    const a = k * (Math.PI / 2) + Math.PI / 4;
    // SuperDraco-style pods and windows
    const pod = body([[-0.6, 0.05, 0.04, 0], [-0.25, 0.2, 0.11, 0], [0.3, 0.17, 0.09, 0], [0.65, 0.03, 0.03, 0]], 12, 12);
    pod.rotateX(-Math.PI / 2 - 0.22);
    skin.add(pod, 0xe9ebed, Math.sin(a) * 0.98, 16.3, Math.cos(a) * 0.98, 0, a, 0);
    const w = new THREE.CircleGeometry(0.13, 18);
    w.rotateX(-0.27);
    glass.add(w, 0x0d1420, Math.sin(k * 1.57) * 0.955, 16.62, Math.cos(k * 1.57) * 0.955, 0, k * 1.5708, 0);
    // engine bells
  }
  const bell = () => lathe([[0.09, 0.42], [0.075, 0.34], [0.13, 0.2], [0.2, 0.02], [0.23, -0.16]], 18);
  metal.add(bell(), 0x8a7f74, 0, 0.86, 0);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    metal.add(bell(), 0x8a7f74, Math.cos(a) * 0.78, 0.86, Math.sin(a) * 0.78);
  }
  dull.add(lathe([[R, 1.25], [R * 1.02, 1.05], [0.02, 1.1]], 40), 0x2a2927);
  // cable raceway and vents
  skin.add(box(0.2, 9.6, 0.12), 0xe3e5e7, 0, 6.2, R + 0.02);
  // grid fins
  for (let k = 0; k < 4; k++) {
    const a = k * (Math.PI / 2);
    const f = new Parts();
    for (let i = 0; i <= 6; i++) {
      f.add(box(0.72, 0.02, 0.07), 0x5c5f63, 0.4, i * 0.12 - 0.36, 0);
      f.add(box(0.02, 0.74, 0.07), 0x5c5f63, 0.05 + i * 0.118, 0, 0);
    }
    const g = f.mesh(M.metal);
    g.position.set(Math.cos(a) * (R + 0.04), 11.55, -Math.sin(a) * (R + 0.04));
    g.rotation.y = a;
    root.add(g);
  }
  // logo stripe
  skin.add(lathe([[R + 0.006, 9.2], [R + 0.006, 9.55]], 48), accent);
  const chassis = new THREE.Group();
  chassis.add(skin.mesh(M.paint), metal.mesh(M.metal), dull.mesh(M.dull), glass.mesh(M.glass, false));
  // move the grid fins with the body
  for (const o of [...root.children]) if ((o as THREE.Mesh).isMesh) chassis.add(o);
  // legs hinge at the base and swing out
  const legs: THREE.Group[] = [];
  for (let k = 0; k < 4; k++) {
    const mount = new THREE.Group();
    mount.rotation.y = k * (Math.PI / 2) + Math.PI / 4;
    const hinge = new THREE.Group();
    hinge.position.set(0, 1.45, R + 0.05);
    const lp = new Parts();
    lp.add(body([[0, 0.16, 0.07, 0, 3], [1.6, 0.13, 0.06, 0, 3], [3.0, 0.07, 0.05, 0, 3], [3.15, 0.02, 0.02, 0]], 14, 12), 0x26282b, 0, 0, 0, -Math.PI / 2, 0, 0);
    lp.add(cyl(0.17, 0.17, 0.07, 14), 0x3a3d41, 0, 3.12, 0.02, Math.PI / 2 - 0.45, 0, 0);
    hinge.add(lp.mesh(M.dull));
    mount.add(hinge);
    chassis.add(mount);
    legs.push(hinge);
  }
  const flameCone = flame(0.95, 11);
  flameCone.position.y = 0.75;
  flameCone.visible = false;
  chassis.add(flameCone);
  const beacon = lamp(0xffffff, 0.07, 0, 15.1, 1.16, 2.4);
  chassis.add(beacon);
  root.add(chassis);
  return { paintMat: M.paint, wheels: [], frontSteerPivots: [], headlightMeshes: [beacon], flameCone, legs };
}

// ------------------------------------------------------------------ lunar rover

export function buildRover(root: THREE.Group, chassis: THREE.Group): CraftParts {
  const M = mats();
  const foil = new THREE.MeshPhysicalMaterial({ vertexColors: true, metalness: 0.95, roughness: 0.26 });
  // crinkled kapton: normals knocked about
  foil.flatShading = true;
  const metal = new Parts();
  const dull = new Parts();
  const gold = new Parts();
  const white = new Parts();
  // tubular frame
  for (const s of [-1, 1]) {
    rod(metal, 0xc7ccd1, [s * 0.62, 0.6, -1.6], [s * 0.62, 0.6, 1.6], 0.045);
    rod(metal, 0xc7ccd1, [s * 0.62, 0.6, 1.6], [s * 0.4, 0.62, 1.78], 0.04);
    for (const z of [1.25, 0, -1.25]) {
      rod(metal, 0xaab0b6, [s * 0.6, 0.62, z + 0.1], [s * 0.9, 0.42, z], 0.035);
      rod(metal, 0xaab0b6, [s * 0.6, 0.52, z - 0.1], [s * 0.9, 0.36, z], 0.03);
      // fenders
      const f = new THREE.CylinderGeometry(0.47, 0.47, 0.34, 18, 1, true, -Math.PI * 0.5, Math.PI * 0.95);
      f.rotateZ(Math.PI / 2);
      dull.add(f, 0xe9eaea, s * 1.02, 0.4, z, -0.15, 0, 0);
    }
    // seats of webbing
    dull.add(box(0.5, 0.05, 0.5), 0x9b927f, s * 0.34, 0.92, 0.12);
    dull.add(box(0.5, 0.62, 0.05), 0x9b927f, s * 0.34, 1.24, -0.16, -0.14, 0, 0);
    for (const dx of [-0.25, 0.25]) rod(metal, 0xd3d7db, [s * 0.34 + dx, 0.62, -0.16], [s * 0.34 + dx, 1.56, -0.25], 0.018);
    rod(metal, 0xd3d7db, [s * 0.34 - 0.25, 1.56, -0.25], [s * 0.34 + 0.25, 1.56, -0.25], 0.018);
    dull.add(box(0.44, 0.04, 0.4), 0x4b5058, s * 0.34, 0.66, 0.85, 0.35, 0, 0);
  }
  for (const z of [-1.6, -0.6, 0.55, 1.6]) rod(metal, 0xc7ccd1, [-0.62, 0.6, z], [0.62, 0.6, z], 0.035);
  dull.add(box(1.24, 0.03, 2.2), 0x8f959b, 0, 0.6, 0.45);
  // foil-wrapped batteries and equipment
  const crinkle = (w: number, h: number, d: number) => {
    const g = new THREE.BoxGeometry(w, h, d, 9, 5, 7);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const n = Math.sin(p.getX(i) * 47.1 + p.getY(i) * 31.7 + p.getZ(i) * 53.3) * 0.014;
      p.setXYZ(i, p.getX(i) + n, p.getY(i) + n * 0.8, p.getZ(i) - n);
    }
    g.computeVertexNormals();
    return g;
  };
  gold.add(crinkle(1.15, 0.34, 0.7), 0xe8a72c, 0, 0.82, 1.4);
  gold.add(crinkle(1.2, 0.5, 0.75), 0xe8a72c, 0, 0.9, -1.15);
  white.add(crinkle(0.46, 0.34, 0.5), 0xeceeef, -0.32, 1.3, -1.12);
  // console with a T-handle controller
  dull.add(box(0.34, 0.26, 0.16), 0x3c4148, 0, 1.12, 0.62, -0.5, 0, 0);
  rod(metal, 0x9aa0a6, [0, 0.62, 0.7], [0, 1.05, 0.64], 0.03);
  rod(dull, 0x1f2327, [0, 1.0, 0.34], [0, 1.12, 0.32], 0.02);
  dull.add(box(0.16, 0.035, 0.035), 0x1f2327, 0, 1.13, 0.32);
  // umbrella antenna
  rod(metal, 0xd3d7db, [0.42, 0.95, 1.5], [0.42, 2.0, 1.5], 0.022);
  const dish = lathe([[0.02, 0], [0.18, 0.025], [0.36, 0.1], [0.52, 0.22]], 20);
  metal.add(dish, 0xd9a441, 0.42, 2.02, 1.5, 0.55, 0.3, 0);
  rod(metal, 0xd3d7db, [0.42, 2.02, 1.5], [0.36, 2.3, 1.68], 0.012);
  // TV camera
  rod(metal, 0xd3d7db, [-0.42, 0.95, 1.6], [-0.42, 1.42, 1.6], 0.022);
  white.add(crinkle(0.16, 0.16, 0.32), 0xeceeef, -0.42, 1.5, 1.62);
  dull.add(cyl(0.05, 0.06, 0.12, 12), 0x15181b, -0.42, 1.5, 1.84, Math.PI / 2, 0, 0);
  const headlightMeshes: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    const l = lamp(0xffffff, 0.07, s * 0.5, 0.82, 1.82, 2.6);
    chassis.add(l);
    headlightMeshes.push(l);
  }
  chassis.add(metal.mesh(M.metal), dull.mesh(M.dull), gold.mesh(foil), white.mesh(foil));
  // woven-wire wheels with titanium chevrons
  const wheels: THREE.Group[] = [];
  const frontSteerPivots: THREE.Group[] = [];
  const tyre = new Parts();
  for (let k = 0; k < 28; k++) {
    const a = (k / 28) * Math.PI * 2;
    for (const s of [-1, 1]) {
      const g = box(0.15, 0.012, 0.05);
      g.rotateY(s * 0.6);
      g.translate(s * 0.065, 0.365, 0);
      g.rotateX(a);
      tyre.add(g, 0xb7bcc2);
    }
  }
  tyre.add(lathe([[0.24, -0.13], [0.33, -0.13], [0.355, -0.06], [0.36, 0], [0.355, 0.06], [0.33, 0.13], [0.24, 0.13]], 28), 0x6f757b, 0, 0, 0, 0, 0, Math.PI / 2);
  tyre.add(lathe([[0.001, -0.05], [0.1, -0.09], [0.25, -0.02], [0.25, 0.02], [0.1, 0.09], [0.001, 0.05]], 20), 0xd6dade, 0, 0, 0, 0, 0, Math.PI / 2);
  const wheelMesh = tyre.mesh(M.metal);
  for (const wz of [1.25, 0, -1.25]) {
    for (const wx of [-1.02, 1.02]) {
      const pivot = new THREE.Group();
      pivot.position.set(wx, 0.36, wz);
      const spin = new THREE.Group();
      spin.add(wheelMesh.clone());
      pivot.add(spin);
      root.add(pivot);
      wheels.push(spin);
      if (wz > 0.5) frontSteerPivots.push(pivot);
    }
  }
  return { paintMat: M.paint, wheels, frontSteerPivots, headlightMeshes };
}

// ------------------------------------------------------------------ saucer

export function buildSaucer(chassis: THREE.Group): CraftParts {
  const M = mats();
  M.paint.metalness = 0.85;
  M.paint.roughness = 0.22;
  const hull = new Parts();
  const profile: Array<[number, number]> = [];
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    // underside, sharp rim, long upper slope
    profile.push(t < 0.4 ? [0.5 + 2.45 * Math.sin((t / 0.4) * 1.5708), 0.28 + 0.52 * (1 - Math.cos((t / 0.4) * 1.5708))] : [2.95 - 1.65 * ((t - 0.4) / 0.6) ** 0.8, 0.8 + 0.72 * Math.sin(((t - 0.4) / 0.6) * 1.5708)]);
  }
  hull.add(lathe(profile, 72), 0xc9d0d8);
  for (const [r, y] of [[2.42, 1.17], [1.86, 1.42]]) hull.add(new THREE.TorusGeometry(r, 0.018, 5, 72), 0x4b525b, 0, y, 0, Math.PI / 2, 0, 0);
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    rod(hull, 0x4b525b, [Math.cos(a) * 1.86, 1.42, Math.sin(a) * 1.86], [Math.cos(a) * 2.42, 1.17, Math.sin(a) * 2.42], 0.014, 5);
  }
  hull.add(lathe([[1.32, 1.5], [1.42, 1.56], [1.32, 1.62]], 48), 0x7d858e);
  chassis.add(hull.mesh(M.paint));
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(1.3, 36, 18, 0, Math.PI * 2, 0, Math.PI * 0.5),
    new THREE.MeshPhysicalMaterial({ color: 0x9fe9f5, transparent: true, opacity: 0.32, roughness: 0.03, metalness: 0.1, clearcoat: 1, depthWrite: false }),
  );
  dome.position.y = 1.58;
  dome.scale.y = 0.78;
  chassis.add(dome);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.93, 0.035, 8, 72), new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x22d3ee, emissiveIntensity: 2.6 }));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.8;
  chassis.add(ring);
  const propeller = new THREE.Group();
  propeller.position.y = 0.36;
  propeller.rotation.x = Math.PI / 2;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    propeller.add(lamp(i % 2 ? 0xc084fc : 0x67e8f9, 0.09, Math.sin(a) * 1.75, Math.cos(a) * 1.75, 0, 2.6));
  }
  chassis.add(propeller);
  const beam = lamp(0xa5f3fc, 0.3, 0, 0.3, 0, 2.8);
  beam.scale.y = 0.3;
  chassis.add(beam);
  return { paintMat: M.paint, wheels: [], frontSteerPivots: [], headlightMeshes: [beam], propeller };
}
