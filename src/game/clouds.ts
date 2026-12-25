// Cumulus clouds made of soft, sun-lit puffs. They drift with the wind, swell and dissolve, thicken when the
// weather turns, and can be flown through. Everything moves on the GPU.
import * as THREE from 'three';

const R = 2600; // clouds repeat around the camera every 2R metres
export const CLOUD_BASE = 235;

/** Four soft, billowy puffs in a 2 x 2 atlas (also used for smoke). */
export function puffTexture(): THREE.CanvasTexture {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = c.height = S * 2;
  const g = c.getContext('2d')!;
  const img = g.createImageData(S * 2, S * 2);
  let seed = 99;
  const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const lattice = Array.from({ length: 4096 }, rnd);
  const noise = (x: number, y: number) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = x - xi;
    const fy = y - yi;
    const u = fx * fx * (3 - 2 * fx);
    const v = fy * fy * (3 - 2 * fy);
    const at = (i: number, j: number) => lattice[((j & 63) << 6) | (i & 63)];
    return (at(xi, yi) * (1 - u) + at(xi + 1, yi) * u) * (1 - v) + (at(xi, yi + 1) * (1 - u) + at(xi + 1, yi + 1) * u) * v;
  };
  for (let t = 0; t < 4; t++) {
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const dx = (x + 0.5) / S - 0.5;
        const dy = (y + 0.5) / S - 0.5;
        let n = 0;
        let a = 0.5;
        let f = 5;
        for (let o = 0; o < 5; o++) {
          n += Math.abs(noise(x / S * f + t * 13.7, y / S * f + t * 7.1) * 2 - 1) * a;
          a *= 0.52;
          f *= 2.05;
        }
        const d = Math.hypot(dx, dy) * 2;
        const edge = 1 - d + (0.34 - n) * 0.85;
        const alpha = Math.max(0, Math.min(1, edge * 1.7)) * Math.max(0, Math.min(1, (1 - d) * 5));
        const i = ((Math.floor(t / 2) * S + y) * S * 2 + (t % 2) * S + x) * 4;
        const v = 255 * Math.max(0, Math.min(1, 0.72 + (0.34 - n) * 0.9));
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
        img.data[i + 3] = alpha * alpha * (3 - 2 * alpha) * 255;
      }
    }
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

export class Clouds {
  readonly mesh: THREE.Mesh;
  private mat: THREE.ShaderMaterial;
  private cover = 0.4;

  constructor(puffs: THREE.Texture, lowEnd: boolean) {
    const clouds = lowEnd ? 56 : 104;
    const per = lowEnd ? 10 : 16;
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    const cloud: number[] = [];
    const puff: number[] = [];
    const misc: number[] = [];
    let s = 4242;
    const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
    for (let c = 0; c < clouds; c++) {
      const cx = (r() * 2 - 1) * R;
      const cz = (r() * 2 - 1) * R;
      const cy = CLOUD_BASE + r() * 95;
      const seed = (c + 0.5) / clouds; // low seeds appear first as cover grows
      const span = 100 + r() * r() * 260;
      const tall = 0.32 + r() * 0.4;
      const yaw = r() * Math.PI;
      for (let p = 0; p < per; p++) {
        // a flat base, heaped up in the middle
        const a = r() * Math.PI * 2;
        const d = Math.sqrt(r());
        const lx = Math.cos(a) * d * span;
        const lz = Math.sin(a) * d * span * 0.6;
        const up = Math.pow(r(), 1.3) * (1 - d * 0.75);
        const size = span * (0.46 + r() * 0.36) * (1.08 - d * 0.5);
        cloud.push(cx, cy, cz, seed);
        puff.push(lx * Math.cos(yaw) - lz * Math.sin(yaw), up * span * tall + size * 0.36, lx * Math.sin(yaw) + lz * Math.cos(yaw), size);
        misc.push(r() * 6.28, Math.floor(r() * 4), up, r());
      }
    }
    geo.instanceCount = clouds * per;
    geo.setAttribute('aCloud', new THREE.InstancedBufferAttribute(new Float32Array(cloud), 4));
    geo.setAttribute('aPuff', new THREE.InstancedBufferAttribute(new Float32Array(puff), 4));
    geo.setAttribute('aMisc', new THREE.InstancedBufferAttribute(new Float32Array(misc), 4));
    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uMap: { value: puffs },
        uTime: { value: 0 },
        uCover: { value: 0.4 },
        uSunDir: { value: new THREE.Vector3(0, 1, 0) },
        uLit: { value: new THREE.Color(1, 1, 1) },
        uShade: { value: new THREE.Color(0.6, 0.66, 0.75) },
        uHaze: { value: new THREE.Color(0.8, 0.9, 1) },
        uHazeOut: { value: new THREE.Color(0.8, 0.9, 1) },
      },
      vertexShader: `
        attribute vec4 aCloud; attribute vec4 aPuff; attribute vec4 aMisc;
        uniform float uTime; uniform float uCover;
        varying vec2 vUv; varying vec2 vQ; varying float vA; varying float vUp; varying float vDist; varying vec3 vRight; varying vec3 vUpv; varying vec3 vFwd;
        void main() {
          vec3 c = aCloud.xyz + vec3(7.0, 0.0, 2.6) * uTime;
          c.xz = cameraPosition.xz + mod(c.xz - cameraPosition.xz + ${R}.0, ${R * 2}.0) - ${R}.0;
          // each cloud forms, swells and evaporates in its own time
          float life = sin(uTime * 0.021 * (0.7 + aCloud.w) + aCloud.w * 40.0) * 0.12;
          float grow = smoothstep(-0.06, 0.22, uCover - aCloud.w + life);
          float churn = 1.0 + 0.07 * sin(uTime * 0.13 + aMisc.x * 3.0);
          vec3 p = c + aPuff.xyz * vec3(0.7 + 0.3 * grow, 0.45 + 0.55 * grow, 0.7 + 0.3 * grow);
          float size = aPuff.w * (0.35 + 0.65 * grow) * churn;
          vec3 toCam = cameraPosition - p;
          vDist = length(toCam);
          vFwd = toCam / max(vDist, 0.001);
          vRight = normalize(cross(vec3(0.0, 1.0, 0.0), vFwd) + vec3(1e-4, 0.0, 0.0));
          vUpv = cross(vFwd, vRight);
          float a = aMisc.x + uTime * 0.012 * (aMisc.w - 0.5);
          vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy;
          vQ = position.xy;
          vUv = (q * 0.5 + 0.5) * 0.5 + vec2(mod(aMisc.y, 2.0), floor(aMisc.y / 2.0)) * 0.5;
          p += (vRight * position.x + vUpv * position.y * 0.82) * size;
          vUp = clamp(aMisc.z + position.y * 0.35, 0.0, 1.0);
          float edge = 1.0 - smoothstep(${(R * 0.72).toFixed(1)}, ${(R * 0.98).toFixed(1)}, length(c.xz - cameraPosition.xz));
          vA = grow * edge * smoothstep(size * 0.25, size * 1.4, vDist) * 0.92;
          gl_Position = vA < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `
        uniform sampler2D uMap; uniform vec3 uSunDir; uniform vec3 uLit; uniform vec3 uShade; uniform vec3 uHazeOut;
        varying vec2 vUv; varying vec2 vQ; varying float vA; varying float vUp; varying float vDist; varying vec3 vRight; varying vec3 vUpv; varying vec3 vFwd;
        void main() {
          if (dot(vQ, vQ) > 0.98) discard;
          vec4 t = texture2D(uMap, vUv);
          float a = t.a * vA;
          if (a < 0.01) discard;
          float z = sqrt(max(0.0, 1.0 - dot(vQ, vQ) * 0.9));
          vec3 n = normalize(vRight * vQ.x + vUpv * vQ.y + vFwd * z * 0.8 + (t.r - 0.72) * 0.9);
          float sun = clamp(dot(n, uSunDir) * 0.55 + 0.5, 0.0, 1.0);
          float light = clamp(0.18 + sun * 0.6 + vUp * 0.5, 0.0, 1.0);
          vec3 col = mix(uShade, uLit, light) * (0.84 + 0.22 * t.r);
          // silver lining when looking into the sun
          col += uLit * pow(max(0.0, dot(-vFwd, uSunDir)), 8.0) * (1.0 - t.a) * 0.5;
          gl_FragColor = vec4(col, a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor.rgb = mix(gl_FragColor.rgb, uHazeOut, smoothstep(700.0, ${R}.0, vDist) * 0.7);
        }`,
    });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
  }

  update(t: number, dt: number, cover: number, sunDir: THREE.Vector3, sun: THREE.Color, sunPower: number, haze: THREE.Color, dark: number) {
    this.cover += (cover - this.cover) * Math.min(1, dt * 0.35);
    const u = this.mat.uniforms;
    u.uTime.value = t;
    u.uCover.value = this.cover;
    u.uSunDir.value.copy(sunDir);
    const p = Math.min(1, sunPower / 2.4);
    u.uLit.value.copy(sun).lerp(new THREE.Color(1, 1, 1), 0.55).multiplyScalar((0.1 + 1.55 * p) * (1 - dark * 0.6));
    u.uShade.value.copy(haze).multiplyScalar((0.2 + 0.85 * p) * (1 - dark * 0.55)).lerp(new THREE.Color(0.33, 0.38, 0.46).multiplyScalar(0.15 + p), 0.4);
    u.uHaze.value.copy(haze);
    haze.getRGB(u.uHazeOut.value, THREE.SRGBColorSpace);
  }

  /** How dense the cloud is here: 0..1, for the white-out when flying through. */
  reset() {
    this.cover = 0.4;
  }
}
