// The steering wheel under your left thumb on phones: a real 3D wheel (leather rim with stitching,
// metal spokes, padded hub, gear paddles) drawn over the finished picture by the game's own renderer.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const RIM = 0.104;
/** How far the wheel turns at full lock. */
const LOCK = 1.9;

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

export class TouchWheel {
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(24, 1, 0.1, 20);
  private spin = new THREE.Group();
  private key = new THREE.DirectionalLight(0xffffff, 2.4);
  private fill = new THREE.HemisphereLight(0xdfeaf2, 0x4a4640, 0.9);
  private el: HTMLElement | null = null;
  private rect = { x: 0, y: 0, w: 0, h: 0 };
  private look = 0;
  private angle = 0;

  constructor() {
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
    const add = (m: THREE.Material, ...geos: THREE.BufferGeometry[]) => {
      const flat = geos.map((g) => (g.index ? g.toNonIndexed() : g));
      this.spin.add(new THREE.Mesh(flat.length > 1 ? mergeGeometries(flat)! : flat[0], m));
    };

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
    this.spin.add(stitches);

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
    add(new THREE.MeshStandardMaterial({ color: 0x8d959b, roughness: 0.42, metalness: 0.5 }), ...keys);

    // padded hub with its badge
    const hub: Array<[number, number]> = [[-0.3, 0.2], [0.3, 0.2], [0.27, -0.16], [0.13, -0.29], [-0.13, -0.29], [-0.27, -0.16]];
    add(pad, slab(hub, 0.03, 0.075, -0.06, 0.13));
    const ring = new THREE.TorusGeometry(0.125, 0.014, 10, 40);
    ring.translate(0, -0.01, 0.052);
    add(metal, ring);
    const disc = new THREE.CircleGeometry(0.12, 40);
    disc.translate(0, -0.01, 0.054);
    add(new THREE.MeshStandardMaterial({ map: badge(), roughness: 0.45 }), disc);

    // gear paddles and the column behind
    const paddle: Array<[number, number]> = [[0.42, 0.3], [0.74, 0.42], [0.8, 0.2], [0.74, 0.06], [0.42, 0.06]];
    add(dark, slab(paddle, 0.012, 0.01, -0.24, 0.06), slab(mirror(paddle), 0.012, 0.01, -0.24, 0.06));
    const column = new THREE.CylinderGeometry(0.2, 0.27, 0.5, 28);
    column.rotateX(Math.PI / 2);
    column.translate(0, 0, -0.36);
    add(new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.75 }), column);

    // a soft shadow so the wheel stands out from a bright road
    const shade = new THREE.Mesh(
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
    );
    shade.position.set(0, -0.06, -0.6);
    shade.renderOrder = -1;

    // leaned back like the wheel in front of a driver
    const lean = new THREE.Group();
    lean.rotation.x = -0.36;
    lean.add(this.spin);
    this.key.position.set(-1.6, 3, 3.2);
    this.scene.add(shade, lean, this.key, this.fill);
    this.camera.position.set(0, 0, 6.35);
  }

  /** The invisible touch area the wheel is drawn over, or null when there is none. */
  attach(el: HTMLElement | null) {
    this.el = el;
    this.look = 0;
  }

  /** Draw the wheel over the finished picture. `turn` is -1 (left) to 1 (right). */
  draw(renderer: THREE.WebGLRenderer, turn: number, dt: number, env: THREE.Texture | null, daylight: number) {
    if (!this.el) return;
    if (this.look-- <= 0) {
      this.look = 12;
      const r = this.el.getBoundingClientRect();
      const c = renderer.domElement.getBoundingClientRect();
      this.rect = { x: r.left - c.left, y: r.top - c.top, w: r.width, h: r.height };
    }
    const { x, y, w, h } = this.rect;
    if (w < 8) return;
    this.angle = THREE.MathUtils.damp(this.angle, turn * LOCK, 18, dt);
    this.spin.rotation.z = -this.angle;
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
