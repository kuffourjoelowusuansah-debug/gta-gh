// The controls under your left thumb on phones, drawn in 3D over the finished picture by the game's own
// renderer: a leather steering wheel for cars and boats, handlebars for bikes, a yoke for aircraft.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const RIM = 0.104;
export type SteerKind = 'wheel' | 'bars' | 'yoke';
/** How far each one turns at full lock, and how far it leans away from you. */
const LOCK: Record<SteerKind, number> = { wheel: 1.9, bars: 0.6, yoke: 1.15 };
const LEAN: Record<SteerKind, number> = { wheel: -0.36, bars: -0.5, yoke: -0.2 };
/** The bike's speedometer: 0 to 180 km/h over this much of the dial. */
const DIAL_FROM = 2.35;
const DIAL_SWEEP = 4.7;

/** The rim's line: round, with a flattened bottom. */
function rimPoint(a: number, out = new THREE.Vector3()): THREE.Vector3 {
  const s = Math.sin(a);
  let r = 1;
  if (s < 0) {
    const flat = 0.87 / Math.max(0.01, -s);
    r = -Math.log(Math.exp(-18) + Math.exp(-18 * flat)) / 18; // soft minimum of the two
  }
  return out.set(Math.cos(a) * r, s * r, 0);
}

function rimTube(from: number, to: number, radius: number, along: number, around: number): THREE.TubeGeometry {
  const closed = to - from > 6.28;
  const n = closed ? 120 : Math.max(6, Math.round((to - from) * 24));
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < (closed ? n : n + 1); i++) pts.push(rimPoint(from + ((to - from) * i) / n));
  const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed), along, radius, around, closed);
  const p = geo.attributes.position;
  const nor = geo.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    // thumb rests at ten and two
    const a = Math.atan2(p.getY(i), Math.abs(p.getX(i)));
    const b = Math.exp(-(((a - 0.5) / 0.17) ** 2)) * 0.021;
    p.setXYZ(i, p.getX(i) + nor.getX(i) * b, p.getY(i) + nor.getY(i) * b, p.getZ(i) + nor.getZ(i) * b);
  }
  return geo;
}

function canvasTexture(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void, colour = false): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d')!, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  if (colour) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Leather grain: small rounded cells with creases between them. */
function grain(): THREE.CanvasTexture {
  return canvasTexture(128, (g, s) => {
    g.fillStyle = '#444';
    g.fillRect(0, 0, s, s);
    const cells = 15;
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let y = 0; y < cells; y++) {
      for (let x = 0; x < cells; x++) {
        const cx = ((x + 0.5 + (y % 2) * 0.5 + (rnd() - 0.5) * 0.5) / cells) * s;
        const cy = ((y + 0.5 + (rnd() - 0.5) * 0.5) / cells) * s;
        const r = (s / cells) * (0.46 + rnd() * 0.16);
        for (const ox of [-s, 0, s]) {
          for (const oy of [-s, 0, s]) {
            const f = g.createRadialGradient(cx + ox, cy + oy, 0, cx + ox, cy + oy, r);
            f.addColorStop(0, 'rgba(235,235,235,1)');
            f.addColorStop(0.7, 'rgba(190,190,190,0.9)');
            f.addColorStop(1, 'rgba(120,120,120,0)');
            g.fillStyle = f;
            g.fillRect(cx + ox - r, cy + oy - r, r * 2, r * 2);
          }
        }
      }
    }
  });
}

function holes(): THREE.CanvasTexture {
  return canvasTexture(
    64,
    (g, s) => {
      g.fillStyle = '#fff';
      g.fillRect(0, 0, s, s);
      g.fillStyle = '#1c1c1c';
      for (const [x, y] of [[0.25, 0.25], [0.75, 0.75]]) {
        g.beginPath();
        g.arc(x * s, y * s, s * 0.13, 0, 7);
        g.fill();
      }
    },
    true,
  );
}

/** The game's badge for the middle of the hub. */
function badge(): THREE.CanvasTexture {
  return canvasTexture(
    128,
    (g, s) => {
      g.fillStyle = '#00694a';
      g.fillRect(0, 0, s, s);
      const at = (x: number, y: number): [number, number] => [x * s, y * s];
      g.fillStyle = '#fff';
      g.beginPath();
      g.moveTo(...at(0.43, 0.47));
      g.lineTo(...at(0.57, 0.47));
      g.lineTo(...at(0.84, 1));
      g.lineTo(...at(0.16, 1));
      g.fill();
      g.fillStyle = '#ffc928';
      for (const [y, w, h] of [[0.52, 0.03, 0.08], [0.66, 0.045, 0.1], [0.82, 0.06, 0.14]]) g.fillRect(s * (0.5 - w / 2), s * y, s * w, s * h);
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const r = i % 2 ? 0.065 : 0.15;
        g.lineTo(...at(0.5 + Math.cos(a) * r, 0.26 + Math.sin(a) * r));
      }
      g.fill();
    },
    true,
  );
}

/** The bike's speedometer face, 0 to 180. */
let dialFace: THREE.CanvasTexture | null = null;
function dial(): THREE.CanvasTexture {
  return (dialFace ??= canvasTexture(
    256,
    (g, s) => {
      g.fillStyle = '#0f2029';
      g.fillRect(0, 0, s, s);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = '800 27px "Sofia Sans Extra Condensed", sans-serif';
      for (let v = 0; v <= 180; v += 10) {
        const a = DIAL_FROM - (v / 180) * DIAL_SWEEP + Math.PI / 2;
        const big = v % 30 === 0;
        const [c, d] = [Math.cos(a), -Math.sin(a)];
        g.strokeStyle = v >= 150 ? '#ff5f42' : '#fff';
        g.lineWidth = big ? 7 : 3;
        g.beginPath();
        g.moveTo(s / 2 + c * s * (big ? 0.37 : 0.41), s / 2 + d * s * (big ? 0.37 : 0.41));
        g.lineTo(s / 2 + c * s * 0.46, s / 2 + d * s * 0.46);
        g.stroke();
        g.fillStyle = '#fff';
        if (v % 60 === 0) g.fillText(String(v), s / 2 + c * s * 0.27, s / 2 + d * s * 0.27);
      }
    },
    true,
  ));
}

function slab(points: Array<[number, number]>, depth: number, bevel: number, z: number, round = 0.04): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const n = points.length;
  points.forEach((p, i) => {
    const a = points[(i + n - 1) % n];
    const b = points[(i + 1) % n];
    const cut = (q: [number, number]): [number, number] => {
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const k = Math.min(round, l * 0.45) / l;
      return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
    };
    if (i === 0) s.moveTo(...cut(a));
    else s.lineTo(...cut(a));
    s.quadraticCurveTo(p[0], p[1], ...cut(b));
  });
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: 6 });
  g.translate(0, 0, z);
  return g;
}

const mirror = (pts: Array<[number, number]>): Array<[number, number]> => pts.map(([x, y]) => [-x, y] as [number, number]).reverse();

function tube(pts: Array<[number, number, number]>, radius: number, along = 40, around = 14): THREE.TubeGeometry {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), along, radius, around);
}

/** A part and its twin on the other side. */
function pair(g: THREE.BufferGeometry): THREE.BufferGeometry[] {
  const m = (g.index ? g.toNonIndexed() : g.clone()) as THREE.BufferGeometry;
  m.scale(-1, 1, 1);
  // a mirrored shape is inside out: swap two corners of every triangle
  for (const name of Object.keys(m.attributes)) {
    const a = m.attributes[name] as THREE.BufferAttribute;
    const n = a.itemSize;
    const v = a.array as Float32Array;
    for (let i = 0; i < a.count; i += 3) {
      for (let k = 0; k < n; k++) {
        const t = v[(i + 1) * n + k];
        v[(i + 1) * n + k] = v[(i + 2) * n + k];
        v[(i + 2) * n + k] = t;
      }
    }
  }
  return [g, m];
}

function rod(r0: number, r1: number, len: number, at: [number, number, number], turn: [number, number, number] = [0, 0, 0], sides = 20): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r0, r1, len, sides);
  g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)).setPosition(...at));
  return g;
}

type Add = (m: THREE.Material, ...geos: THREE.BufferGeometry[]) => THREE.Mesh;

export class TouchWheel {
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(24, 1, 0.1, 20);
  private lean = new THREE.Group();
  private spins: Partial<Record<SteerKind, THREE.Group>> = {};
  private kind: SteerKind = 'wheel';
  private needle: THREE.Mesh | null = null;
  private push = 0;
  private shade: THREE.Mesh;
  private mats: ReturnType<TouchWheel['materials']>;
  private key = new THREE.DirectionalLight(0xffffff, 2.4);
  private fill = new THREE.HemisphereLight(0xdfeaf2, 0x4a4640, 0.9);
  private el: HTMLElement | null = null;
  private rect = { x: 0, y: 0, w: 0, h: 0 };
  private look = 0;
  private angle = 0;

  private materials() {
    const leatherBump = grain();
    leatherBump.repeat.set(34, 4);
    const padBump = leatherBump.clone();
    padBump.repeat.set(5, 5);
    const perforated = holes();
    perforated.repeat.set(11, 9);
    const leather = new THREE.MeshStandardMaterial({ color: 0x101113, roughness: 0.5, bumpMap: leatherBump, bumpScale: 1.1 });
    const pierced = new THREE.MeshStandardMaterial({ color: 0x1b1c1f, roughness: 0.66, map: perforated });
    const pad = new THREE.MeshStandardMaterial({ color: 0x131417, roughness: 0.58, bumpMap: padBump, bumpScale: 0.9 });
    const metal = new THREE.MeshStandardMaterial({ color: 0x9aa1a7, metalness: 1, roughness: 0.34 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x4b5157, metalness: 1, roughness: 0.4 });
    const gloss = new THREE.MeshPhysicalMaterial({ color: 0x0b0c0d, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08 });
    const thread = new THREE.MeshStandardMaterial({ color: 0xa89f90, roughness: 0.85 });
    const yellow = new THREE.MeshStandardMaterial({ color: 0xf0a800, roughness: 0.55 });
    const rubber = new THREE.MeshStandardMaterial({ color: 0x0d0e0f, roughness: 0.86, bumpMap: padBump, bumpScale: 0.6 });
    const shell = new THREE.MeshStandardMaterial({ color: 0x1a1c1f, roughness: 0.5 });
    const chrome = new THREE.MeshStandardMaterial({ color: 0xd7dce0, metalness: 1, roughness: 0.08 });
    const red = new THREE.MeshStandardMaterial({ color: 0xc8261a, roughness: 0.4 });
    const key = new THREE.MeshStandardMaterial({ color: 0x8d959b, roughness: 0.42, metalness: 0.5 });
    const emblem = new THREE.MeshStandardMaterial({ map: badge(), roughness: 0.45 });
    return { leather, pierced, pad, metal, dark, gloss, thread, yellow, rubber, shell, chrome, red, key, emblem };
  }

  private build(kind: SteerKind): THREE.Group {
    const group = new THREE.Group();
    const add: Add = (m, ...geos) => {
      const flat = geos.map((g) => (g.index ? g.toNonIndexed() : g));
      const mesh = new THREE.Mesh(flat.length > 1 ? mergeGeometries(flat)! : flat[0], m);
      group.add(mesh);
      return mesh;
    };
    if (kind === 'bars') this.buildBars(add);
    else if (kind === 'yoke') this.buildYoke(add);
    else this.buildWheel(add, group);
    return group;
  }

  private buildWheel(add: Add, group: THREE.Group) {
    const { leather, pierced, pad, metal, dark, gloss, thread, yellow, key, emblem, shell } = this.mats;
    // rim, with pierced leather where your palms go and the straight-ahead mark on top
    add(leather, rimTube(0, Math.PI * 2, RIM, 150, 18));
    add(pierced, rimTube(-0.42, 0.26, RIM + 0.003, 22, 18), rimTube(Math.PI - 0.26, Math.PI + 0.42, RIM + 0.003, 22, 18));
    add(yellow, rimTube(Math.PI / 2 - 0.055, Math.PI / 2 + 0.055, RIM + 0.004, 4, 18));
    const edges = [-0.42, 0.26, Math.PI - 0.26, Math.PI + 0.42].map((a) => rimTube(a - 0.009, a + 0.009, RIM + 0.006, 2, 18));
    add(gloss, ...edges);

    // the seam sewn along the inside of the rim
    const stitches = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.0085, 0.038, 2, 5), thread, 100);
    const o = new THREE.Object3D();
    const p = new THREE.Vector3();
    const q = new THREE.Vector3();
    for (let i = 0; i < 100; i++) {
      const a = (i / 100) * Math.PI * 2;
      rimPoint(a, p);
      rimPoint(a + 0.01, q).sub(p).normalize();
      const inX = -q.y;
      const inY = q.x;
      o.position.set(p.x + inX * RIM * 0.74, p.y + inY * RIM * 0.74, RIM * 0.7);
      o.rotation.set(0, 0, Math.atan2(inY, inX) - Math.PI / 2 + 0.62);
      o.updateMatrix();
      stitches.setMatrixAt(i, o.matrix);
    }
    group.add(stitches);

    // spokes sit back from the rim
    const side: Array<[number, number]> = [[0.2, 0.17], [0.55, 0.115], [0.95, 0.1], [0.95, -0.1], [0.55, -0.135], [0.2, -0.2]];
    const legL: Array<[number, number]> = [[-0.2, -0.2], [-0.08, -0.2], [-0.12, -0.84], [-0.21, -0.84]];
    add(metal, slab(side, 0.03, 0.02, -0.09), slab(mirror(side), 0.03, 0.02, -0.09), slab(legL, 0.03, 0.018, -0.09), slab(mirror(legL), 0.03, 0.018, -0.09));
    const panel: Array<[number, number]> = [[0.44, 0.085], [0.8, 0.066], [0.8, -0.066], [0.44, -0.1]];
    add(gloss, slab(panel, 0.012, 0.01, -0.035, 0.05), slab(mirror(panel), 0.012, 0.01, -0.035, 0.05));
    const keys: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1]) {
      for (const x of [0.52, 0.62, 0.72]) {
        const k = new THREE.CylinderGeometry(0.03, 0.034, 0.03, 18);
        k.rotateX(Math.PI / 2);
        k.translate(s * x, -0.004, 0);
        keys.push(k);
      }
    }
    add(key, ...keys);

    // padded hub with its badge
    const hub: Array<[number, number]> = [[-0.3, 0.2], [0.3, 0.2], [0.27, -0.16], [0.13, -0.29], [-0.13, -0.29], [-0.27, -0.16]];
    add(pad, slab(hub, 0.03, 0.075, -0.06, 0.13));
    const ring = new THREE.TorusGeometry(0.125, 0.014, 10, 40);
    ring.translate(0, -0.01, 0.052);
    add(metal, ring);
    const disc = new THREE.CircleGeometry(0.12, 40);
    disc.translate(0, -0.01, 0.054);
    add(emblem, disc);

    // gear paddles and the column behind
    const paddle: Array<[number, number]> = [[0.42, 0.3], [0.74, 0.42], [0.8, 0.2], [0.74, 0.06], [0.42, 0.06]];
    add(dark, slab(paddle, 0.012, 0.01, -0.24, 0.06), slab(mirror(paddle), 0.012, 0.01, -0.24, 0.06));
    const column = new THREE.CylinderGeometry(0.2, 0.27, 0.5, 28);
    column.rotateX(Math.PI / 2);
    column.translate(0, 0, -0.36);
    add(shell, column);
  }

  /** Handlebars seen from the saddle: rubber grips, levers, mirrors, top clamp and a speedometer. */
  private buildBars(add: Add) {
    const { rubber, shell, chrome, metal, dark, gloss, red, key, yellow, emblem } = this.mats;
    add(dark, tube([[-0.68, 0.06, 0.1], [-0.46, 0.13, 0.05], [-0.24, 0.05, 0], [0, 0.03, 0], [0.24, 0.05, 0], [0.46, 0.13, 0.05], [0.68, 0.06, 0.1]], 0.042, 60));

    // grips sweep back towards you, ribbed where the fingers close
    const grip = tube([[0.62, 0.085, 0.085], [0.82, 0.0, 0.14], [1.03, -0.12, 0.2]], 0.078, 46, 16);
    const gp = grip.attributes.position;
    const gn = grip.attributes.normal;
    for (let k = 0; k < gp.count; k++) {
      const ring = Math.floor(k / 17);
      const out = ring < 3 || ring > 43 ? 0.022 : ring % 4 < 2 ? 0.006 : -0.004;
      gp.setXYZ(k, gp.getX(k) + gn.getX(k) * out, gp.getY(k) + gn.getY(k) * out, gp.getZ(k) + gn.getZ(k) * out);
    }
    grip.computeVertexNormals();
    add(rubber, ...pair(grip));
    add(metal, ...pair(rod(0.066, 0.06, 0.08, [1.06, -0.138, 0.208], [0.25, 0, -1.05 - 0.06])));

    // brake and clutch: housings, levers with a ball end, reservoir
    const housing = new THREE.BoxGeometry(0.13, 0.15, 0.13, 1, 1, 1);
    housing.rotateZ(-0.4);
    housing.translate(0.56, 0.12, 0.08);
    add(shell, ...pair(housing), ...pair(rod(0.055, 0.055, 0.1, [0.5, 0.2, 0.12], [0.5, 0, 0])));
    const ball = new THREE.SphereGeometry(0.03, 14, 10);
    ball.translate(1.04, 0.055, 0.1);
    add(metal, ...pair(tube([[0.56, 0.2, 0.05], [0.7, 0.2, 0.06], [0.86, 0.13, 0.08], [1.04, 0.055, 0.1]], 0.02, 24, 10)), ...pair(ball));
    add(red, rod(0.026, 0.026, 0.03, [0.55, 0.12, 0.155], [Math.PI / 2, 0, 0]));
    add(yellow, rod(0.026, 0.026, 0.03, [-0.55, 0.12, 0.155], [Math.PI / 2, 0, 0]));

    // mirrors
    add(dark, ...pair(tube([[0.47, 0.17, 0.08], [0.52, 0.42, 0.06], [0.66, 0.6, 0.04]], 0.017, 20, 8)));
    const back = new THREE.SphereGeometry(0.19, 28, 16);
    back.scale(1.18, 0.72, 0.3);
    back.rotateZ(0.12);
    back.translate(0.74, 0.69, 0.03);
    add(shell, ...pair(back));
    const glass = new THREE.CircleGeometry(0.172, 36);
    glass.scale(1.16, 0.7, 1);
    glass.rotateX(0.12);
    glass.rotateZ(0.12);
    glass.translate(0.74, 0.69, 0.092);
    add(chrome, ...pair(glass));

    // top clamp with the fork caps, the stem nut and the bar risers
    const plate: Array<[number, number]> = [[-0.34, 0.05], [0.34, 0.05], [0.34, -0.16], [0.13, -0.26], [-0.13, -0.26], [-0.34, -0.16]];
    add(metal, slab(plate, 0.03, 0.02, -0.14, 0.09));
    add(dark, ...pair(rod(0.075, 0.075, 0.09, [0.26, -0.06, -0.07], [Math.PI / 2, 0, 0], 24)), rod(0.06, 0.06, 0.07, [0, -0.09, -0.07], [Math.PI / 2, 0, 0], 6));
    add(shell, ...pair(rod(0.06, 0.06, 0.1, [0.12, 0.045, 0.0], [0, 0, Math.PI / 2])));
    add(key, rod(0.036, 0.036, 0.05, [0, -0.2, -0.07], [Math.PI / 2, 0, 0]));

    // the clock
    add(gloss, rod(0.245, 0.215, 0.14, [0, 0.37, -0.04], [Math.PI / 2, 0, 0], 44));
    const bezel = new THREE.TorusGeometry(0.236, 0.02, 12, 48);
    bezel.translate(0, 0.37, 0.034);
    add(chrome, bezel);
    const face = new THREE.CircleGeometry(0.225, 44);
    face.translate(0, 0.37, 0.034);
    add(new THREE.MeshStandardMaterial({ map: dial(), roughness: 0.5, emissive: 0xffffff, emissiveMap: dial(), emissiveIntensity: 0.35 }), face);
    const hand = new THREE.BoxGeometry(0.014, 0.18, 0.01);
    hand.translate(0, 0.07, 0);
    this.needle = add(new THREE.MeshStandardMaterial({ color: 0xff5f42, emissive: 0xff3a1c, emissiveIntensity: 0.6, roughness: 0.5 }), hand);
    this.needle.position.set(0, 0.37, 0.046);
    add(gloss, rod(0.03, 0.03, 0.03, [0, 0.37, 0.05], [Math.PI / 2, 0, 0]));

    // cables loop from the levers down behind the clamp, and the headlamp shell sits in front
    add(rubber, ...pair(tube([[0.5, 0.17, 0.02], [0.34, 0.27, -0.1], [0.2, 0.12, -0.22], [0.1, -0.12, -0.26]], 0.014, 26, 7)));
    const lamp = new THREE.SphereGeometry(0.27, 28, 18);
    lamp.scale(1.1, 0.8, 0.6);
    lamp.translate(0, 0.33, -0.27);
    add(shell, lamp);
    const mark = new THREE.CircleGeometry(0.045, 24);
    mark.translate(0, -0.09, -0.033);
    add(emblem, mark);
  }

  /** An aircraft yoke: two leather horns on a padded hub, with the usual switches, on a chromed shaft. */
  private buildYoke(add: Add) {
    const { leather, pierced, pad, metal, dark, gloss, red, key, shell, thread, emblem, chrome } = this.mats;
    // arm from the hub out to the horn
    add(shell, ...pair(tube([[0.16, -0.08, -0.02], [0.4, -0.17, 0], [0.63, -0.19, 0.01], [0.79, -0.08, 0.02]], 0.085, 34, 16)));
    // horn: leather, waisted where the hand closes, with finger swells on the far side
    const horn = tube([[0.7, -0.17, 0.015], [0.83, -0.02, 0.02], [0.87, 0.2, 0.03], [0.83, 0.42, 0.05], [0.72, 0.62, 0.08]], 0.105, 54, 20);
    const p = horn.attributes.position;
    const n = horn.attributes.normal;
    for (let k = 0; k < p.count; k++) {
      const u = Math.floor(k / 21) / 54;
      const inner = Math.max(0, -n.getX(k)) * Math.max(0, 1 - n.getZ(k));
      const out = Math.sin(u * Math.PI) * -0.012 + (u > 0.24 && u < 0.86 ? Math.cos((u - 0.24) * 40.5) * 0.011 * inner : 0);
      p.setXYZ(k, p.getX(k) + n.getX(k) * out, p.getY(k) + n.getY(k) * out, p.getZ(k) + n.getZ(k) * out);
    }
    add(leather, ...pair(horn));
    add(pierced, ...pair(tube([[0.862, 0.09, 0.024], [0.872, 0.2, 0.03], [0.858, 0.32, 0.04]], 0.1, 16, 20)));
    const cuff = (y: number, x: number, z: number, tilt: number) => {
      const c = new THREE.TorusGeometry(0.103, 0.013, 8, 26);
      c.rotateX(Math.PI / 2);
      c.rotateZ(tilt);
      c.translate(x, y, z);
      return c;
    };
    add(metal, ...pair(cuff(-0.06, 0.806, 0.018, -0.62)), ...pair(cuff(0.6, 0.735, 0.077, 0.5)));
    // seam up the front of each horn
    const sew: THREE.BufferGeometry[] = [];
    const line = new THREE.CatmullRomCurve3([[0.8, -0.05, 0.02], [0.87, 0.2, 0.03], [0.83, 0.42, 0.05], [0.745, 0.58, 0.075]].map((q) => new THREE.Vector3(q[0], q[1], q[2])));
    for (let k = 0; k < 20; k++) {
      const q = line.getPoint((k + 0.5) / 20);
      const t = line.getTangent((k + 0.5) / 20);
      const c = new THREE.CapsuleGeometry(0.008, 0.026, 2, 5);
      c.rotateZ(Math.atan2(t.y, t.x) - Math.PI / 2 + 0.55);
      c.translate(q.x - 0.045, q.y - 0.01, q.z + 0.084);
      sew.push(...pair(c));
    }
    add(thread, ...sew);
    // caps on top of the horns: red disconnect on the left, trim rocker on the right
    const cap = new THREE.SphereGeometry(0.108, 24, 14);
    cap.scale(1, 0.72, 1);
    cap.rotateZ(0.5);
    cap.translate(0.7, 0.645, 0.085);
    add(gloss, ...pair(cap));
    add(red, rod(0.04, 0.043, 0.05, [-0.7, 0.655, 0.185], [Math.PI / 2, 0, 0]), rod(0.024, 0.024, 0.04, [0.3, -0.13, 0.085], [Math.PI / 2, 0, 0]));
    const rocker = new THREE.BoxGeometry(0.045, 0.1, 0.05);
    rocker.rotateZ(0.4);
    rocker.translate(0.7, 0.655, 0.185);
    add(key, rocker, rod(0.024, 0.024, 0.04, [-0.3, -0.13, 0.085], [Math.PI / 2, 0, 0]), rod(0.024, 0.024, 0.04, [-0.4, -0.165, 0.088], [Math.PI / 2, 0, 0]), rod(0.024, 0.024, 0.04, [0.4, -0.165, 0.088], [Math.PI / 2, 0, 0]));

    // hub with the badge, and a clip with the route card above it
    const hub: Array<[number, number]> = [[-0.25, 0.14], [0.25, 0.14], [0.29, -0.1], [0.15, -0.25], [-0.15, -0.25], [-0.29, -0.1]];
    add(pad, slab(hub, 0.05, 0.06, -0.06, 0.1));
    const ring = new THREE.TorusGeometry(0.115, 0.013, 10, 40);
    ring.translate(0, -0.05, 0.056);
    add(metal, ring);
    const disc = new THREE.CircleGeometry(0.11, 40);
    disc.translate(0, -0.05, 0.057);
    add(emblem, disc);

    // shaft and its collar in the panel
    add(chrome, rod(0.085, 0.085, 0.9, [0, -0.02, -0.5], [Math.PI / 2, 0, 0], 28));
    add(dark, rod(0.16, 0.19, 0.12, [0, -0.02, -0.2], [Math.PI / 2, 0, 0], 32));
  }

  constructor() {
    this.mats = this.materials();

    // a soft shadow so the wheel stands out from a bright road
    const shade = (this.shade = new THREE.Mesh(
      new THREE.PlaneGeometry(3.1, 3.1),
      new THREE.MeshBasicMaterial({
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        map: canvasTexture(
          128,
          (g, s) => {
            const f = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
            f.addColorStop(0, 'rgba(6,14,19,0.42)');
            f.addColorStop(0.66, 'rgba(6,14,19,0.42)');
            f.addColorStop(1, 'rgba(6,14,19,0)');
            g.fillStyle = f;
            g.fillRect(0, 0, s, s);
          },
          true,
        ),
      }),
    ));
    shade.position.set(0, -0.06, -0.6);
    shade.renderOrder = -1;

    this.key.position.set(-1.6, 3, 3.2);
    this.scene.add(shade, this.lean, this.key, this.fill);
    this.camera.position.set(0, 0, 6.35);
  }

  /** The invisible touch area the wheel is drawn over, or null when there is none. */
  attach(el: HTMLElement | null) {
    this.el = el;
    this.look = 0;
  }

  /** Draw the control over the finished picture. */
  draw(
    renderer: THREE.WebGLRenderer,
    kind: SteerKind,
    /** -1 (left) to 1 (right), nose up (1) or down (-1), and the speed in km/h. */
    at: { turn: number; pitch: number; kmh: number },
    dt: number,
    env: THREE.Texture | null,
    daylight: number,
  ) {
    if (!this.el) return;
    if (this.look-- <= 0) {
      this.look = 12;
      const r = this.el.getBoundingClientRect();
      const c = renderer.domElement.getBoundingClientRect();
      this.rect = { x: r.left - c.left, y: r.top - c.top, w: r.width, h: r.height };
    }
    const { x, y, w, h } = this.rect;
    if (w < 8) return;
    let spin = this.spins[kind];
    if (!spin) {
      spin = this.spins[kind] = this.build(kind);
      this.lean.add(spin);
    }
    if (kind !== this.kind) {
      this.kind = kind;
      this.angle = this.push = 0;
    }
    for (const k of Object.keys(this.spins) as SteerKind[]) this.spins[k]!.visible = k === kind;
    this.lean.rotation.x = LEAN[kind];
    this.angle = THREE.MathUtils.damp(this.angle, at.turn * LOCK[kind], 18, dt);
    this.push = THREE.MathUtils.damp(this.push, kind === 'yoke' ? at.pitch : 0, 9, dt);
    spin.rotation.z = -this.angle;
    spin.scale.setScalar(kind === 'bars' ? 1.16 : kind === 'yoke' ? 1.06 : 1);
    this.shade.scale.set(1, kind === 'bars' ? 0.72 : kind === 'yoke' ? 0.86 : 1, 1);
    // pull the yoke towards you to climb
    spin.position.set(0, kind === 'bars' ? -0.2 : kind === 'yoke' ? -0.12 - this.push * 0.05 : 0, this.push * 0.42);
    if (this.needle && kind === 'bars') this.needle.rotation.z = DIAL_FROM - Math.min(1, Math.abs(at.kmh) / 180) * DIAL_SWEEP;
    this.scene.environment = env;
    this.scene.environmentIntensity = 0.3 + daylight * 0.16;
    this.key.intensity = 0.8 + daylight * 1.1;
    this.fill.intensity = 0.16 + daylight * 0.16;

    const size = renderer.getSize(_size);
    const grow = 1.17;
    const side = w * grow;
    const vx = x + w / 2 - side / 2;
    const vy = size.y - (y + h / 2 + side / 2);
    renderer.setViewport(vx, vy, side, side);
    renderer.setScissor(vx, vy, side, side);
    renderer.setScissorTest(true);
    const auto = renderer.autoClear;
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(this.scene, this.camera);
    renderer.autoClear = auto;
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, size.x, size.y);
  }

  dispose() {
    this.el = null;
    dialFace = null;
    this.scene.traverse((q) => {
      const m = q as THREE.Mesh;
      if (!m.isMesh) return;
      m.geometry.dispose();
      const mat = m.material as THREE.MeshStandardMaterial;
      mat.map?.dispose();
      mat.bumpMap?.dispose();
      mat.dispose();
    });
  }
}
const _size = new THREE.Vector2();
