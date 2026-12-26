// Smoke, steam, dust, fire, sparks and spray. Every particle is simulated: hot gas rises and cools, spreads and
// thins, is slowed by the air and carried by the wind, curls in eddies and rolls out along the ground.
import * as THREE from 'three';

export type FxKind = 'smoke' | 'steam' | 'dust' | 'fire' | 'spark' | 'spray' | 'blood';
const SMOKE = 0;
const DUST = 2;
const FIRE = 3;
const SPARK = 4;
const SPRAY = 5;
const BLOOD = 6;
const CODE: Record<FxKind, number> = { smoke: SMOKE, steam: 1, dust: DUST, fire: FIRE, spark: SPARK, spray: SPRAY, blood: BLOOD };
const F = 16; // floats per particle: x y z vx vy vz life max size grow heat r g b alpha seed

export class Fx {
  readonly mesh: THREE.Mesh;
  private n: number;
  private p: Float32Array;
  private kind: Uint8Array;
  private cursor = 0;
  private live: Array<{ i: number; d: number }> = [];
  private aPos: THREE.InstancedBufferAttribute;
  private aCol: THREE.InstancedBufferAttribute;
  private aMisc: THREE.InstancedBufferAttribute;
  private geo: THREE.InstancedBufferGeometry;
  private mat: THREE.ShaderMaterial;
  private t = 0;
  readonly wind = new THREE.Vector3(1.6, 0, 0.6);
  /** 1 on Earth; no air on the Moon, so nothing billows there: dust flies in arcs. */
  air = 1;
  gravity = 9.81;
  /** The player's choice in Settings. */
  bloodOn = true;
  /** A drop of blood has reached the ground. */
  onBlood: ((x: number, z: number, size: number) => void) | null = null;

  constructor(puffs: THREE.Texture, lowEnd: boolean) {
    this.n = lowEnd ? 320 : 720;
    this.p = new Float32Array(this.n * F);
    this.kind = new Uint8Array(this.n);
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const mk = () => new THREE.InstancedBufferAttribute(new Float32Array(this.n * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    this.aPos = mk();
    this.aCol = mk();
    this.aMisc = mk();
    g.setAttribute('aPos', this.aPos);
    g.setAttribute('aCol', this.aCol);
    g.setAttribute('aMisc', this.aMisc);
    g.instanceCount = 0;
    this.geo = g;
    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      // premultiplied: the same draw call holds smoke that covers and fire that glows
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: {
        uMap: { value: puffs },
        uSunDir: { value: new THREE.Vector3(0, 1, 0) },
        uAmbient: { value: new THREE.Color(0.6, 0.65, 0.7) },
        uSun: { value: new THREE.Color(1, 1, 1) },
        uFog: { value: new THREE.Color(0.8, 0.9, 1) },
        uFogD: { value: 0.0009 },
      },
      vertexShader: `
        attribute vec4 aPos; attribute vec4 aCol; attribute vec4 aMisc; // misc: rotation, tile, glow, stretch
        varying vec4 vC; varying vec2 vUv; varying vec2 vQ; varying float vGlow; varying vec3 vN1; varying vec3 vN2; varying vec3 vN3; varying float vD;
        void main() {
          vec3 f = cameraPosition - aPos.xyz; float d = length(f); f /= max(d, 1e-3);
          vec3 r = normalize(cross(vec3(0.0, 1.0, 0.0), f) + vec3(1e-4, 0.0, 0.0)); vec3 u = cross(f, r);
          float c = cos(aMisc.x), s = sin(aMisc.x);
          vec2 q = vec2(c * position.x - s * position.y, s * position.x + c * position.y);
          vQ = position.xy;
          vUv = (q * 0.5 + 0.5) * 0.5 + vec2(mod(aMisc.y, 2.0), floor(aMisc.y / 2.0)) * 0.5;
          vec3 p = aPos.xyz + (r * position.x + u * position.y * aMisc.w) * aPos.w;
          vC = aCol; vC.a *= smoothstep(aPos.w * 0.15, aPos.w * 0.9 + 0.3, d);
          vGlow = aMisc.z; vN1 = r; vN2 = u; vN3 = f; vD = d;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `
        uniform sampler2D uMap; uniform vec3 uSunDir; uniform vec3 uAmbient; uniform vec3 uSun; uniform vec3 uFog; uniform float uFogD;
        varying vec4 vC; varying vec2 vUv; varying vec2 vQ; varying float vGlow; varying vec3 vN1; varying vec3 vN2; varying vec3 vN3; varying float vD;
        void main() {
          if (dot(vQ, vQ) > 0.98) discard;
          vec4 t = texture2D(uMap, vUv);
          float a = t.a * vC.a;
          if (a < 0.006) discard;
          vec3 n = normalize(vN1 * vQ.x + vN2 * vQ.y + vN3 * 0.7);
          float sun = clamp(dot(n, uSunDir) * 0.5 + 0.5, 0.0, 1.0);
          vec3 lit = vC.rgb * (uAmbient + uSun * sun) * (0.7 + 0.42 * t.r);
          vec3 hot = vC.rgb * (1.1 + 1.6 * t.r * t.a);
          vec3 col = mix(lit, hot, vGlow);
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor.rgb = mix(gl_FragColor.rgb, uFog, (1.0 - exp(-uFogD * uFogD * vD * vD)) * (1.0 - vGlow));
          gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - vGlow * 0.85));
        }`,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
  }

  /** size: starting radius (m); grow: radius gained per second at first; heat: 0 cold .. 1 burning. */
  emit(kind: FxKind, x: number, y: number, z: number, vx: number, vy: number, vz: number, o: { size: number; grow?: number; life: number; color?: number; alpha?: number; heat?: number }) {
    if (kind === 'blood' && !this.bloodOn) return;
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.n;
    const k = i * F;
    const p = this.p;
    p[k] = x;
    p[k + 1] = y;
    p[k + 2] = z;
    p[k + 3] = vx;
    p[k + 4] = vy;
    p[k + 5] = vz;
    p[k + 6] = p[k + 7] = o.life;
    p[k + 8] = o.size;
    p[k + 9] = o.grow ?? o.size * 0.9;
    p[k + 10] = o.heat ?? (kind === 'fire' ? 1 : kind === 'smoke' || kind === 'steam' ? 0.5 : 0);
    const c = o.color ?? 0xffffff;
    // sRGB to linear, roughly
    p[k + 11] = Math.pow(((c >> 16) & 255) / 255, 2.2);
    p[k + 12] = Math.pow(((c >> 8) & 255) / 255, 2.2);
    p[k + 13] = Math.pow((c & 255) / 255, 2.2);
    p[k + 14] = o.alpha ?? 0.6;
    p[k + 15] = Math.random() * 6.283;
    this.kind[i] = CODE[kind];
  }

  /** A bullet going through someone: a quick haze, and drops thrown on the way the bullet was going. */
  wound(x: number, y: number, z: number, dx: number, dz: number, strength = 1) {
    if (!this.bloodOn) {
      // a puff of dust off the clothes, so you can still see that you hit
      for (let i = 0; i < 2; i++) this.emit('dust', x, y, z, dx * (1 + i), 0.3, dz * (1 + i), { size: 0.06, grow: 0.8, life: 0.3, color: 0xb8afa2, alpha: 0.4 });
      return;
    }
    for (let i = 0; i < 3; i++) this.emit('steam', x + dx * 0.1, y, z + dz * 0.1, dx * (1 + i * 1.4), 0.2, dz * (1 + i * 1.4), { size: 0.06, grow: 0.9, life: 0.16 + i * 0.05, color: 0x7a0c0c, alpha: 0.5, heat: 0 });
    const drops = Math.round(13 * strength);
    for (let i = 0; i < drops; i++) {
      // most go out of the back, a few come out of the front
      const way = i % 4 === 3 ? -0.45 : 1;
      const v = (0.8 + Math.random() * 3.4) * way;
      const side = (Math.random() - 0.5) * 1.7;
      this.emit('blood', x + dx * 0.16 * way, y + (Math.random() - 0.5) * 0.1, z + dz * 0.16 * way, dx * v - dz * side, Math.random() * 1.9 - 0.2, dz * v + dx * side, { size: 0.013 + Math.random() ** 2 * 0.026, grow: 0, life: 1.6, color: 0x7c0808, alpha: 1 });
    }
  }

  /** Fireball, rolling black smoke, sparks and a skirt of dust. */
  explosion(x: number, y: number, z: number, power = 1) {
    const s = Math.cbrt(power);
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * 6.283;
      const e = Math.random();
      const v = (3 + Math.random() * 8) * s;
      this.emit('fire', x + Math.cos(a) * e * s, y + 0.5 + Math.random() * s, z + Math.sin(a) * e * s, Math.cos(a) * v, 2 + Math.random() * 9 * s, Math.sin(a) * v, { size: (0.9 + Math.random() * 1.1) * s, grow: 4.5 * s, life: 0.7 + Math.random() * 0.9, alpha: 0.95 });
    }
    for (let i = 0; i < 30; i++) {
      const a = Math.random() * 6.283;
      const v = (1 + Math.random() * 5) * s;
      this.emit('smoke', x, y + 1 + Math.random() * 2, z, Math.cos(a) * v, 4 + Math.random() * 7 * s, Math.sin(a) * v, { size: (1.2 + Math.random()) * s, grow: 2.6 * s, life: 4 + Math.random() * 5, color: Math.random() < 0.6 ? 0x2e2a27 : 0x5a544f, alpha: 0.8, heat: 0.3 + Math.random() * 1.3 });
    }
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * 6.283;
      this.emit('dust', x + Math.cos(a) * s, y + 0.4, z + Math.sin(a) * s, Math.cos(a) * 15 * s, 0.6, Math.sin(a) * 15 * s, { size: 0.9 * s, grow: 2.2 * s, life: 1.8 + Math.random() * 1.4, color: 0xa39782, alpha: 0.5 });
    }
    for (let i = 0; i < 34; i++) {
      const a = Math.random() * 6.283;
      const v = 6 + Math.random() * 20 * s;
      this.emit('spark', x, y + 0.8, z, Math.cos(a) * v, 5 + Math.random() * 16, Math.sin(a) * v, { size: 0.07 + Math.random() * 0.08, grow: 0, life: 0.8 + Math.random() * 1.2, color: 0xffb040, alpha: 1 });
    }
  }

  update(dt: number, ground: (x: number, z: number) => number) {
    if (dt <= 0) return;
    this.t += dt;
    const { p, t, wind, air } = this;
    for (let i = 0; i < this.n; i++) {
      const k = i * F;
      if (p[k + 6] <= 0) continue;
      p[k + 6] -= dt;
      const kind = this.kind[i];
      const ballistic = kind === SPARK || kind === SPRAY || kind === BLOOD || air === 0;
      if (ballistic) {
        const drag = kind === SPARK ? 0.6 : kind === SPRAY ? 0.9 : 0.3;
        const f = Math.max(0, 1 - drag * dt * air);
        p[k + 3] *= f;
        p[k + 5] *= f;
        p[k + 4] = p[k + 4] * f - this.gravity * dt;
        p[k + 8] += p[k + 9] * dt * 0.5;
      } else {
        const heat = p[k + 10];
        p[k + 10] = heat * Math.max(0, 1 - (kind === FIRE ? 1.3 : 0.42) * dt);
        const drag = kind === DUST ? 2.1 : 1.15;
        const f = Math.min(1, drag * dt);
        const lift = kind === DUST ? -0.35 : heat * (4.5 + p[k + 15] * 1.1);
        // eddies: a curl field that carries neighbours together
        const s = 0.32 / (0.6 + p[k + 8] * 0.25);
        const a = p[k + 15] * 0.35;
        const ex = Math.sin(p[k + 1] * s + t * 0.9 + a) + Math.cos(p[k + 2] * s * 1.3 - t * 0.6);
        const ez = Math.cos(p[k + 1] * s * 1.1 - t * 0.8 + a) + Math.sin(p[k] * s * 1.2 + t * 0.7);
        const ey = Math.sin(p[k] * s + p[k + 2] * s + t) * 0.6;
        const turb = 2.6;
        p[k + 3] += (wind.x - p[k + 3]) * f + ex * turb * dt;
        p[k + 5] += (wind.z - p[k + 5]) * f + ez * turb * dt;
        p[k + 4] += (lift + ey * turb) * dt - p[k + 4] * f;
        // spreads fast while young and turbulent, then slowly
        p[k + 8] += (p[k + 9] * dt) / (1 + 0.9 * (p[k + 7] - p[k + 6]));
      }
      p[k] += p[k + 3] * dt;
      p[k + 1] += p[k + 4] * dt;
      p[k + 2] += p[k + 5] * dt;
      if (p[k + 4] < 0) {
        const g = ground(p[k], p[k + 2]);
        const rest = kind === SPARK ? 0.05 : Math.min(1.2, p[k + 8] * 0.3);
        if (p[k + 1] < g + rest) {
          p[k + 1] = g + rest;
          if (kind === SPARK) {
            p[k + 4] *= -0.35;
          } else if (kind === SPRAY || kind === BLOOD) {
            if (kind === BLOOD && p[k + 6] > 0.08) this.onBlood?.(p[k], p[k + 2], p[k + 8]);
            p[k + 6] = Math.min(p[k + 6], 0.08);
          } else {
            // a jet hitting the ground rolls outwards
            const push = -p[k + 4] * 0.85;
            const h = Math.hypot(p[k + 3], p[k + 5]);
            const ang = h > 0.4 ? Math.atan2(p[k + 5], p[k + 3]) : p[k + 15];
            p[k + 3] += Math.cos(ang) * push;
            p[k + 5] += Math.sin(ang) * push;
            p[k + 4] = push * 0.06;
          }
        }
      }
    }
  }

  /** Sort back to front and hand the living particles to the GPU. */
  sync(cam: THREE.Camera) {
    const { p, live } = this;
    live.length = 0;
    const c = cam.position;
    for (let i = 0; i < this.n; i++) {
      const k = i * F;
      if (p[k + 6] > 0) live.push({ i, d: (p[k] - c.x) ** 2 + (p[k + 1] - c.y) ** 2 + (p[k + 2] - c.z) ** 2 });
    }
    live.sort((a, b) => b.d - a.d);
    const P = this.aPos.array as Float32Array;
    const C = this.aCol.array as Float32Array;
    const M = this.aMisc.array as Float32Array;
    live.forEach(({ i }, j) => {
      const k = i * F;
      const o = j * 4;
      const age = 1 - p[k + 6] / p[k + 7];
      const kind = this.kind[i];
      P[o] = p[k];
      P[o + 1] = p[k + 1];
      P[o + 2] = p[k + 2];
      P[o + 3] = p[k + 8] * (kind === SPARK || kind === SPRAY || kind === BLOOD ? 1.6 : 1.7);
      let r = p[k + 11];
      let g = p[k + 12];
      let b = p[k + 13];
      let glow = 0;
      let a = p[k + 14] * Math.min(1, age * 14 + 0.25) * Math.pow(1 - age, kind === FIRE ? 0.7 : 1.25);
      if (kind === BLOOD) a = p[k + 14];
      if (kind === FIRE) {
        // white-hot, through orange, to soot
        const h = Math.max(0, 1 - age * 1.25);
        glow = Math.min(1, h * 1.8);
        r = 0.05 + 1.5 * Math.min(1, h * 1.9);
        g = 0.04 + 1.1 * h * h * 1.1;
        b = 0.035 + 0.55 * h * h * h;
      } else if (kind === SPARK) {
        glow = 1;
        a = p[k + 14] * (1 - age * age);
      }
      C[o] = r;
      C[o + 1] = g;
      C[o + 2] = b;
      C[o + 3] = a;
      M[o] = p[k + 15] + (kind >= SPARK ? 0 : age * (p[k + 15] > 3.14 ? 0.9 : -0.9));
      M[o + 1] = i & 3;
      M[o + 2] = glow;
      M[o + 3] = 1;
    });
    this.geo.instanceCount = live.length;
    this.mesh.visible = live.length > 0;
    this.aPos.needsUpdate = this.aCol.needsUpdate = this.aMisc.needsUpdate = true;
  }

  light(sunDir: THREE.Vector3, sun: THREE.Color, sunPower: number, fog: THREE.Color, fogD: number) {
    const u = this.mat.uniforms;
    const q = Math.min(1, sunPower / 2.6);
    u.uSunDir.value.copy(sunDir);
    u.uSun.value.copy(sun).multiplyScalar(0.62 * q);
    u.uAmbient.value.setRGB(0.42, 0.45, 0.5).multiplyScalar(0.2 + 0.95 * q);
    fog.getRGB(u.uFog.value, THREE.SRGBColorSpace);
    u.uFogD.value = fogD;
  }

  clear() {
    this.p.fill(0);
  }
}
