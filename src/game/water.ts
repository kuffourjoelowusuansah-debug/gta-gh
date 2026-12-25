// Seas, lakes and rivers: a sum of travelling waves evaluated identically on the GPU (the surface you see)
// and the CPU (what boats and swimmers ride on). Waves shoal and die out as the bottom comes up.
import * as THREE from 'three';
import { continentFactorAt } from './earthGeo';
import { groundHeightAt } from './worldLogic';

export const SEA_LEVEL = -0.36;
/** direction (radians), wavelength (m), amplitude (m) in a moderate breeze */
const WAVES: Array<[number, number, number]> = [
  [0.4, 58, 0.26],
  [0.95, 33, 0.17],
  [-0.15, 19, 0.1],
  [1.5, 10.5, 0.05],
  [-0.8, 5.6, 0.024],
];
const K = WAVES.map(([a, l, amp]) => {
  const k = (Math.PI * 2) / l;
  // deep-water dispersion: long waves travel faster
  return { kx: Math.cos(a) * k, kz: Math.sin(a) * k, w: Math.sqrt(9.81 * k), a: amp };
});

/** How far the waves are damped by shallow water (depth) and by shelter (rivers, narrow water). */
const damping = (ground: number, open: number) => Math.min(1, Math.max(0, (SEA_LEVEL - ground) / 3.2)) * (0.16 + 0.84 * open);

/** Tileable ripples: slopes in r and g, a foam pattern in b. */
function rippleTexture(): THREE.DataTexture {
  const N = 256;
  let seed = 31;
  const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const h = new Float32Array(N * N);
  const foam = new Float32Array(N * N);
  const octave = (out: Float32Array, cells: number, amp: number, ridged: boolean) => {
    const g = Array.from({ length: cells * cells }, rnd);
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const u = (x / N) * cells;
        const v = (y / N) * cells;
        const i = Math.floor(u);
        const j = Math.floor(v);
        const fx = (u - i) * (u - i) * (3 - 2 * (u - i));
        const fy = (v - j) * (v - j) * (3 - 2 * (v - j));
        const at = (a: number, b: number) => g[(b % cells) * cells + (a % cells)];
        const n = (at(i, j) * (1 - fx) + at(i + 1, j) * fx) * (1 - fy) + (at(i, j + 1) * (1 - fx) + at(i + 1, j + 1) * fx) * fy;
        out[y * N + x] += amp * (ridged ? 1 - Math.abs(n * 2 - 1) : n);
      }
    }
  };
  for (const [c, a] of [[6, 1], [13, 0.62], [27, 0.36], [55, 0.17]]) octave(h, c, a, true);
  for (const [c, a] of [[8, 0.4], [17, 0.3], [37, 0.2], [80, 0.12]]) octave(foam, c, a, true);
  const d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const k = y * N + x;
      const sx = h[y * N + ((x + 1) % N)] - h[y * N + ((x + N - 1) % N)];
      const sy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x];
      d[k * 4] = Math.max(0, Math.min(255, 127.5 + sx * 420));
      d[k * 4 + 1] = Math.max(0, Math.min(255, 127.5 + sy * 420));
      d[k * 4 + 2] = Math.min(255, foam[k] * 250);
      d[k * 4 + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

export class Water {
  readonly mesh: THREE.Mesh;
  private mat: THREE.ShaderMaterial;
  sea = 1;
  private t = 0;

  constructor(depthMap: THREE.Texture, depthRect: THREE.Vector4, lowEnd: boolean) {
    // Fine near the camera, coarse at the horizon
    const rings = lowEnd ? 70 : 120;
    const sectors = lowEnd ? 72 : 128;
    const pos: number[] = [0, 0, 0];
    const idx: number[] = [];
    for (let i = 1; i <= rings; i++) {
      const r = 2.2 * i + 5600 * Math.pow(i / rings, 5);
      for (let j = 0; j < sectors; j++) {
        const a = (j / sectors) * Math.PI * 2;
        pos.push(Math.cos(a) * r, 0, Math.sin(a) * r);
      }
    }
    const at = (i: number, j: number) => (i === 0 ? 0 : 1 + (i - 1) * sectors + (j % sectors));
    for (let j = 0; j < sectors; j++) idx.push(0, at(1, j + 1), at(1, j));
    for (let i = 1; i < rings; i++) {
      for (let j = 0; j < sectors; j++) idx.push(at(i, j), at(i, j + 1), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j));
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    const n = rippleTexture();
    const waveFn = `
      uniform float uTime; uniform float uSea; uniform vec4 uRect; uniform sampler2D uDepth;
      const vec4 W[5] = vec4[5](${K.map((k) => `vec4(${k.kx.toFixed(6)}, ${k.kz.toFixed(6)}, ${k.w.toFixed(6)}, ${k.a.toFixed(4)})`).join(', ')});
      // x: bottom height, y: openness
      vec2 bottom(vec2 p) {
        vec2 uv = (p - uRect.xy) / uRect.z;
        vec2 e = abs(uv - 0.5);
        if (max(e.x, e.y) > 0.495) return vec2(-4.0, 0.75);
        return texture2D(uDepth, uv).rg;
      }
      float damp(vec2 b) { return clamp((${SEA_LEVEL.toFixed(2)} - b.x) / 3.2, 0.0, 1.0) * (0.16 + 0.84 * b.y); }
    `;
    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      fog: true,
      uniforms: THREE.UniformsUtils.merge([
        THREE.UniformsLib.fog,
        {
          uTime: { value: 0 },
          uSea: { value: 1 },
          uRect: { value: new THREE.Vector4(0, 0, 1, 1) },
          uDepth: { value: null },
          uNormal: { value: null },
          uSunDir: { value: new THREE.Vector3(0, 1, 0) },
          uSunCol: { value: new THREE.Color(1, 1, 1) },
          uSky: { value: new THREE.Color(0.55, 0.72, 0.95) },
          uZenith: { value: new THREE.Color(0.18, 0.38, 0.72) },
          uDay: { value: 1 },
        },
      ]),
      vertexShader: `
        ${waveFn}
        varying vec3 vP; varying float vH;
        #include <fog_pars_vertex>
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          float dist = length(position.xz);
          float d = damp(bottom(wp.xz)) * uSea;
          float h = 0.0; vec2 slide = vec2(0.0);
          for (int i = 0; i < 5; i++) {
            float len = 6.2832 / length(W[i].xy);
            float keep = 1.0 - smoothstep(len * 5.0, len * 16.0, dist);
            float ph = dot(W[i].xy, wp.xz) - W[i].z * uTime;
            h += sin(ph) * W[i].w * keep;
            slide += normalize(W[i].xy) * cos(ph) * W[i].w * 0.7 * keep; // crests sharpen, troughs flatten
          }
          wp.y += h * d; wp.xz += slide * d;
          vP = wp.xyz; vH = h * uSea;
          vec4 mvPosition = viewMatrix * wp;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `
        ${waveFn}
        uniform sampler2D uNormal; uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uSky; uniform vec3 uZenith; uniform float uDay;
        varying vec3 vP; varying float vH;
        #include <common>
        #include <fog_pars_fragment>
        void main() {
          vec3 toEye = cameraPosition - vP;
          float dist = length(toEye);
          vec3 V = toEye / dist;
          vec2 b = bottom(vP.xz);
          float d = damp(b) * uSea;
          vec2 slope = vec2(0.0);
          for (int i = 0; i < 5; i++) {
            float len = 6.2832 / length(W[i].xy);
            slope += W[i].xy * cos(dot(W[i].xy, vP.xz) - W[i].z * uTime) * W[i].w * (1.0 - smoothstep(len * 14.0, len * 60.0, dist));
          }
          slope *= d;
          float calm = 1.0 - smoothstep(60.0, 900.0, dist);
          vec2 n1 = texture2D(uNormal, vP.xz / 23.0 + vec2(0.017, 0.031) * uTime).xy - 0.5;
          vec2 n2 = texture2D(uNormal, vP.zx / 9.0 + vec2(-0.043, 0.026) * uTime).xy - 0.5;
          vec2 n3 = texture2D(uNormal, vP.xz / 131.0 - vec2(0.006, 0.004) * uTime).xy - 0.5;
          slope += (n1 * 0.22 + n2 * 0.14) * (0.25 + 0.75 * calm) + n3 * 0.16;
          vec3 N = normalize(vec3(-slope.x, 1.0, -slope.y));
          float depth = max(0.0, vP.y - b.x);
          float NV = max(0.02, dot(N, V));
          float fres = 0.02 + 0.98 * pow(1.0 - NV, 5.0);
          // rough water never mirrors the sky perfectly at the horizon
          fres = min(fres, 0.62);
          vec3 R = reflect(-V, N);
          vec3 sky = mix(uSky, uZenith, smoothstep(0.02, 0.55, abs(R.y)));
          vec3 shallow = vec3(0.09, 0.42, 0.40);
          vec3 deep = mix(vec3(0.012, 0.085, 0.10), vec3(0.008, 0.075, 0.15), b.y);
          vec3 body = mix(shallow, deep, 1.0 - exp(-depth * 0.75));
          // light glowing through thin crests
          body += vec3(0.02, 0.14, 0.12) * clamp(vH, 0.0, 0.8) * max(0.0, dot(-V, uSunDir) * 0.5 + 0.5);
          vec3 col = body * (0.12 + 0.88 * uDay) * mix(0.55, 1.0, uSunCol.r);
          col = mix(col, sky, fres);
          vec3 H = normalize(V + uSunDir);
          float gl = pow(max(0.0, dot(N, H)), 380.0) * 5.0 + pow(max(0.0, dot(N, H)), 60.0) * 0.22;
          col += uSunCol * gl * step(0.0, uSunDir.y);
          // foam: breaking crests, and the swash running up the shore
          float froth = texture2D(uNormal, vP.xz / 21.0 + 0.008 * uTime).b * 0.62 + texture2D(uNormal, vP.zx / 7.7 - 0.012 * uTime).b * 0.5;
          float crest = smoothstep(0.42, 1.0, vH) * 0.85 * d;
          float swash = (1.0 - smoothstep(0.0, 0.5 + 0.3 * sin(uTime * 0.7 + vP.x * 0.06 + vP.z * 0.05), depth)) * (0.35 + 0.65 * b.y);
          float lines = smoothstep(0.75, 1.0, sin(depth * 5.0 + uTime * 1.1 + froth * 2.0)) * (1.0 - smoothstep(0.4, 1.7, depth)) * 0.7 * b.y;
          float foam = clamp((crest + swash + lines) * smoothstep(0.62, 0.86, froth), 0.0, 1.0) * (1.0 - smoothstep(300.0, 1200.0, dist));
          col = mix(col, vec3(0.93, 0.97, 1.0) * (0.15 + 0.85 * uDay), foam);
          float alpha = max(mix(0.35, 0.97, 1.0 - exp(-depth * 1.1)), max(fres, foam));
          alpha *= smoothstep(0.0, 0.12, depth);
          gl_FragColor = vec4(col, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    });
    this.mat.uniforms.uDepth.value = depthMap;
    this.mat.uniforms.uNormal.value = n;
    this.mat.uniforms.uRect.value = depthRect;
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.position.y = SEA_LEVEL;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }

  update(t: number, dt: number, focus: THREE.Vector3, weatherSea: number, sunDir: THREE.Vector3, sun: THREE.Color, sunPower: number, horizon: THREE.Color) {
    this.t = t;
    this.sea += (weatherSea - this.sea) * Math.min(1, dt * 0.25);
    this.mesh.position.x = Math.round(focus.x / 2) * 2;
    this.mesh.position.z = Math.round(focus.z / 2) * 2;
    const u = this.mat.uniforms;
    u.uTime.value = t;
    u.uSea.value = this.sea;
    u.uSunDir.value.copy(sunDir);
    const p = Math.min(1, sunPower / 2.6);
    u.uSunCol.value.copy(sun).multiplyScalar(p);
    u.uSky.value.copy(horizon).multiplyScalar(0.9);
    u.uZenith.value.copy(horizon).multiply(new THREE.Color(0.38, 0.55, 0.85));
    u.uDay.value = Math.min(1, 0.12 + p);
  }

  /** Height of the water surface at a point, now. */
  heightAt(x: number, z: number): number {
    const d = damping(groundHeightAt(x, z), 1 - Math.min(1, continentFactorAt(x, z) * 1.4)) * this.sea;
    if (d <= 0) return SEA_LEVEL;
    let h = 0;
    for (const k of K) h += Math.sin(k.kx * x + k.kz * z - k.w * this.t) * k.a;
    return SEA_LEVEL + h * d;
  }
}
