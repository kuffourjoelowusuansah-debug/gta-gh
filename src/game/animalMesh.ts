import * as THREE from 'three';

/**
 * Sculpted animal bodies.
 *
 * Every animal is built from smooth lofted surfaces (a spline through cross-sections, like a
 * sculptor's armature): one continuous body that runs from the rump through the ribcage and
 * neck, a head with cranium, cheeks and muzzle, and jointed legs with thigh, knee or hock,
 * cannon bone, fetlock and hoof or paw. Vertices carry soft skinning weights so the legs,
 * neck and tail bend smoothly in the instanced animation shader instead of rotating as
 * separate blocks.
 */

export const PART_BODY = 0;
export const PART_FL = 1;
export const PART_FR = 2;
export const PART_BL = 3;
export const PART_BR = 4;
export const PART_HEAD = 5;
export const PART_TAIL = 6;
export const PART_WING_L = 7;
export const PART_WING_R = 8;

/** Where the fragment shader paints a coat pattern: 0 none, 1 body, 2 legs (horizontal bands). */
export const PAT_NONE = 0;
export const PAT_BODY = 1;
export const PAT_LEG = 2;

type V3 = [number, number, number];
type ColorFn = (p: V3, u: number, up: number, side: number) => number;

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
const norm = (a: V3): V3 => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** One cross-section of a loft. */
export interface Sec {
  c: V3;
  rx: number;
  ryT: number;
  ryB?: number;
  /** Superellipse exponent: 2 = ellipse, higher = boxier. */
  sq?: number;
  /** Skinning weight for the loft's part. */
  w?: number;
  /** Weight of the lower-leg joint. */
  kw?: number;
}

export interface LoftOpts {
  seg?: number;
  sub?: number;
  /** Lateral reference axis for the cross-section frame. */
  ref?: V3;
  color: number | ColorFn;
  part?: number;
  pivot?: V3;
  knee?: V3;
  pat?: number;
  /** Rounded end caps, as a fraction of the end radius (0 = flat). */
  capStart?: number;
  capEnd?: number;
  /** Radial multiplier: lumps for wool and manes. */
  bump?: (u: number, a: number) => number;
}

function catmull(p0: number, p1: number, p2: number, p3: number, t: number) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

export class SkinBuilder {
  private pos: number[] = [];
  private col: number[] = [];
  private part: number[] = [];
  private pivot: number[] = [];
  private weight: number[] = [];
  private knee: number[] = [];
  private pat: number[] = [];
  private idx: number[] = [];
  private c = new THREE.Color();
  /** Applied to every vertex: lets a whole group (a kangaroo's tilted body) be rotated. */
  xform: ((p: V3) => V3) | null = null;
  /** 1 = full detail; 0.5 = the light version used far away and on low-end phones. */
  constructor(public detail = 1) {}

  private vert(p: V3, color: number, part: number, pivot: V3, w: number, knee: V3, kw: number, pat: number) {
    const q = this.xform ? this.xform(p) : p;
    this.pos.push(q[0], q[1], q[2]);
    this.c.setHex(color);
    this.col.push(this.c.r, this.c.g, this.c.b);
    this.part.push(part);
    const pv = this.xform && part === PART_HEAD ? this.xform(pivot) : pivot;
    this.pivot.push(pv[0], pv[1], pv[2]);
    this.weight.push(w);
    this.knee.push(knee[0], knee[1], knee[2], kw);
    this.pat.push(pat);
    return this.pos.length / 3 - 1;
  }

  loft(secs: Sec[], o: LoftOpts) {
    if (secs.length < 2) return;
    const seg = Math.max(5, Math.round((o.seg ?? 12) * this.detail));
    const subN = Math.max(1, Math.round((o.sub ?? 4) * this.detail));
    const part = o.part ?? PART_BODY;
    const pivot = o.pivot ?? [0, 0, 0];
    const knee = o.knee ?? [0, 0, 0];
    const pat = o.pat ?? PAT_NONE;
    const ref = o.ref ?? [1, 0, 0];
    // densify through a Catmull-Rom spline
    const S: Sec[] = [];
    const get = (i: number) => secs[Math.max(0, Math.min(secs.length - 1, i))];
    for (let i = 0; i < secs.length - 1; i++) {
      const a = get(i - 1);
      const b = get(i);
      const c = get(i + 1);
      const d = get(i + 2);
      const n = i === secs.length - 2 ? subN + 1 : subN;
      for (let k = 0; k < n; k++) {
        const t = k / subN;
        const f = (sel: (s: Sec) => number) => catmull(sel(a), sel(b), sel(c), sel(d), t);
        S.push({
          c: [f((s) => s.c[0]), f((s) => s.c[1]), f((s) => s.c[2])],
          rx: Math.max(0.0005, f((s) => s.rx)),
          ryT: Math.max(0.0005, f((s) => s.ryT)),
          ryB: Math.max(0.0005, f((s) => s.ryB ?? s.ryT)),
          sq: lerp(b.sq ?? 2, c.sq ?? 2, t),
          w: lerp(b.w ?? 1, c.w ?? 1, t),
          kw: lerp(b.kw ?? 0, c.kw ?? 0, t),
        });
      }
    }
    const N = S.length;
    const tangents: V3[] = S.map((s, i) => norm(sub(S[Math.min(N - 1, i + 1)].c, S[Math.max(0, i - 1)].c)));
    const color = o.color;
    const rings: number[][] = [];
    for (let i = 0; i < N; i++) {
      const s = S[i];
      const t = tangents[i];
      let side = sub(ref, mul(t, dot(ref, t)));
      if (len(side) < 1e-4) side = Math.abs(t[1]) < 0.9 ? cross([0, 1, 0], t) : cross([0, 0, 1], t);
      side = norm(side);
      const up = norm(cross(t, side));
      const u = i / (N - 1);
      const ring: number[] = [];
      for (let j = 0; j < seg; j++) {
        const a = (j / seg) * Math.PI * 2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const e = 2 / (s.sq ?? 2);
        const sx = Math.sign(ca) * Math.pow(Math.abs(ca), e);
        const sy = Math.sign(sa) * Math.pow(Math.abs(sa), e);
        const bump = o.bump ? o.bump(u, a) : 1;
        const ry = sy >= 0 ? s.ryT : s.ryB!;
        const p = add(s.c, add(mul(side, s.rx * sx * bump), mul(up, ry * sy * bump)));
        const col = typeof color === 'number' ? color : color(p, u, sy, sx);
        ring.push(this.vert(p, col, part, pivot, s.w ?? 1, knee, s.kw ?? 0, pat));
      }
      rings.push(ring);
    }
    for (let i = 0; i < N - 1; i++) {
      const r0 = rings[i];
      const r1 = rings[i + 1];
      for (let j = 0; j < seg; j++) {
        const j1 = (j + 1) % seg;
        this.idx.push(r0[j], r0[j1], r1[j], r0[j1], r1[j1], r1[j]);
      }
    }
    // rounded caps: a pole beyond each end
    const cap = (end: boolean, k: number) => {
      const s = S[end ? N - 1 : 0];
      const t = tangents[end ? N - 1 : 0];
      const r = (s.rx + s.ryT + (s.ryB ?? s.ryT)) / 3;
      const p = add(s.c, mul(t, (end ? 1 : -1) * r * k));
      const col = typeof color === 'number' ? color : color(p, end ? 1 : 0, 0, 0);
      const pole = this.vert(p, col, part, pivot, s.w ?? 1, knee, s.kw ?? 0, pat);
      const ring = rings[end ? N - 1 : 0];
      for (let j = 0; j < seg; j++) {
        const j1 = (j + 1) % seg;
        if (end) this.idx.push(ring[j], ring[j1], pole);
        else this.idx.push(ring[j1], ring[j], pole);
      }
    };
    cap(false, o.capStart ?? 0.5);
    cap(true, o.capEnd ?? 0.5);
  }

  /** A tube along a polyline of points with per-point radius. */
  tube(pts: V3[], radii: number[], o: LoftOpts & { flat?: number; weights?: number[] }) {
    const secs: Sec[] = pts.map((c, i) => ({
      c,
      rx: radii[i],
      ryT: radii[i] * (o.flat ?? 1),
      w: o.weights ? o.weights[i] : undefined,
    }));
    this.loft(secs, { seg: 8, sub: 3, capStart: 0.3, capEnd: 0.6, ...o });
  }

  /** An ellipsoid with semi-axes (rx, ry, rz) along an axis. */
  ellipsoid(center: V3, rx: number, ry: number, rz: number, o: LoftOpts & { axis?: V3 }) {
    const ax = norm(o.axis ?? [0, 0, 1]);
    const secs: Sec[] = [];
    const n = 7;
    for (let k = 1; k < n; k++) {
      const th = (k / n) * Math.PI;
      const s = Math.sin(th);
      secs.push({ c: add(center, mul(ax, -Math.cos(th) * rz)), rx: rx * s, ryT: ry * s });
    }
    const endR = Math.sin(Math.PI / n);
    this.loft(secs, { seg: 10, sub: 2, capStart: (1 - Math.cos(Math.PI / n)) / endR, capEnd: (1 - Math.cos(Math.PI / n)) / endR, ...o });
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aPart', new THREE.Float32BufferAttribute(this.part, 1));
    g.setAttribute('aPivot', new THREE.Float32BufferAttribute(this.pivot, 3));
    g.setAttribute('aWeight', new THREE.Float32BufferAttribute(this.weight, 1));
    g.setAttribute('aKnee', new THREE.Float32BufferAttribute(this.knee, 4));
    g.setAttribute('aPat', new THREE.Float32BufferAttribute(this.pat, 1));
    g.setIndex(this.idx);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
}

// ------------------------------------------------------------------------------ anatomy

export interface AnimalDef {
  len: number;
  bodyH: number;
  bodyW: number;
  leg: number;
  legW: number;
  neck: number;
  neckTilt: number;
  head: [number, number, number];
  colors: { body: number; belly: number; leg: number; head: number; hoof: number };
  pattern?: 'zebra' | 'giraffe' | 'cow' | 'pinto' | 'tabby' | 'spots';
  tail?: 'short' | 'long' | 'tuft' | 'bushy' | 'thick' | 'curly';
  ears?: 'pointy' | 'floppy' | 'round' | 'big' | 'long';
  horns?: 'antlers' | 'palmate' | 'curved' | 'short' | 'ossicones' | 'tusks';
  mane?: number;
  hump?: 1 | 2;
  wool?: number;
  trunk?: boolean;
  biped?: boolean;
  bodyTilt?: number;
  snout?: number;
  feet?: 'hoof' | 'paw' | 'pad' | 'claw';
  /** Long horse-style tail hair (otherwise a thin tail). */
  hairTail?: boolean;
  /** Bird: a beak instead of a muzzle, feathered wings folded on the body. */
  bird?: boolean;
  /** Lion: a big shaggy mane round the head. */
  ruff?: boolean;
  /** Muzzle width factor. */
  muzzle?: number;
  /** Tortoise: a domed shell. */
  shell?: boolean;
}

function mix(a: number, b: number, t: number) {
  const ca = new THREE.Color(a);
  ca.lerp(new THREE.Color(b), t);
  return ca.getHex();
}

export function buildAnimal(def: AnimalDef, detail = 1): THREE.BufferGeometry {
  const b = new SkinBuilder(detail);
  const { len: L, bodyH: H, bodyW: W, leg, legW } = def;
  const [hw, hh, hl0] = def.head;
  const tilt = def.bodyTilt ?? 0;
  const by = leg + (tilt ? Math.max(H * 0.4, L * 0.5 * Math.abs(Math.sin(tilt)) * 0.95) : H * 0.4);
  const bodyCenter: V3 = [0, by, 0];
  const rotTilt = (p: V3): V3 => {
    if (!tilt) return p;
    const y = p[1] - bodyCenter[1];
    const z = p[2] - bodyCenter[2];
    const c = Math.cos(tilt);
    const s = Math.sin(tilt);
    return [p[0], bodyCenter[1] + y * c - z * s, bodyCenter[2] + y * s + z * c];
  };
  const bellyLine = by - H * 0.18;
  const coat = (p: V3, _u: number, up: number) => {
    if (def.bird) return up < -0.35 ? def.colors.belly : def.colors.body;
    // darker along the spine, lighter belly, a soft blend between
    if (up < -0.25) return mix(def.colors.body, def.colors.belly, Math.min(1, (-up - 0.25) * 2.5));
    if (up > 0.75 && !def.wool) return mix(def.colors.body, 0x000000, (up - 0.75) * 0.35);
    return p[1] < bellyLine - H * 0.3 ? def.colors.belly : def.colors.body;
  };
  const pat = def.pattern ? PAT_BODY : PAT_NONE;

  // ---------------------------------------------------------------- torso + neck
  const hump = (z: number) => {
    if (!def.hump || def.shell) return 0;
    const hs = def.hump === 2 ? [-0.18, 0.12] : [-0.02];
    let h = 0;
    for (const hz of hs) h += Math.exp(-(((z / L - hz) / 0.12) ** 2)) * H * (def.hump === 2 ? 0.42 : 0.55);
    return h;
  };
  const woolK = def.wool ? 1.22 : 1;
  const torso: Array<[number, number, number, number, number, number]> = def.bird
    ? [
        // z, y, rx, ryT, ryB, sq  (egg-shaped bird body)
        [-0.5, 0.08, 0.16, 0.14, 0.16, 2],
        [-0.3, 0.02, 0.4, 0.4, 0.42, 2],
        [0.0, 0.0, 0.5, 0.48, 0.52, 2],
        [0.28, 0.06, 0.44, 0.44, 0.48, 2],
        [0.45, 0.16, 0.28, 0.3, 0.32, 2],
      ]
    : def.shell
      ? [
          [-0.5, -0.1, 0.3, 0.12, 0.08, 2],
          [-0.38, -0.05, 0.46, 0.42, 0.14, 2],
          [-0.15, 0.0, 0.52, 0.62, 0.16, 2],
          [0.1, 0.0, 0.52, 0.62, 0.16, 2],
          [0.32, -0.05, 0.46, 0.44, 0.14, 2],
          [0.48, -0.1, 0.3, 0.14, 0.08, 2],
        ]
      : [
          [-0.5, 0.12, 0.22, 0.2, 0.24, 2],
          [-0.42, 0.06, 0.44, 0.44, 0.44, 2.3],
          [-0.28, 0.05, 0.5, 0.48, 0.46, 2.4],
          [-0.1, 0.0, 0.46, 0.44, 0.42, 2.2],
          [0.1, -0.02, 0.5, 0.46, 0.54, 2.2],
          [0.27, 0.02, 0.46, 0.5, 0.54, 2.2],
          [0.42, 0.08, 0.34, 0.42, 0.44, 2],
        ];
  const torsoSecs: Sec[] = torso.map(([z, y, rx, ryT, ryB, sq]) => ({
    c: [0, by + y * H, z * L] as V3,
    rx: rx * W * woolK,
    ryT: ryT * H * woolK + hump(z * L),
    ryB: ryB * H * woolK,
    sq,
    w: 0,
  }));

  // neck: rises from the front of the chest toward the head
  const nd: V3 = [0, Math.sin(def.neckTilt), Math.cos(def.neckTilt)];
  const frontTop = rotTilt([0, by + H * 0.22, L * 0.42]);
  const neckRoot: V3 = tilt ? frontTop : [0, by + H * 0.22, L * 0.4];
  const neckLen = Math.max(def.neck, 0.04);
  const neckEnd = add(neckRoot, mul(nd, neckLen));
  const neckR0x = def.bird ? W * 0.2 : Math.max(W * 0.3, hw * 0.5);
  const neckR0y = def.bird ? H * 0.2 : Math.max(H * 0.36, hh * 0.5);
  const neckSecs: Sec[] = [];
  const nN = def.neck > 0.6 ? 4 : 3;
  for (let k = 1; k <= nN; k++) {
    const t = k / nN;
    neckSecs.push({
      c: add(neckRoot, mul(nd, neckLen * t)),
      rx: lerp(neckR0x, hw * 0.4, t) * (def.wool && def.neck > 0.5 ? 1.25 : 1),
      ryT: lerp(neckR0y, hh * 0.42, t) * (def.wool && def.neck > 0.5 ? 1.2 : 1),
      w: Math.min(1, 0.35 + t),
    });
  }
  // the torso is tilted for upright animals (kangaroo, penguin); the neck isn't
  b.xform = tilt ? rotTilt : null;
  const shellCol = (p: V3, _u: number, up: number) => {
    if (up < -0.1) return 0x8a7a55;
    // scutes: a hexagonal-ish grid of plates with dark seams
    const a = Math.sin(p[2] * 26) * Math.sin(p[0] * 26 + p[1] * 10);
    return Math.abs(a) < 0.12 ? 0x2f2a1f : mix(0x6b5a35, 0x8a7444, (Math.sin(p[0] * 13) + 1) * 0.5);
  };
  b.loft(torsoSecs, {
    seg: 16,
    sub: 4,
    color: def.shell ? shellCol : def.wool ? (p, u, up) => (up < -0.6 ? mix(def.wool!, 0x9a8f7c, 0.25) : def.wool!) : coat,
    pat: def.wool || def.shell ? PAT_NONE : pat,
    capStart: 0.7,
    capEnd: 0.4,
    bump: def.wool ? (u, a) => 1 + 0.06 * Math.sin(a * 9 + u * 31) * Math.sin(u * 47 + a * 3) : undefined,
  });
  b.xform = null;
  if (def.neck > 0.05 || def.bird) {
    b.loft(
      [
        { c: lerp3(neckRoot, [0, by, L * 0.3], 0.45), rx: neckR0x * 1.05, ryT: neckR0y * 1.05, w: 0 },
        { c: neckRoot, rx: neckR0x, ryT: neckR0y, w: 0.25 },
        ...neckSecs,
      ],
      {
        seg: 12,
        part: PART_HEAD,
        pivot: neckRoot,
        color: def.wool && def.neck > 0.5 ? def.wool : coat,
        pat: def.wool && def.neck > 0.5 ? PAT_NONE : pat,
        capStart: 0.3,
        capEnd: 0.4,
        bump: def.wool && def.neck > 0.5 ? (u, a) => 1 + 0.05 * Math.sin(a * 8 + u * 25) : undefined,
      },
    );
  }

  // ---------------------------------------------------------------- head
  const hp = def.bird ? 0.05 : THREE.MathUtils.clamp(def.neckTilt - 0.5, 0.0, 0.75) + (def.neck < 0.2 ? 0.08 : 0);
  const hd: V3 = norm([0, -Math.sin(hp), Math.cos(hp)]);
  const hl = hl0 * (1 + (def.snout ?? 0) * 0.55);
  const hUp = norm(cross(hd, [1, 0, 0]));
  const headBase = add(neckEnd, add(mul(hd, -hl * 0.12), mul(hUp, hh * 0.05)));
  const hAt = (u: number) => add(headBase, mul(hd, hl * u));
  const mz = def.muzzle ?? (def.snout ? 0.85 : 0.9);
  const headSecs: Sec[] = def.bird
    ? [
        { c: hAt(0), rx: hw * 0.36, ryT: hh * 0.36 },
        { c: hAt(0.3), rx: hw * 0.5, ryT: hh * 0.5 },
        { c: hAt(0.65), rx: hw * 0.42, ryT: hh * 0.4 },
        { c: hAt(0.92), rx: hw * 0.22, ryT: hh * 0.22 },
      ]
    : [
        { c: hAt(0), rx: hw * 0.38, ryT: hh * 0.38, ryB: hh * 0.34 },
        { c: hAt(0.2), rx: hw * 0.5, ryT: hh * 0.5, ryB: hh * 0.46 },
        { c: add(hAt(0.42), mul(hUp, -hh * 0.03)), rx: hw * 0.47, ryT: hh * 0.42, ryB: hh * 0.52 },
        { c: add(hAt(0.7), mul(hUp, -hh * 0.1)), rx: hw * 0.32 * mz, ryT: hh * 0.3, ryB: hh * 0.36 },
        { c: add(hAt(0.97), mul(hUp, -hh * 0.12)), rx: hw * 0.28 * mz, ryT: hh * 0.26, ryB: hh * 0.3 },
      ];
  const headCol = (p: V3, u: number, up: number, side: number) => {
    if (!def.bird && u > 0.62 && up > -0.42 && up < -0.22 && Math.abs(side) > 0.55) return mix(def.colors.head, 0x111111, 0.65); // mouth line
    if (!def.bird && def.snout && u > 0.8) return mix(def.colors.head, 0x1a1a1a, 0.2);
    if (up < -0.4) return mix(def.colors.head, def.colors.belly, 0.6);
    return def.colors.head;
  };
  b.loft(headSecs, { seg: 14, part: PART_HEAD, pivot: neckRoot, color: headCol, pat, capStart: 0.6, capEnd: def.bird ? 0.5 : 0.55 });
  const tip = add(hAt(1.0), mul(hUp, -hh * 0.12));
  const lateral: V3 = [1, 0, 0];

  // eyes, set forward on predators, to the side on grazers
  const predator = def.feet === 'paw';
  const eu = predator ? 0.3 : 0.26;
  for (const s of [-1, 1]) {
    const ec = add(add(hAt(eu), mul(lateral, s * hw * (predator ? 0.36 : 0.45))), mul(hUp, hh * (predator ? 0.22 : 0.16)));
    const er = Math.max(0.008, hw * (def.bird ? 0.12 : 0.085));
    b.ellipsoid(ec, er, er, er * 0.8, { color: predator ? 0x3a2a0a : 0x120c08, part: PART_HEAD, pivot: neckRoot, axis: hd });
    b.ellipsoid(add(ec, add(mul(lateral, s * er * 0.55), mul(hUp, er * 0.45))), er * 0.28, er * 0.28, er * 0.2, { color: 0xf5f5f5, part: PART_HEAD, pivot: neckRoot, axis: hd });
  }

  // nose: a moist dark pad on dogs, cats and bears; nostrils on grazers; a disc on pigs; a beak on birds
  if (def.bird) {
    const beakL = hl * (def.snout ? 0.6 + def.snout : 0.7);
    b.tube(
      [add(hAt(0.8), mul(hUp, -hh * 0.02)), add(hAt(0.8 + beakL / hl * 0.5), mul(hUp, -hh * 0.06)), add(hAt(0.8 + beakL / hl), mul(hUp, -hh * 0.14))],
      [hw * 0.2, hw * 0.11, hw * 0.015],
      { color: def.colors.hoof, part: PART_HEAD, pivot: neckRoot, ref: lateral, flat: 0.8 },
    );
  } else if (def.muzzle && def.muzzle > 1.1) {
    // pig snout disc
    b.ellipsoid(add(tip, mul(hd, hl * 0.02)), hw * 0.26, hh * 0.22, hl * 0.05, { color: mix(def.colors.head, 0x9a4a4a, 0.35), part: PART_HEAD, pivot: neckRoot, axis: hd });
    for (const s of [-1, 1]) b.ellipsoid(add(add(tip, mul(hd, hl * 0.06)), mul(lateral, s * hw * 0.08)), hw * 0.04, hh * 0.06, hl * 0.01, { color: 0x3a1a1a, part: PART_HEAD, pivot: neckRoot, axis: hd });
  } else if (def.snout) {
    b.ellipsoid(add(add(tip, mul(hd, hl * 0.015)), mul(hUp, hh * 0.08)), hw * 0.16 * mz, hh * 0.11, hl * 0.05, { color: 0x141210, part: PART_HEAD, pivot: neckRoot, axis: hd });
  } else if (!def.trunk) {
    for (const s of [-1, 1]) {
      b.ellipsoid(add(add(tip, mul(lateral, s * hw * 0.15 * mz)), mul(hUp, hh * 0.02)), hw * 0.05, hh * 0.07, hl * 0.03, { color: 0x1a1410, part: PART_HEAD, pivot: neckRoot, axis: hd });
    }
  }

  // ears
  if (def.ears) {
    for (const s of [-1, 1]) {
      const sideV = mul(lateral, s);
      let base: V3;
      let dir: V3;
      let eL: number;
      let eW: number;
      let col = def.colors.head;
      switch (def.ears) {
        case 'big':
          base = add(add(hAt(0.08), mul(sideV, hw * 0.42)), mul(hUp, hh * 0.15));
          dir = norm([s * 0.35, -1, -0.15]);
          eL = hh * 1.15;
          eW = hl * 0.75;
          break;
        case 'floppy':
          base = add(add(hAt(0.1), mul(sideV, hw * 0.42)), mul(hUp, hh * 0.35));
          dir = norm(add(mul(sideV, 0.45), [0, -1, 0.1]));
          eL = hh * 0.62;
          eW = hw * 0.26;
          col = def.colors.leg;
          break;
        case 'long':
          base = add(add(hAt(0.1), mul(sideV, hw * 0.2)), mul(hUp, hh * 0.42));
          dir = norm(add(add(mul(hUp, 1), mul(sideV, 0.18)), mul(hd, -0.25)));
          eL = hh * (def.feet === 'paw' ? 1.5 : 0.8);
          eW = hw * 0.22;
          break;
        case 'round':
          base = add(add(hAt(0.12), mul(sideV, hw * 0.32)), mul(hUp, hh * 0.42));
          dir = norm(add(add(mul(hUp, 1), mul(sideV, 0.5)), mul(hd, -0.1)));
          eL = hh * 0.26;
          eW = hw * 0.2;
          break;
        default:
          base = add(add(hAt(0.12), mul(sideV, hw * 0.28)), mul(hUp, hh * 0.4));
          dir = norm(add(add(mul(hUp, 1), mul(sideV, 0.4)), mul(hd, -0.2)));
          eL = hh * (predator ? 0.5 : 0.55);
          eW = hw * 0.18;
      }
      const flat = def.ears === 'big' ? 0.06 : 0.22;
      b.loft(
        [
          { c: base, rx: eW * 0.55, ryT: eW * 0.55 * flat },
          { c: add(base, mul(dir, eL * 0.3)), rx: eW * 0.95, ryT: eW * flat },
          { c: add(base, mul(dir, eL * 0.65)), rx: eW * 0.8, ryT: eW * flat * 0.8 },
          { c: add(base, mul(dir, eL)), rx: eW * (def.ears === 'big' || def.ears === 'round' || def.ears === 'floppy' ? 0.35 : 0.04), ryT: eW * flat * 0.5 },
        ],
        {
          seg: 10,
          sub: 3,
          part: PART_HEAD,
          pivot: neckRoot,
          ref: def.ears === 'big' ? [0, 0, 1] : hd,
          color: (p, u, up) => (up < -0.2 && def.ears !== 'big' && def.ears !== 'floppy' ? mix(col, 0xd8a7a0, 0.45) : u > 0.85 && def.ears === 'pointy' && predator ? mix(col, 0x111111, 0.5) : col),
          capEnd: 0.5,
        },
      );
    }
  }

  // horns and antlers
  const hornBase = (s: number, fwd: number, outK: number) => add(add(hAt(fwd), mul(lateral, s * hw * outK)), mul(hUp, hh * 0.42));
  if (def.horns === 'curved') {
    const hL = hh * 1.3;
    for (const s of [-1, 1]) {
      const p0 = hornBase(s, 0.18, 0.24);
      b.tube(
        [p0, add(p0, [s * hL * 0.08, hL * 0.45, -hL * 0.05]), add(p0, [s * hL * 0.16, hL * 0.8, -hL * 0.35]), add(p0, [s * hL * 0.22, hL * 0.8, -hL * 0.75]), add(p0, [s * hL * 0.26, hL * 0.55, -hL * 0.95])],
        [hw * 0.11, hw * 0.09, hw * 0.07, hw * 0.045, hw * 0.012],
        { color: (p, u) => (Math.sin(u * 60) > 0.6 ? 0x6e5f45 : mix(0x8b7b5e, 0x3a3328, u)), part: PART_HEAD, pivot: neckRoot },
      );
    }
  } else if (def.horns === 'short') {
    const hL = hw * 0.75;
    for (const s of [-1, 1]) {
      const p0 = hornBase(s, 0.08, 0.38);
      b.tube([p0, add(p0, [s * hL * 0.6, hL * 0.1, 0]), add(p0, [s * hL * 0.9, hL * 0.45, hL * 0.05]), add(p0, [s * hL, hL * 0.75, -hL * 0.05])], [hw * 0.09, hw * 0.075, hw * 0.05, hw * 0.012], {
        color: (p, u) => mix(0xe8dcc0, 0x2a2420, Math.max(0, u - 0.55) * 2),
        part: PART_HEAD,
        pivot: neckRoot,
      });
    }
  } else if (def.horns === 'antlers' || def.horns === 'palmate') {
    const big = def.horns === 'palmate';
    const aL = hh * (big ? 1.6 : 2.0);
    const antlerCol = (p: V3, u: number) => mix(0x6b4f35, 0xe8dcc8, Math.max(0, u - 0.75) * 4);
    for (const s of [-1, 1]) {
      const p0 = hornBase(s, 0.12, 0.22);
      if (big) {
        const beam = [p0, add(p0, [s * aL * 0.35, aL * 0.1, -aL * 0.05])];
        b.tube(beam, [hw * 0.07, hw * 0.06], { color: 0x6b4f35, part: PART_HEAD, pivot: neckRoot });
        const dirO = norm([s, 0.5, -0.05]);
        const palmC = add(p0, [s * aL * 0.62, aL * 0.26, -aL * 0.06]);
        b.ellipsoid(palmC, aL * 0.24, aL * 0.035, aL * 0.36, { color: 0x8a6b4a, part: PART_HEAD, pivot: neckRoot, axis: dirO, ref: [0, 0, 1] });
        for (let k = 0; k < 6; k++) {
          const along = -0.15 + k * 0.09;
          const tb = add(add(palmC, mul(dirO, aL * (0.18 + Math.abs(k - 2.5) * -0.03))), [0, aL * 0.06, (k - 2.5) * aL * 0.085]);
          b.tube([tb, add(tb, [s * aL * 0.06, aL * 0.17, (k - 2.5) * aL * 0.03 + along * 0])], [aL * 0.028, aL * 0.006], { color: 0xd8c8b0, part: PART_HEAD, pivot: neckRoot });
        }
      } else {
        const pts: V3[] = [p0, add(p0, [s * aL * 0.18, aL * 0.3, -aL * 0.12]), add(p0, [s * aL * 0.34, aL * 0.62, -aL * 0.12]), add(p0, [s * aL * 0.38, aL * 0.85, aL * 0.08]), add(p0, [s * aL * 0.32, aL, aL * 0.22])];
        b.tube(pts, [hw * 0.07, hw * 0.06, hw * 0.05, hw * 0.035, hw * 0.01], { color: antlerCol, part: PART_HEAD, pivot: neckRoot });
        for (const [k, l] of [
          [1, 0.32],
          [2, 0.36],
          [3, 0.26],
        ] as Array<[number, number]>) {
          const tb = lerp3(pts[k], pts[k + 1], 0.2);
          b.tube([tb, add(tb, [s * aL * 0.04, aL * l * 0.7, aL * l * 0.55])], [hw * 0.035, hw * 0.008], { color: antlerCol, part: PART_HEAD, pivot: neckRoot });
        }
      }
    }
  } else if (def.horns === 'ossicones') {
    for (const s of [-1, 1]) {
      const p0 = hornBase(s, 0.15, 0.18);
      b.tube([p0, add(p0, [s * hh * 0.05, hh * 0.45, -hh * 0.05])], [hw * 0.08, hw * 0.065], { color: def.colors.head, part: PART_HEAD, pivot: neckRoot });
      b.ellipsoid(add(p0, [s * hh * 0.05, hh * 0.48, -hh * 0.05]), hw * 0.09, hw * 0.08, hw * 0.09, { color: 0x2a1a10, part: PART_HEAD, pivot: neckRoot });
    }
  } else if (def.horns === 'tusks') {
    const tL = def.trunk ? hh * 1.2 : hh * 0.45;
    for (const s of [-1, 1]) {
      const p0 = add(add(hAt(def.trunk ? 0.75 : 0.85), mul(lateral, s * hw * (def.trunk ? 0.2 : 0.26))), mul(hUp, -hh * 0.3));
      const pts: V3[] = def.trunk
        ? [p0, add(p0, add(mul(hd, tL * 0.35), [s * tL * 0.05, -tL * 0.4, 0])), add(p0, add(mul(hd, tL * 0.85), [s * tL * 0.1, -tL * 0.5, 0])), add(p0, add(mul(hd, tL * 1.15), [s * tL * 0.06, -tL * 0.28, 0]))]
        : [p0, add(p0, [s * tL * 0.2, tL * 0.3, tL * 0.15]), add(p0, [s * tL * 0.25, tL * 0.7, -tL * 0.05])];
      b.tube(pts, def.trunk ? [hw * 0.07, hw * 0.065, hw * 0.05, hw * 0.015] : [hw * 0.05, hw * 0.035, hw * 0.008], { color: 0xf2ead8, part: PART_HEAD, pivot: neckRoot });
    }
  }

  // trunk
  if (def.trunk) {
    const tL = leg * 1.15;
    const t0 = add(hAt(0.85), mul(hUp, -hh * 0.08));
    const down: V3 = [0, -1, 0];
    b.tube(
      [t0, add(t0, add(mul(hd, tL * 0.18), mul(down, tL * 0.2))), add(t0, add(mul(hd, tL * 0.2), mul(down, tL * 0.55))), add(t0, add(mul(hd, tL * 0.16), mul(down, tL * 0.85))), add(t0, add(mul(hd, tL * 0.24), mul(down, tL)))],
      [hw * 0.26, hw * 0.21, hw * 0.16, hw * 0.12, hw * 0.1],
      { color: (p, u) => (Math.sin(u * 140) > 0.55 ? mix(def.colors.head, 0x000000, 0.18) : def.colors.head), part: PART_HEAD, pivot: neckRoot, ref: lateral },
    );
  }

  // mane: a crest along the top of the neck, or a lion's ruff
  if (def.mane !== undefined) {
    if (def.ruff) {
      const mC = add(neckRoot, mul(nd, neckLen * 0.6));
      b.loft(
        [
          { c: add(mC, mul(nd, -hh * 0.6)), rx: hw * 0.55, ryT: hh * 0.6 },
          { c: add(mC, mul(nd, -hh * 0.1)), rx: hw * 0.95, ryT: hh * 1.0, ryB: hh * 1.05 },
          { c: add(mC, mul(nd, hh * 0.45)), rx: hw * 0.85, ryT: hh * 0.9, ryB: hh * 0.95 },
          { c: add(mC, mul(nd, hh * 0.7)), rx: hw * 0.55, ryT: hh * 0.6 },
        ],
        {
          seg: 18,
          part: PART_HEAD,
          pivot: neckRoot,
          color: (p, u, up, side) => mix(def.mane!, 0x2a1608, (Math.sin(side * 9 + up * 7 + u * 13) + 1) * 0.25),
          bump: (u, a) => 1 + 0.13 * Math.sin(a * 11 + u * 7) * Math.sin(u * 17 + a * 2),
          capStart: 0.6,
          capEnd: 0.3,
        },
      );
    } else {
      const pts: V3[] = [];
      const rr: number[] = [];
      const wts: number[] = [];
      const neckUp = norm(cross(nd, [1, 0, 0]));
      for (let k = 0; k <= 4; k++) {
        const t = k / 4;
        const r = lerp(neckR0y, hh * 0.42, t);
        pts.push(add(add(neckRoot, mul(nd, neckLen * (0.05 + t * 0.95))), mul(neckUp, r * 0.92)));
        rr.push(lerp(W * 0.05, hw * 0.12, t));
        wts.push(Math.min(1, 0.4 + t));
      }
      b.tube(pts, rr, {
        color: (p, u) => (def.pattern === 'zebra' ? (Math.sin(u * 40) > 0 ? 0x111111 : 0xeeeeee) : def.mane!),
        part: PART_HEAD,
        pivot: neckRoot,
        flat: 2.4,
        weights: wts,
        ref: [1, 0, 0],
      });
    }
  }

  // ---------------------------------------------------------------- legs
  const feet = def.feet ?? 'hoof';
  const hoofCol = def.colors.hoof;
  const legCol = (isFront: boolean) => (p: V3, u: number) => {
    if (feet === 'hoof' && p[1] < legW * 1.6) return hoofCol;
    if (feet === 'pad' && p[1] < legW * 0.5) return mix(def.colors.leg, 0xe8e2d4, 0.55);
    if (p[1] > bellyLine - H * 0.05) return def.colors.body;
    if (u < 0.35) return mix(def.colors.body, def.colors.leg, u / 0.35);
    return def.colors.leg;
  };
  const legs: Array<{ x: number; z: number; front: boolean; part: number }> = def.biped
    ? [
        { x: -W * 0.22, z: -L * 0.06, front: false, part: PART_FL },
        { x: W * 0.22, z: -L * 0.06, front: false, part: PART_FR },
      ]
    : [
        { x: -W * 0.2, z: L * 0.3, front: true, part: PART_FL },
        { x: W * 0.2, z: L * 0.3, front: true, part: PART_FR },
        { x: -W * 0.22, z: -L * 0.3, front: false, part: PART_BL },
        { x: W * 0.22, z: -L * 0.3, front: false, part: PART_BR },
      ];
  const lw = legW;
  for (const lg of legs) {
    const x = lg.x;
    const z = lg.z;
    const topY = def.biped && tilt ? by - H * 0.1 : by + H * (lg.front ? 0.05 : 0.12);
    let secs: Sec[];
    let kneeP: V3;
    if (feet === 'claw') {
      // bird leg: feathered drumstick, then a bare scaly shank bending backwards at the ankle
      kneeP = [x, leg * 0.55, z - leg * 0.1];
      secs = [
        { c: [x, topY, z], rx: W * 0.16, ryT: W * 0.2, w: 0.1, kw: 0 },
        { c: [x, leg * 0.95, z + leg * 0.05], rx: W * 0.11, ryT: W * 0.14, w: 0.8, kw: 0 },
        { c: [x, leg * 0.72, z - leg * 0.02], rx: lw * 1.3, ryT: lw * 1.4, w: 1, kw: 0 },
        { c: kneeP, rx: lw * 0.9, ryT: lw * 1.0, w: 1, kw: 0.5 },
        { c: [x, leg * 0.3, z - leg * 0.04], rx: lw * 0.6, ryT: lw * 0.65, w: 1, kw: 1 },
        { c: [x, lw * 0.6, z], rx: lw * 0.6, ryT: lw * 0.6, w: 1, kw: 1 },
      ];
    } else if (feet === 'pad') {
      kneeP = [x, leg * 0.5, z];
      secs = [
        { c: [x, topY, z], rx: lw * 1.5, ryT: lw * 1.9, w: 0.1, kw: 0 },
        { c: [x, leg * 0.92, z], rx: lw * 1.35, ryT: lw * 1.5, w: 0.8, kw: 0 },
        { c: kneeP, rx: lw * 1.05, ryT: lw * 1.12, w: 1, kw: 0.5 },
        { c: [x, leg * 0.2, z], rx: lw * 1.02, ryT: lw * 1.05, w: 1, kw: 1 },
        { c: [x, lw * 0.15, z + lw * 0.06], rx: lw * 1.15, ryT: lw * 1.18, w: 1, kw: 1, sq: 2.4 },
      ];
    } else if (lg.front) {
      kneeP = [x, leg * 0.5, z + leg * 0.01];
      secs = [
        { c: [x, topY, z + lw * 0.2], rx: lw * 1.3, ryT: lw * 2.0, w: 0.0, kw: 0 },
        { c: [x, leg * 1.02, z - lw * 0.15], rx: lw * 1.3, ryT: lw * 1.75, w: 0.75, kw: 0 },
        { c: [x, leg * 0.76, z], rx: lw * 1.12, ryT: lw * 1.35, w: 1, kw: 0 },
        { c: kneeP, rx: lw * 0.98, ryT: lw * 1.08, w: 1, kw: 0.5 },
        { c: [x, leg * 0.3, z], rx: lw * 0.72, ryT: lw * 0.8, w: 1, kw: 1 },
        { c: [x, leg * 0.13, z - lw * 0.1], rx: lw * 0.92, ryT: lw * 1.0, w: 1, kw: 1 },
        ...(feet === 'paw'
          ? [{ c: [x, lw * 0.8, z + lw * 0.4] as V3, rx: lw * 1.0, ryT: lw * 0.78, w: 1, kw: 1 }, { c: [x, lw * 0.5, z + lw * 1.4] as V3, rx: lw * 1.08, ryT: lw * 0.55, w: 1, kw: 1 }]
          : [{ c: [x, leg * 0.06, z + lw * 0.25] as V3, rx: lw * 0.82, ryT: lw * 0.88, w: 1, kw: 1 }, { c: [x, lw * 0.12, z + lw * 0.45] as V3, rx: lw * 1.05, ryT: lw * 1.12, w: 1, kw: 1, sq: 2.6 }]),
      ];
    } else {
      // hind leg: big thigh, stifle, then the hock angling back
      const k = def.biped && !def.bird ? 1.25 : 1;
      kneeP = [x, leg * 0.42, z - leg * 0.16 * k];
      secs = [
        { c: [x, topY, z + lw * 0.3], rx: lw * 1.6 * k, ryT: lw * 2.6 * k, w: 0.0, kw: 0 },
        { c: [x, leg * 0.95, z + leg * 0.06], rx: lw * 1.5 * k, ryT: lw * 2.3 * k, w: 0.7, kw: 0 },
        { c: [x, leg * 0.66, z - leg * 0.05], rx: lw * 1.2 * k, ryT: lw * 1.6 * k, w: 1, kw: 0 },
        { c: kneeP, rx: lw * 0.95, ryT: lw * 1.25, w: 1, kw: 0.5 },
        { c: [x, leg * 0.26, z - leg * 0.12 * k], rx: lw * 0.74, ryT: lw * 0.84, w: 1, kw: 1 },
        { c: [x, leg * 0.11, z - leg * 0.1 * k], rx: lw * 0.92, ryT: lw * 1.0, w: 1, kw: 1 },
        ...(feet === 'paw'
          ? [{ c: [x, lw * 0.8, z - leg * 0.06 * k] as V3, rx: lw * 0.98, ryT: lw * 0.76, w: 1, kw: 1 }, { c: [x, lw * 0.5, z - leg * 0.06 * k + lw * (def.biped ? 4 : 1.4)] as V3, rx: lw * 1.04, ryT: lw * 0.5, w: 1, kw: 1 }]
          : [{ c: [x, leg * 0.05, z - leg * 0.07] as V3, rx: lw * 0.82, ryT: lw * 0.88, w: 1, kw: 1 }, { c: [x, lw * 0.12, z - leg * 0.05] as V3, rx: lw * 1.05, ryT: lw * 1.12, w: 1, kw: 1, sq: 2.6 }]),
      ];
    }
    const pivot: V3 = [x, topY, z];
    b.loft(secs, {
      seg: 10,
      sub: 3,
      part: lg.part,
      pivot,
      knee: kneeP,
      color: legCol(lg.front),
      pat: def.pattern === 'zebra' ? PAT_LEG : pat,
      capStart: 0.3,
      capEnd: feet === 'hoof' ? 0.12 : 0.45,
    });
    if (feet === 'claw') {
      // three forward toes and a hind toe
      for (const a of [-0.45, 0, 0.45, Math.PI]) {
        const tl = (def.len < 0.5 ? 0.09 : 0.18) * (a === Math.PI ? 0.5 : 1);
        b.tube([[x, lw * 0.4, z], [x + Math.sin(a) * tl, lw * 0.2, z + Math.cos(a) * tl]], [lw * 0.45, lw * 0.2], {
          color: def.colors.hoof,
          part: lg.part,
          pivot,
          knee: kneeP,
          weights: [1, 1],
        });
      }
    }
  }

  // kangaroo forearms, folded bird wings, penguin flippers
  if (def.biped && !def.bird && tilt) {
    for (const s of [-1, 1]) {
      const sh = rotTilt([s * W * 0.32, by + H * 0.05, L * 0.3]);
      b.tube([sh, add(sh, [s * 0.02, -H * 0.3, L * 0.12]), add(sh, [s * 0.02, -H * 0.45, L * 0.2])], [lw * 0.9, lw * 0.6, lw * 0.5], {
        color: def.colors.leg,
        part: PART_BODY,
        pivot: sh,
        weights: [0, 0, 0],
      });
    }
  }
  if (def.bird) {
    b.xform = tilt ? rotTilt : null;
    for (const s of [-1, 1]) {
      const penguin = tilt < -1;
      const c: V3 = [s * W * 0.46, by + H * (penguin ? 0.0 : 0.1), -L * 0.02];
      b.ellipsoid(c, W * 0.1, H * (penguin ? 0.45 : 0.34), L * (penguin ? 0.2 : 0.42), {
        color: (p, u) => (penguin ? def.colors.body : u < 0.3 ? mix(def.colors.body, 0x111111, 0.35) : mix(def.colors.body, 0x000000, 0.12)),
        axis: penguin ? [0, -0.3, -1] : [0, 0.1, -1],
        ref: [0, 1, 0],
      });
    }
    b.xform = null;
  }

  // ---------------------------------------------------------------- tail
  if (def.tail) {
    const tRoot = rotTilt([0, by + H * 0.16, -L * 0.48]);
    b.xform = null;
    const back: V3 = [0, 0, -1];
    const down: V3 = [0, -1, 0];
    let pts: V3[];
    let rr: number[];
    let col: number | ColorFn = def.colors.body;
    switch (def.tail) {
      case 'long': {
        if (def.hairTail) {
          const tl = leg * 0.95;
          pts = [tRoot, add(tRoot, add(mul(back, tl * 0.12), mul(down, tl * 0.08))), add(tRoot, add(mul(back, tl * 0.2), mul(down, tl * 0.4))), add(tRoot, add(mul(back, tl * 0.22), mul(down, tl * 0.75))), add(tRoot, add(mul(back, tl * 0.2), mul(down, tl)))];
          rr = [W * 0.08, W * 0.1, W * 0.13, W * 0.12, W * 0.05];
          col = (p, u) => mix(def.mane ?? def.colors.body, 0x000000, (Math.sin(u * 30) + 1) * 0.06);
        } else {
          const tl = L * 0.9;
          pts = [tRoot, add(tRoot, add(mul(back, tl * 0.3), mul(down, tl * 0.25))), add(tRoot, add(mul(back, tl * 0.55), mul(down, tl * 0.3))), add(tRoot, add(mul(back, tl * 0.85), mul(down, tl * 0.12))), add(tRoot, add(mul(back, tl), [0, tl * 0.12, 0]))];
          rr = [lw * 0.75, lw * 0.6, lw * 0.5, lw * 0.45, lw * 0.3];
          col = def.pattern === 'tabby' ? (p, u) => (Math.sin(u * 40) > 0.3 ? mix(def.colors.body, 0x2a1a0a, 0.5) : def.colors.body) : def.colors.body;
        }
        break;
      }
      case 'tuft': {
        const tl = Math.max(leg * 0.62, L * 0.28);
        pts = [tRoot, add(tRoot, add(mul(back, tl * 0.15), mul(down, tl * 0.25))), add(tRoot, add(mul(back, tl * 0.2), mul(down, tl * 0.65))), add(tRoot, add(mul(back, tl * 0.2), mul(down, tl * 0.9)))];
        rr = [lw * 0.6, lw * 0.4, lw * 0.32, lw * 0.28];
        b.ellipsoid(add(tRoot, add(mul(back, tl * 0.2), mul(down, tl * 1.0))), lw * 0.55, lw * 0.55, lw * 1.3, {
          color: def.mane ?? 0x2a1a10,
          part: PART_TAIL,
          pivot: tRoot,
          axis: [0, -1, 0],
        });
        break;
      }
      case 'bushy': {
        const tl = L * 0.55;
        pts = [tRoot, add(tRoot, add(mul(back, tl * 0.3), mul(down, tl * 0.2))), add(tRoot, add(mul(back, tl * 0.6), mul(down, tl * 0.45))), add(tRoot, add(mul(back, tl * 0.8), mul(down, tl * 0.62))), add(tRoot, add(mul(back, tl * 0.95), mul(down, tl * 0.72)))];
        rr = [W * 0.1, W * 0.17, W * 0.2, W * 0.15, W * 0.04];
        col = (p, u) => (u > 0.82 ? (def.colors.belly === 0xf0e6d8 || def.colors.head === 0xc4581f ? 0xf5f0e6 : mix(def.colors.body, 0x111111, 0.3)) : def.colors.body);
        break;
      }
      case 'thick': {
        const tl = L * 1.0;
        pts = [tRoot, add(tRoot, add(mul(back, tl * 0.25), mul(down, tl * 0.25))), add(tRoot, add(mul(back, tl * 0.6), mul(down, Math.max(0.1, tRoot[1] - 0.12)))), add([0, 0.1, tRoot[2]], mul(back, tl))];
        rr = [W * 0.3, W * 0.22, W * 0.13, W * 0.05];
        break;
      }
      case 'curly': {
        const r = 0.035;
        pts = [tRoot];
        rr = [lw * 0.5];
        for (let k = 1; k <= 6; k++) {
          const a = k * 1.1;
          pts.push(add(tRoot, [Math.sin(a) * r, Math.cos(a) * r - r + k * 0.005, -0.02 - k * 0.012]));
          rr.push(lw * (0.45 - k * 0.05));
        }
        col = def.colors.body;
        break;
      }
      default: {
        const tl = def.bird ? L * 0.35 : L * 0.12;
        if (def.bird && def.tail === 'short') {
          pts = [tRoot, add(tRoot, add(mul(back, tl * 0.6), [0, tl * 0.2, 0])), add(tRoot, add(mul(back, tl), [0, tl * 0.25, 0]))];
          rr = [W * 0.12, W * 0.16, W * 0.18];
        } else {
          pts = [tRoot, add(tRoot, add(mul(back, tl * 0.5), mul(down, tl * 0.4))), add(tRoot, add(mul(back, tl * 0.7), mul(down, tl)))];
          rr = [lw * 0.8, lw * 0.6, lw * 0.3];
        }
      }
    }
    if (def.bird && def.tail === 'bushy') {
      // tail plumes fanned up
      const tl = L * 0.5;
      pts = [tRoot, add(tRoot, [0, tl * 0.3, -tl * 0.35]), add(tRoot, [0, tl * 0.75, -tl * 0.5]), add(tRoot, [0, tl * 0.95, -tl * 0.35])];
      rr = [W * 0.14, W * 0.26, W * 0.3, W * 0.05];
      col = (p, u) => (u > 0.5 ? mix(def.colors.body, 0x0a2a10, 0.4) : def.colors.body);
    }
    const wts = pts.map((_, i) => 0.25 + (0.75 * i) / Math.max(1, pts.length - 1));
    b.tube(pts, rr, {
      color: col,
      part: PART_TAIL,
      pivot: tRoot,
      weights: wts,
      flat: def.bird && def.tail === 'bushy' ? 0.3 : 1,
      ref: [1, 0, 0],
      pat: def.pattern === 'zebra' || def.pattern === 'giraffe' ? PAT_NONE : pat,
    });
  }

  // tortoise head pokes out of the shell; chicken comb and wattle
  if (def.bird && def.colors.head !== def.colors.body && def.len < 0.5) {
    b.ellipsoid(add(hAt(0.35), mul(hUp, hh * 0.55)), hw * 0.12, hh * 0.32, hl * 0.32, { color: 0xc81e1e, part: PART_HEAD, pivot: neckRoot, axis: hd });
    b.ellipsoid(add(hAt(0.75), mul(hUp, -hh * 0.55)), hw * 0.1, hh * 0.25, hl * 0.12, { color: 0xc81e1e, part: PART_HEAD, pivot: neckRoot, axis: [0, -1, 0] });
  }
  return b.build();
}

// ------------------------------------------------------------------------------ flying birds

export function buildFlyingBird(colors: { body: number; wing: number; beak: number; head?: number }, span: number): THREE.BufferGeometry {
  const b = new SkinBuilder();
  const L = span * 0.42;
  const R = L * 0.2;
  b.loft(
    [
      { c: [0, 0, -L * 0.5], rx: R * 0.3, ryT: R * 0.2 },
      { c: [0, 0, -L * 0.2], rx: R * 0.85, ryT: R * 0.8, ryB: R * 0.9 },
      { c: [0, 0.02 * L, L * 0.08], rx: R, ryT: R * 0.95, ryB: R * 1.05 },
      { c: [0, 0.06 * L, L * 0.32], rx: R * 0.7, ryT: R * 0.7 },
      { c: [0, 0.1 * L, L * 0.42], rx: R * 0.55, ryT: R * 0.55 },
    ],
    { seg: 12, color: (p, u, up) => (up < -0.3 ? mix(colors.body, 0xffffff, 0.25) : colors.body), capStart: 0.6, capEnd: 0.3 },
  );
  b.ellipsoid([0, 0.13 * L, L * 0.5], R * 0.6, R * 0.6, R * 0.75, { color: colors.head ?? colors.body });
  b.tube(
    [
      [0, 0.12 * L, L * 0.6],
      [0, 0.1 * L, L * 0.68],
      [0, 0.07 * L, L * 0.76],
    ],
    [R * 0.25, R * 0.14, R * 0.02],
    { color: colors.beak, ref: [1, 0, 0], flat: 0.8 },
  );
  for (const s of [-1, 1]) b.ellipsoid([s * R * 0.42, 0.18 * L, L * 0.56], R * 0.09, R * 0.09, R * 0.08, { color: 0x0a0a0a });
  // tail fan
  b.loft(
    [
      { c: [0, 0, -L * 0.42], rx: R * 0.4, ryT: R * 0.05 },
      { c: [0, 0, -L * 0.62], rx: R * 0.9, ryT: R * 0.04 },
      { c: [0, 0, -L * 0.75], rx: R * 1.2, ryT: R * 0.03 },
    ],
    { seg: 8, sub: 2, color: colors.wing, part: PART_TAIL, pivot: [0, 0, -L * 0.42], capStart: 0.1, capEnd: 0.1 },
  );
  // wings: tapered, swept, with dark primary feathers at the tips
  for (const s of [-1, 1]) {
    const part = s < 0 ? PART_WING_L : PART_WING_R;
    const root: V3 = [s * R * 0.7, 0.04 * L, L * 0.08];
    const half = span * 0.5;
    const secs: Sec[] = [
      { c: root, rx: L * 0.24, ryT: R * 0.14, w: 0.15 },
      { c: [s * half * 0.35, 0.05 * L, L * 0.06], rx: L * 0.22, ryT: R * 0.12, w: 0.55 },
      { c: [s * half * 0.68, 0.04 * L, L * 0.0], rx: L * 0.17, ryT: R * 0.08, w: 0.9 },
      { c: [s * half * 0.92, 0.02 * L, -L * 0.08], rx: L * 0.1, ryT: R * 0.05, w: 1 },
      { c: [s * half, 0.0, -L * 0.12], rx: L * 0.03, ryT: R * 0.03, w: 1 },
    ];
    b.loft(secs, {
      seg: 8,
      sub: 3,
      ref: [0, 0, 1],
      part,
      pivot: root,
      color: (p, u) => (u > 0.7 ? mix(colors.wing, 0x111111, 0.55) : colors.wing),
      capStart: 0.2,
      capEnd: 0.3,
    });
  }
  return b.build();
}

// ------------------------------------------------------------------------------ sea life

export function buildSeaCreature(kind: 'dolphin' | 'whale' | 'shark' | 'turtle'): { body: THREE.BufferGeometry; fluke?: THREE.BufferGeometry } {
  const b = new SkinBuilder();
  const fin = (base: V3, tipP: V3, back: V3, thick: number, col: number) => {
    // a swept fin: thick at the root, thin and pointed at the tip
    b.loft(
      [
        { c: base, rx: len(sub(back, base)) * 0.5, ryT: thick },
        { c: lerp3(base, tipP, 0.5), rx: len(sub(back, base)) * 0.32, ryT: thick * 0.6 },
        { c: tipP, rx: len(sub(back, base)) * 0.05, ryT: thick * 0.2 },
      ],
      { seg: 8, sub: 3, ref: norm(sub(back, base)), color: col, capStart: 0.1, capEnd: 0.3 },
    );
  };
  if (kind === 'dolphin' || kind === 'shark') {
    const dolphin = kind === 'dolphin';
    const L = dolphin ? 2.5 : 3.2;
    const R = dolphin ? 0.3 : 0.36;
    const top = dolphin ? 0x5d6b78 : 0x56616c;
    const belly = dolphin ? 0xdfe5ea : 0xe8ecef;
    const col: ColorFn = (p, u, up) => (up < -0.15 + Math.sin(u * 9) * 0.08 ? belly : up < 0.1 ? mix(top, belly, 0.4) : top);
    b.loft(
      [
        { c: [0, 0, -L * 0.5], rx: R * 0.12, ryT: R * 0.18 },
        { c: [0, 0, -L * 0.3], rx: R * 0.4, ryT: R * 0.55 },
        { c: [0, 0, 0], rx: R * 0.92, ryT: R, ryB: R * 0.95 },
        { c: [0, 0.02, L * 0.25], rx: R * 0.85, ryT: R * 0.9 },
        { c: [0, dolphin ? 0.04 : 0, L * 0.4], rx: R * 0.55, ryT: R * (dolphin ? 0.65 : 0.5) },
        { c: [0, dolphin ? -0.06 : -0.03, L * 0.5], rx: R * (dolphin ? 0.16 : 0.28), ryT: R * (dolphin ? 0.12 : 0.22) },
      ],
      { seg: 14, color: col, capStart: 0.4, capEnd: 0.6 },
    );
    if (!dolphin) {
      for (const s of [-1, 1]) for (let k = 0; k < 5; k++) b.ellipsoid([s * R * 0.62, -0.02, L * 0.3 - k * 0.07], 0.01, R * 0.28, 0.008, { color: 0x2c333a });
    }
    for (const s of [-1, 1]) b.ellipsoid([s * R * 0.45, 0.05, L * 0.4], 0.035, 0.035, 0.03, { color: 0x0a0a0a });
    fin([0, R * 0.9, -L * 0.02], [0, R * (dolphin ? 1.9 : 2.4), -L * 0.18], [0, R * 0.9, -L * 0.2], 0.05, top);
    for (const s of [-1, 1]) fin([s * R * 0.7, -R * 0.4, L * 0.22], [s * R * 2.2, -R * 0.9, L * 0.05], [s * R * 0.7, -R * 0.4, L * 0.1], 0.035, top);
    // tail: horizontal flukes on a dolphin, a tall vertical fin on a shark
    if (dolphin) {
      for (const s of [-1, 1]) fin([0, 0, -L * 0.48], [s * R * 1.7, 0, -L * 0.6], [0, 0, -L * 0.58], 0.03, top);
    } else {
      fin([0, 0, -L * 0.48], [0, R * 2.1, -L * 0.66], [0, 0, -L * 0.56], 0.04, top);
      fin([0, 0, -L * 0.48], [0, -R * 1.2, -L * 0.6], [0, 0, -L * 0.54], 0.035, top);
    }
    return { body: b.build() };
  }
  if (kind === 'whale') {
    const L = 15;
    const R = 1.9;
    const col: ColorFn = (p, u, up, side) => (up < -0.45 ? (Math.sin(side * 60) > 0.4 ? 0x9aa4ad : 0xc8ced3) : 0x2e3a44);
    b.loft(
      [
        { c: [0, 0, -L * 0.5], rx: R * 0.12, ryT: R * 0.15 },
        { c: [0, 0, -L * 0.3], rx: R * 0.55, ryT: R * 0.55 },
        { c: [0, 0, 0], rx: R, ryT: R * 0.9, ryB: R },
        { c: [0, 0, L * 0.25], rx: R * 0.95, ryT: R * 0.85, ryB: R * 1.05 },
        { c: [0, -0.1, L * 0.42], rx: R * 0.75, ryT: R * 0.55, ryB: R * 0.8 },
        { c: [0, -0.2, L * 0.5], rx: R * 0.35, ryT: R * 0.25, ryB: R * 0.35 },
      ],
      { seg: 16, color: col, capStart: 0.4, capEnd: 0.5 },
    );
    for (const s of [-1, 1]) b.ellipsoid([s * R * 0.75, -0.4, L * 0.36], 0.08, 0.08, 0.07, { color: 0x0a0a0a });
    fin([0, R * 0.8, -L * 0.15], [0, R * 1.15, -L * 0.22], [0, R * 0.75, -L * 0.22], 0.12, 0x2e3a44);
    for (const s of [-1, 1]) fin([s * R * 0.85, -R * 0.6, L * 0.25], [s * R * 3.2, -R * 1.4, L * 0.02], [s * R * 0.85, -R * 0.6, L * 0.12], 0.12, 0x2e3a44);
    const f = new SkinBuilder();
    for (const s of [-1, 1]) {
      f.loft(
        [
          { c: [0, 0, 0], rx: 0.9, ryT: 0.15 },
          { c: [s * 1.4, 0, -0.5], rx: 0.6, ryT: 0.1 },
          { c: [s * 2.4, 0, -0.9], rx: 0.15, ryT: 0.05 },
        ],
        { seg: 8, sub: 3, ref: [0, 0, 1], color: 0x2e3a44, capStart: 0.1, capEnd: 0.3 },
      );
    }
    return { body: b.build(), fluke: f.build() };
  }
  // sea turtle: domed shell with scutes, leathery head and long front flippers
  const shellCol: ColorFn = (p, u, up) => {
    if (up < -0.2) return 0xd8cfa0;
    const a = Math.sin(p[2] * 9) * Math.sin(p[0] * 9);
    return Math.abs(a) < 0.1 ? 0x2f3320 : mix(0x5b6b2f, 0x7a6a35, (Math.sin(p[0] * 5 + p[2] * 3) + 1) * 0.5);
  };
  b.loft(
    [
      { c: [0, 0, -0.62], rx: 0.12, ryT: 0.04 },
      { c: [0, 0, -0.4], rx: 0.4, ryT: 0.14, ryB: 0.06 },
      { c: [0, 0, 0], rx: 0.5, ryT: 0.2, ryB: 0.07 },
      { c: [0, 0, 0.4], rx: 0.4, ryT: 0.15, ryB: 0.06 },
      { c: [0, 0, 0.58], rx: 0.18, ryT: 0.05 },
    ],
    { seg: 16, color: shellCol, capStart: 0.3, capEnd: 0.3 },
  );
  const skin = 0x8a8f5a;
  b.tube(
    [
      [0, 0, 0.5],
      [0, 0.02, 0.68],
      [0, 0.03, 0.8],
    ],
    [0.09, 0.1, 0.07],
    { color: skin, ref: [1, 0, 0] },
  );
  for (const s of [-1, 1]) {
    b.ellipsoid([s * 0.06, 0.06, 0.78], 0.015, 0.015, 0.015, { color: 0x0a0a0a });
    fin([s * 0.35, -0.02, 0.3], [s * 0.95, -0.05, 0.05], [s * 0.35, -0.02, 0.12], 0.025, skin);
    fin([s * 0.25, -0.02, -0.4], [s * 0.5, -0.04, -0.6], [s * 0.25, -0.02, -0.5], 0.02, skin);
  }
  return { body: b.build() };
}
