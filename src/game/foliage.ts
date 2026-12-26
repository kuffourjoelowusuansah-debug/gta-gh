// Leaves as textured cards: clusters painted once into an atlas, then placed around each canopy with
// normals that point outwards, so trees shade softly like real crowns instead of like solid lumps.
import * as THREE from 'three';

const TILE = 256;
export type LeafTile = 'broad' | 'conifer' | 'frond' | 'fern' | 'jungle' | 'banana' | 'twigs' | 'fine';
const ORDER: LeafTile[] = ['broad', 'conifer', 'frond', 'fern', 'jungle', 'banana', 'twigs', 'fine'];

function paintAtlas(): THREE.DataTexture {
  const c = document.createElement('canvas');
  c.width = TILE * 4;
  c.height = TILE * 2;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  let seed = 7;
  const r = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const grey = (v: number) => {
    const k = Math.round(255 * Math.max(0, Math.min(1, v)));
    return `rgb(${k},${k},${Math.round(k * 0.93)})`;
  };
  const leaf = (x: number, y: number, len: number, wid: number, a: number, v: number) => {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.fillStyle = grey(v);
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(len * 0.45, -wid, len, 0);
    g.quadraticCurveTo(len * 0.45, wid, 0, 0);
    g.fill();
    g.strokeStyle = grey(v * 0.8);
    g.lineWidth = Math.max(0.6, wid * 0.12);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(len * 0.9, 0);
    g.stroke();
    g.restore();
  };
  const at = (i: number, f: () => void) => {
    g.save();
    g.beginPath();
    g.rect((i % 4) * TILE + 2, Math.floor(i / 4) * TILE + 2, TILE - 4, TILE - 4);
    g.clip();
    g.translate((i % 4) * TILE, Math.floor(i / 4) * TILE);
    f();
    g.restore();
  };
  const cluster = (n: number, len: number, wid: number) => {
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2;
      const lump = 0.82 + 0.18 * Math.sin(a * 3 + 1) + 0.1 * Math.sin(a * 7);
      const d = Math.sqrt(r()) * (TILE * 0.5 - len) * lump;
      const x = TILE / 2 + Math.cos(a) * d;
      const y = TILE / 2 + Math.sin(a) * d;
      // darker inside and below, light on the top leaves
      leaf(x, y, len * (0.7 + r() * 0.5), wid * (0.8 + r() * 0.4), a + (r() - 0.5) * 2.4, 0.42 + (i / n) * 0.42 + (0.5 - y / TILE) * 0.22 + r() * 0.1);
    }
  };
  at(0, () => cluster(330, 24, 7));
  at(1, () => {
    // a whole spruce seen from the side
    g.fillStyle = grey(0.36);
    g.fillRect(TILE / 2 - 3, 20, 6, TILE - 22);
    for (let k = 0; k < 30; k++) {
      const t = k / 29;
      const y = 8 + t * (TILE - 26);
      const w = 6 + t * (TILE * 0.46) * (0.86 + 0.14 * Math.sin(k * 2.4));
      for (const s of [-1, 1]) {
        const n = 6 + Math.floor(t * 16);
        for (let j = 0; j < n; j++) {
          const u = (j + r()) / n;
          leaf(TILE / 2 + s * u * w, y + u * w * 0.34 + r() * 3, 13 + t * 7, 2.6, (s > 0 ? 0.55 : Math.PI - 0.55) + (r() - 0.5) * 0.9, 0.5 + r() * 0.3 + (1 - u) * -0.12);
        }
      }
    }
  });
  at(2, () => {
    // palm frond, stem along the bottom centre to the top
    for (let k = 0; k < 46; k++) {
      const t = k / 45;
      const y = TILE - 6 - t * (TILE - 26);
      const l = TILE * 0.44 * Math.sin(Math.PI * (0.16 + t * 0.8));
      for (const s of [-1, 1]) leaf(TILE / 2, y, l, 4.4, s > 0 ? -0.55 - t * 0.35 : Math.PI + 0.55 + t * 0.35, 0.55 + r() * 0.35);
    }
    g.fillStyle = grey(0.9);
    g.fillRect(TILE / 2 - 2, 14, 4, TILE - 18);
  });
  at(3, () => {
    for (let k = 0; k < 90; k++) {
      const a = -Math.PI / 2 + (r() - 0.5) * 2.1;
      leaf(TILE / 2 + (r() - 0.5) * 60, TILE - 4, TILE * (0.45 + r() * 0.45), 4.5, a, 0.4 + r() * 0.5);
    }
  });
  at(4, () => cluster(260, 30, 9));
  at(5, () => {
    leaf(TILE / 2, TILE - 6, TILE - 14, 44, -Math.PI / 2, 0.75);
    g.strokeStyle = grey(0.55);
    for (let k = 0; k < 26; k++) {
      const y = TILE - 24 - k * 8.4;
      g.beginPath();
      g.moveTo(TILE / 2, y);
      g.lineTo(TILE / 2 + 34, y - 16);
      g.moveTo(TILE / 2, y);
      g.lineTo(TILE / 2 - 34, y - 16);
      g.stroke();
    }
  });
  at(6, () => {
    const twig = (x: number, y: number, a: number, l: number, w: number, d: number) => {
      const x2 = x + Math.cos(a) * l;
      const y2 = y + Math.sin(a) * l;
      g.strokeStyle = grey(0.45 + r() * 0.35);
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x2, y2);
      g.stroke();
      if (d > 0) for (let k = 0; k < 3; k++) twig(x2, y2, a + (r() - 0.5) * 1.5, l * 0.72, w * 0.66, d - 1);
      else for (let k = 0; k < 2; k++) leaf(x2, y2, 9, 3, r() * 6.3, 0.6 + r() * 0.3);
    };
    for (let k = 0; k < 7; k++) twig(TILE / 2 + (k - 3) * 5, TILE - 3, -Math.PI / 2 + (k - 3) * 0.28, 58, 4, 3);
  });
  at(7, () => cluster(620, 13, 3.4));
  // Give clear pixels a leaf colour, so the edges do not pick up a dark rim when the texture is filtered
  const img = g.getImageData(0, 0, c.width, c.height);
  const d = new Uint8Array(img.data.buffer.slice(0));
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 24) d[i] = d[i + 1] = d[i + 2] = 150;
  const flipped = new Uint8Array(d.length);
  const row = c.width * 4;
  for (let y = 0; y < c.height; y++) flipped.set(d.subarray(y * row, y * row + row), (c.height - 1 - y) * row);
  const t = new THREE.DataTexture(flipped, c.width, c.height, THREE.RGBAFormat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

export const foliageUniforms = { uTime: { value: 0 }, uWind: { value: 1 } };
let shared: THREE.MeshStandardMaterial | null = null;
export function leafMaterial(): THREE.MeshStandardMaterial {
  if (shared) return shared;
  const m = new THREE.MeshStandardMaterial({ map: paintAtlas(), vertexColors: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.82, envMapIntensity: 0.55 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = foliageUniforms.uTime;
    sh.uniforms.uWind = foliageUniforms.uWind;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform float uWind;').replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      {
        float bend = 1.0;
        #ifdef USE_INSTANCING
          vec3 wp = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;
          bend = clamp(position.y, 0.0, 1.0) * 1.6;
        #else
          vec3 wp = (modelMatrix * vec4(position, 1.0)).xyz;
        #endif
        float gust = 0.5 + 0.5 * sin(uTime * 0.5 + wp.x * 0.018 + wp.z * 0.013);
        float s = sin(uTime * 1.7 + wp.x * 0.35 + wp.z * 0.28) + 0.5 * sin(uTime * 4.3 + wp.x * 1.7 + wp.y);
        transformed.x += bend * s * 0.07 * (0.4 + gust) * uWind;
        transformed.z += bend * s * 0.045 * (0.4 + gust) * uWind;
      }`,
    );
    // cards are lit by their crown's shape, whichever side faces the camera
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'),
    );
  };
  shared = m;
  return m;
}

const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _u = new THREE.Vector3();
const _v = new THREE.Vector3();
const _c = new THREE.Color();

/** Accumulates leaf cards into one mesh per countryside cell. */
export class LeafAcc {
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];
  private uv: number[] = [];

  /** Centre card, w x h, turned by yaw then pitch; (nx, ny, nz) is the direction it is lit from. */
  card(tile: LeafTile, x: number, y: number, z: number, w: number, h: number, yaw: number, pitch: number, nx: number, ny: number, nz: number, color: number, shade: number, roll = 0) {
    const i = ORDER.indexOf(tile);
    const pad = 3 / TILE;
    const u0 = ((i % 4) + pad) / 4;
    const u1 = ((i % 4) + 1 - pad) / 4;
    const v0 = (1 - Math.floor(i / 4) + pad) / 2;
    const v1 = (2 - Math.floor(i / 4) - pad) / 2;
    _q.setFromEuler(_e.set(pitch, yaw, roll, 'YXZ'));
    _u.set(w / 2, 0, 0).applyQuaternion(_q);
    _v.set(0, h / 2, 0).applyQuaternion(_q);
    _c.setHex(color);
    const l = Math.hypot(nx, ny, nz) || 1;
    for (const [a, b, u, v] of [[-1, -1, u0, v0], [1, -1, u1, v0], [1, 1, u1, v1], [-1, -1, u0, v0], [1, 1, u1, v1], [-1, 1, u0, v1]]) {
      this.pos.push(x + _u.x * a + _v.x * b, y + _u.y * a + _v.y * b, z + _u.z * a + _v.z * b);
      this.nor.push(nx / l, ny / l, nz / l);
      const s = shade * (b > 0 ? 1.12 : 0.86);
      this.col.push(_c.r * s, _c.g * s, _c.b * s);
      this.uv.push(u, v);
    }
  }

  /** A card standing on the ground (tufts, ferns, whole conifers). */
  stand(tile: LeafTile, x: number, y: number, z: number, w: number, h: number, yaw: number, color: number, shade: number) {
    this.card(tile, x, y + h / 2, z, w, h, yaw, 0, Math.sin(yaw) * 0.25, 1, Math.cos(yaw) * 0.25, color, shade);
  }

  /** A crown: cards spread through an ellipsoid. */
  crown(tile: LeafTile, x: number, y: number, z: number, rx: number, ry: number, rz: number, n: number, size: number, color: number, shade: number, r: () => number) {
    for (let k = 0; k < n; k++) {
      // even spread over the shell (golden angle), filled in a little towards the middle
      const t = (k + 0.5) / n;
      const cy = 1 - 1.75 * t;
      const rad = Math.sqrt(Math.max(0, 1 - cy * cy));
      const a = k * 2.39996 + r() * 0.7;
      const d = 0.55 + r() * 0.25;
      const ux = Math.cos(a) * rad;
      const uz = Math.sin(a) * rad;
      this.card(tile, x + ux * rx * d, y + cy * ry * d, z + uz * rz * d, size * (0.85 + r() * 0.4), size * (0.85 + r() * 0.4), Math.atan2(ux, uz) + (r() - 0.5) * 1.2, -Math.asin(Math.max(-1, Math.min(1, cy))) * 0.7 + (r() - 0.5) * 0.5, ux, cy * 0.9 + 0.35, uz, color, shade * (0.8 + 0.3 * (cy * 0.5 + 0.5)), r() * 6.28);
    }
  }

  get empty() {
    return this.pos.length === 0;
  }

  /** Positions come out measured from (ox, oz): see recentre.ts. */
  build(ox = 0, oz = 0): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    for (let i = 0; i < this.pos.length; i += 3) {
      this.pos[i] -= ox;
      this.pos[i + 2] -= oz;
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.computeBoundingSphere();
    return g;
  }
}
