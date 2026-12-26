// Grass, ferns and low plants around the player. One instance per grid cell; the grid wraps round as you move, so
// only the cells that come into view are worked out again.
import { nearby } from './recentre';
import * as THREE from 'three';
import { biomeAt, type Biome } from './biomes';
import { worldToGeo } from './earthGeo';
import { LeafAcc, leafMaterial, type LeafTile } from './foliage';
import { cityBlockAt, distanceToNearestRoadEdge, groundHeightAt, isInWaterAt } from './worldLogic';

interface Cover {
  /** Share of cells with a plant, which plant, height range, colours. */
  fill: number;
  tall: [number, number];
  tint: [number, number];
  leafy: number;
}
const COVER: Partial<Record<Biome, Cover>> = {
  rainforest: { fill: 0.95, tall: [0.5, 1.5], tint: [0x3f7a35, 0x6b9a48], leafy: 0.75 },
  savanna: { fill: 0.75, tall: [0.4, 1.0], tint: [0xb09a50, 0xcdb870], leafy: 0.04 },
  temperate: { fill: 0.9, tall: [0.25, 0.6], tint: [0x5f8a3c, 0x86a850], leafy: 0.14 },
  boreal: { fill: 0.7, tall: [0.2, 0.5], tint: [0x5c7840, 0x7f9350], leafy: 0.35 },
  mediterranean: { fill: 0.6, tall: [0.25, 0.6], tint: [0x93934e, 0xb5a868], leafy: 0.15 },
  steppe: { fill: 0.75, tall: [0.25, 0.6], tint: [0xa39a58, 0xbdb06c], leafy: 0.02 },
  tundra: { fill: 0.4, tall: [0.12, 0.3], tint: [0x7d7a4a, 0x9a8f5a], leafy: 0.05 },
  desert: { fill: 0.025, tall: [0.2, 0.4], tint: [0xa09358, 0xb5a56c], leafy: 0 },
  redDesert: { fill: 0.05, tall: [0.2, 0.45], tint: [0x9a9050, 0xb8a860], leafy: 0 },
};
const FALLBACK = COVER.temperate!;

const hash = (x: number, z: number, k: number) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(k, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

function tuft(tile: LeafTile, blades: number): THREE.BufferGeometry {
  const a = new LeafAcc();
  for (let k = 0; k < blades; k++) {
    // several small clumps spread over the cell read as turf rather than one big plant
    const yaw = (k / blades) * Math.PI + 0.3;
    if (tile === 'fine') a.stand(tile, Math.sin(k * 2.4) * 0.6, -0.06, Math.cos(k * 2.4) * 0.6, 0.85, 0.75 + (k % 3) * 0.13, yaw, 0xffffff, 1);
    else a.card(tile, Math.sin(yaw * 2) * 0.32, 0.42, Math.cos(yaw * 2) * 0.32, 0.8, 1.05, yaw * 2, -0.75, 0, 1, 0, 0xffffff, 1);
  }
  return a.build();
}

export class GroundCover {
  readonly group = new THREE.Group();
  private readonly n: number;
  private readonly grass: THREE.InstancedMesh;
  private readonly fern: THREE.InstancedMesh;
  private readonly seen: Int32Array;
  private readonly step: number = 1.15;
  private queue: number[] = [];
  private ci = 1e9;
  private cj = 1e9;

  constructor(cells: number) {
    const low = cells < 60;
    this.n = cells;
    if (low) this.step = 1.35;
    const N = this.n * this.n;
    this.grass = new THREE.InstancedMesh(tuft('fine', low ? 4 : 6), leafMaterial(), N);
    this.fern = new THREE.InstancedMesh(tuft('fern', 5), leafMaterial(), N);
    for (const m of [this.grass, this.fern]) {
      m.frustumCulled = false;
      m.receiveShadow = true;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.setColorAt(0, new THREE.Color(1, 1, 1));
      m.instanceMatrix.array.fill(0);
      this.group.add(m);
    }
    this.seen = new Int32Array(N * 2).fill(0x7fffffff);
  }

  /** blocked: is there a building or street furniture on this spot? */
  update(x: number, z: number, blocked: (x: number, z: number) => boolean, all = false) {
    const ci = Math.round(x / this.step);
    const cj = Math.round(z / this.step);
    const n = this.n;
    if (ci !== this.ci || cj !== this.cj) {
      this.ci = ci;
      this.cj = cj;
      this.queue.length = 0;
      const h = n >> 1;
      for (let i = ci - h; i < ci - h + n; i++) {
        for (let j = cj - h; j < cj - h + n; j++) {
          const s = (((i % n) + n) % n) * n + (((j % n) + n) % n);
          if (this.seen[s * 2] !== i || this.seen[s * 2 + 1] !== j) this.queue.push(i, j);
        }
      }
    }
    const { position: o } = this.group;
    if (Math.max(Math.abs(x - o.x), Math.abs(z - o.z)) > 512) {
      // measured from a point nearby (see recentre.ts): carry what is already planted over to the new one
      const dx = o.x - nearby(x);
      const dz = o.z - nearby(z);
      for (const { instanceMatrix: m } of [this.grass, this.fern]) {
        for (let k = 0; k < m.array.length; k += 16) {
          m.array[k + 12] += dx;
          m.array[k + 14] += dz;
        }
        m.needsUpdate = true;
      }
      o.set(nearby(x), 0, nearby(z));
    }
    if (!this.queue.length) return;
    const t0 = performance.now();
    while (this.queue.length && (all || performance.now() - t0 < 1.6)) {
      const j = this.queue.pop()!;
      const i = this.queue.pop()!;
      this.place(i, j, blocked);
    }
    for (const m of [this.grass, this.fern]) {
      m.instanceMatrix.needsUpdate = true;
      m.instanceColor!.needsUpdate = true;
    }
  }

  private place(i: number, j: number, blocked: (x: number, z: number) => boolean) {
    const n = this.n;
    const s = (((i % n) + n) % n) * n + (((j % n) + n) % n);
    this.seen[s * 2] = i;
    this.seen[s * 2 + 1] = j;
    _m.makeScale(0, 0, 0);
    this.grass.setMatrixAt(s, _m);
    this.fern.setMatrixAt(s, _m);
    const x = (i + hash(i, j, 1) * 0.95) * this.step;
    const z = (j + hash(i, j, 2) * 0.95) * this.step;
    const { lat, lon } = worldToGeo(x, z);
    const biome = biomeAt(lat, lon);
    if (biome === 'ice') return;
    const c = COVER[biome] ?? FALLBACK;
    const town = cityBlockAt(x, z) || Math.max(Math.abs(x), Math.abs(z)) < 420;
    // patchy, thinner in town
    const patch = 0.55 + 0.45 * Math.sin(x * 0.13 + Math.sin(z * 0.11) * 2) * Math.sin(z * 0.09 + 1.7);
    if (hash(i, j, 3) > c.fill * (town ? 0.35 : 0.5 + patch * 0.5)) return;
    if (distanceToNearestRoadEdge(x, z) < 3.4 || isInWaterAt(x, z) || blocked(x, z)) return;
    const y = groundHeightAt(x, z);
    if (Math.abs(groundHeightAt(x + 0.8, z) - y) > 0.75 || Math.abs(groundHeightAt(x, z + 0.8) - y) > 0.75 || y > 120) return;
    const leafy = !town && hash(i, j, 4) < c.leafy;
    const tall = (c.tall[0] + (c.tall[1] - c.tall[0]) * hash(i, j, 5) * patch) * (town ? 0.42 : 0.85);
    const w = leafy ? 0.5 + tall * 0.6 : (town ? 0.3 : 0.5) + tall * 0.55;
    _m.compose(_p.set(x - this.group.position.x, y, z - this.group.position.z), _q.setFromAxisAngle(_up, hash(i, j, 6) * 6.283), _s.set(w, leafy ? w : tall, w));
    const m = leafy ? this.fern : this.grass;
    m.setMatrixAt(s, _m);
    m.setColorAt(s, _c.setHex(c.tint[0]).lerp(_c2.setHex(c.tint[1]), hash(i, j, 7)));
  }
}
const _m = new THREE.Matrix4();
const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _c = new THREE.Color();
const _c2 = new THREE.Color();
