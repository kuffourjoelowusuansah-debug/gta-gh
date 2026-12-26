import * as THREE from 'three';

const MARKS = 110;
/** Seconds a mark stays before it starts to fade, and how long the fading takes. */
const STAY = 50;
const FADE = 12;

/** Four shapes in one picture: three splashes and a pool. Red amount is how thick the blood is. */
function markTexture(): THREE.CanvasTexture {
  const n = 256;
  const c = document.createElement('canvas');
  c.width = c.height = n * 2;
  const g = c.getContext('2d')!;
  let seed = 7;
  const r = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const blob = (x: number, y: number, rad: number, rough: number) => {
    const k = 22;
    const pts = Array.from({ length: k }, (_, i) => {
      const q = rad * (1 - rough / 2 + r() * rough);
      return [x + Math.cos((i / k) * 6.283) * q, y + Math.sin((i / k) * 6.283) * q];
    });
    g.beginPath();
    pts.forEach((p, i) => {
      const m = pts[(i + 1) % k];
      if (!i) g.moveTo((pts[k - 1][0] + p[0]) / 2, (pts[k - 1][1] + p[1]) / 2);
      g.quadraticCurveTo(p[0], p[1], (p[0] + m[0]) / 2, (p[1] + m[1]) / 2);
    });
    g.fill();
  };
  for (let t = 0; t < 4; t++) {
    const cx = (t % 2) * n + n / 2;
    const cy = Math.floor(t / 2) * n + n / 2;
    g.save();
    g.beginPath();
    g.rect(cx - n / 2 + 3, cy - n / 2 + 3, n - 6, n - 6);
    g.clip();
    g.fillStyle = '#fff';
    if (t === 3) {
      blob(cx, cy, n * 0.4, 0.2);
      for (let i = 0; i < 5; i++) blob(cx + (r() - 0.5) * n * 0.5, cy + (r() - 0.5) * n * 0.5, n * 0.14, 0.3);
    } else {
      blob(cx, cy, n * 0.15, 0.55);
      for (let i = 0; i < 34; i++) {
        const a = r() * 6.283;
        const d = n * (0.1 + r() * 0.34);
        const s = n * (0.008 + (1 - d / (n * 0.46)) * 0.035 * (0.4 + r()));
        blob(cx + Math.cos(a) * d, cy + Math.sin(a) * d, s, 0.3);
        if (r() < 0.4) {
          // a tail pointing back to where it came from
          g.lineWidth = s * 0.9;
          g.strokeStyle = '#fff';
          g.beginPath();
          g.moveTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d);
          g.lineTo(cx + Math.cos(a) * d * 0.72, cy + Math.sin(a) * d * 0.72);
          g.stroke();
        }
      }
    }
    g.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  return tex;
}

interface Mark {
  born: number;
  from: number;
  to: number;
  grow: number;
  x: number;
  y: number;
  z: number;
  q: THREE.Quaternion;
}

/** Blood on the ground. Every mark is drawn in one go, and the oldest is reused when they run out. */
export class BloodMarks {
  readonly mesh: THREE.InstancedMesh;
  private marks: Array<Mark | null> = new Array(MARKS).fill(null);
  private look: THREE.InstancedBufferAttribute; // which shape, how visible, how dry
  private next = 0;
  private t = 0;
  private checkAt = 0;

  constructor() {
    const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.look = new THREE.InstancedBufferAttribute(new Float32Array(MARKS * 3), 3);
    geo.setAttribute('aLook', this.look);
    const mat = new THREE.MeshStandardMaterial({ map: markTexture(), color: 0xffffff, transparent: true, depthWrite: false, roughness: 0.3, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 aLook; varying vec3 vLook; varying vec2 vMark;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nvLook = aLook; vMark = uv * 0.5 + vec2(mod(aLook.x, 2.0), 1.0 - floor(aLook.x / 2.0)) * 0.5;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vLook; varying vec2 vMark;')
        .replace('#include <map_fragment>', `
          float mk = texture2D(map, vMark).a;
          if (mk < 0.02) discard;
          // thin at the rim, thick and dark inside; it browns as it dries
          diffuseColor.rgb = mix(mix(vec3(0.1, 0.002, 0.002), vec3(0.045, 0.0008, 0.001), smoothstep(0.35, 0.8, mk)), vec3(0.035, 0.007, 0.004), vLook.z);
          diffuseColor.a = smoothstep(0.1, 0.6, mk) * vLook.y * 0.94;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.38, 0.85, vLook.z);');
    };
    this.mesh = new THREE.InstancedMesh(geo, mat, MARKS);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    this.mesh.renderOrder = 2;
    this.mesh.count = 0;
  }

  /** `size` is how wide it ends up, in metres; a pool takes `grow` seconds to get there. */
  add(x: number, z: number, size: number, shape: 'splash' | 'pool', height: (x: number, z: number) => number, grow = 0) {
    const i = this.next;
    this.next = (this.next + 1) % MARKS;
    const y = height(x, z);
    // lie along the slope
    const s = 0.4;
    const n = new THREE.Vector3(height(x - s, z) - height(x + s, z), 2 * s, height(x, z - s) - height(x, z + s));
    if (Math.abs(n.x) > 0.8 || Math.abs(n.z) > 0.8) n.set(0, 1, 0); // the edge of a kerb or a wall, not a slope
    n.normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
    q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * 6.283));
    this.marks[i] = { born: this.t, from: grow ? size * 0.12 : size, to: size, grow, x, y: y + 0.012, z, q };
    this.look.setXYZ(i, shape === 'pool' ? 3 : Math.floor(Math.random() * 3), 1, 0);
    this.checkAt = 0;
  }

  update(dt: number) {
    this.t += dt;
    if (this.t < this.checkAt) return;
    let top = 0;
    let growing = false;
    const m = new THREE.Matrix4();
    const p = new THREE.Vector3();
    const sc = new THREE.Vector3();
    this.marks.forEach((k, i) => {
      if (k) {
        const age = this.t - k.born;
        const gone = (age - STAY) / FADE;
        if (gone >= 1) this.marks[i] = k = null;
        else {
          const f = k.grow ? 1 - Math.exp((-3 * age) / k.grow) : 1;
          growing ||= age < k.grow * 1.5;
          const w = k.from + (k.to - k.from) * f;
          this.mesh.setMatrixAt(i, m.compose(p.set(k.x, k.y, k.z), k.q, sc.set(w, 1, w)));
          this.look.setY(i, 1 - Math.max(0, gone));
          this.look.setZ(i, Math.min(1, age / STAY));
          top = i + 1;
        }
      }
      if (!k) this.mesh.setMatrixAt(i, m.makeScale(0, 0, 0));
    });
    this.mesh.count = top;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.look.needsUpdate = true;
    // nothing moving: look again in a moment
    this.checkAt = growing ? 0 : this.t + 0.4;
  }

  clear() {
    this.marks.fill(null);
    this.checkAt = 0;
  }
}
