// The ground: three nested height-field rings centred on the player. The inner ring carries everything
// that can be built or walked on; the outer two run on to the horizon so that nothing ever stands on air
// and mountain ranges show in the distance. Rings are rebuilt a few rows per frame, never all at once.
import * as THREE from 'three';
import { biomeAt, forestPatch } from './biomes';
import { continentFactorAt, landFactorAt, toCoreSource, worldToGeo } from './earthGeo';
import {
  PEAK_SITES,
  cityBlockAt,
  distanceToNearestRoadEdge,
  groundHeightAt,
  reliefInfoAt,
  roadSegmentsNear,
  valueNoise,
} from './worldLogic';

const CLIMATE_COLORS = {
  ice: new THREE.Color(0xe8eef2),
  tundra: new THREE.Color(0x8a8f74),
  boreal: new THREE.Color(0x3d5a3a),
  temperate: new THREE.Color(0x5f8a45),
  mediterranean: new THREE.Color(0x9a9a5c),
  steppe: new THREE.Color(0xa99a62),
  savanna: new THREE.Color(0xb0904f),
  desert: new THREE.Color(0xd8b77c),
  redDesert: new THREE.Color(0xc4733f),
  rainforest: new THREE.Color(0x2c6a2e),
};
function climateGroundColor(lat: number, lon: number, out: THREE.Color): THREE.Color {
  return out.copy(CLIMATE_COLORS[biomeAt(lat, lon)]);
}

/** Biome -> [canopy colour, how much of the land is wooded, how strongly it shows]. */
const FOREST_TINT: Partial<Record<keyof typeof CLIMATE_COLORS, [THREE.Color, number, number]>> = {
  rainforest: [new THREE.Color(0x16401a), 0.95, 0.7],
  boreal: [new THREE.Color(0x1f3a26), 0.8, 0.7],
  temperate: [new THREE.Color(0x35602c), 0.55, 0.7],
  mediterranean: [new THREE.Color(0x66743c), 0.45, 0.6],
  savanna: [new THREE.Color(0x7d7a3c), 0.5, 0.45],
};
const colCity = new THREE.Color(0xc2bbb0);
const colSavanna = new THREE.Color(0xc46b38);
const colHighland = new THREE.Color(0x2f6b35);
const colIndustrial = new THREE.Color(0x5b6978);
const colRiverbank = new THREE.Color(0xc8ad79);
const colSeabed = new THREE.Color(0x2f4f4f);
const colRock = new THREE.Color(0x77736b);
const colSnow = new THREE.Color(0xf4f7fa);
const colPaving = new THREE.Color(0x9a958b);
const colStrataA = new THREE.Color(0xb4532a);
const colStrataB = new THREE.Color(0xd99a5b);
const colRiver = new THREE.Color(0x2f6f73);
const colLava = new THREE.Color(0xff5a14);
const colAsh = new THREE.Color(0x37322f);
const tmpCol = new THREE.Color();

/** Height of the ground mesh at a point, its colour left in tmpCol. */
function sampleGround(wx: number, wz: number, spacing: number): number {
    let wy = groundHeightAt(wx, wz);

    let onRoadBed = false;
    const nearSegs = roadSegmentsNear(wx, wz);
    for (let r = 0; r < nearSegs.length; r++) {
      const seg = nearSegs[r];
      const minX = Math.min(seg.x1, seg.x2) - seg.width;
      const maxX = Math.max(seg.x1, seg.x2) + seg.width;
      const minZ = Math.min(seg.z1, seg.z2) - seg.width;
      const maxZ = Math.max(seg.z1, seg.z2) + seg.width;
      if (wx < minX || wx > maxX || wz < minZ || wz > maxZ) continue;
      const sdx = seg.x2 - seg.x1;
      const sdz = seg.z2 - seg.z1;
      const lenSq = sdx * sdx + sdz * sdz || 1;
      const proj = Math.max(0, Math.min(1, ((wx - seg.x1) * sdx + (wz - seg.z1) * sdz) / lenSq));
      const px = seg.x1 + sdx * proj;
      const pz = seg.z1 + sdz * proj;
      const distSq = (wx - px) * (wx - px) + (wz - pz) * (wz - pz);
      const pad = seg.width * 0.5 + 1.4;
      if (distSq <= pad * pad) {
        const roadY = groundHeightAt(px, pz);
        wy = Math.min(wy, roadY - 0.24);
        onRoadBed = true;
      }
    }
    const core = toCoreSource(wx, wz);
    if (core && !onRoadBed && Math.abs(core.x - 245) < 42 && (Math.abs(core.z + 80) < 10 || Math.abs(core.z - 160) < 10 || Math.abs(core.z - 440) < 10)) {
      wy -= 0.26;
    }

    tmpCol.copy(colCity);
    if (core) {
      // Hand-built cores keep their authored ground colours (in authoring coordinates)
      const cx = core.x;
      const cz = core.z;
      if (cz < -210) tmpCol.lerp(colSavanna, Math.min(1, (-210 - cz) / 70));
      if (cx > 275 && cz < 100) {
        tmpCol.lerp(colHighland, Math.min(1, (cx - 275) / 55) * Math.min(1, (100 - cz) / 70));
      }
      if ((cx > 280 && cz >= 140) || (cx < -200 && cz > 230)) tmpCol.lerp(colIndustrial, 0.72);
      if (cx < -185 && cx > -245 && cz > -220 && cz < 250) tmpCol.lerp(colHighland, 0.55);
      const distRiver = Math.abs(cx - (245 + Math.sin(cz * 0.012) * 16));
      if (distRiver < 38) tmpCol.lerp(colRiverbank, Math.min(1, (38 - distRiver) / 14));
    } else {
      // The rest of the planet: ground colour from the real climate at this latitude/longitude
      const geo = worldToGeo(wx, wz);
      climateGroundColor(geo.lat + (valueNoise(wx * 0.002, wz * 0.002) - 0.5) * 0.5, geo.lon + (valueNoise(wx * 0.002 + 9, wz * 0.002 - 9) - 0.5) * 0.5, tmpCol);
      // forests darken the hills, clearings and dry patches lighten them
      const biome = biomeAt(geo.lat, geo.lon);
      const wood = FOREST_TINT[biome];
      if (wood) tmpCol.lerp(wood[0], (forestPatch(wx, wz) < wood[1] ? wood[2] : 0.08) * Math.min(1, Math.max(0, distanceToNearestRoadEdge(wx, wz) - 8) / 40));
      tmpCol.multiplyScalar(0.86 + valueNoise(wx * 0.013, wz * 0.013) * 0.28);
      const sc = cityBlockAt(wx, wz, 340);
      if (sc) {
        const d = Math.max(Math.abs(wx - sc.x), Math.abs(wz - sc.z));
        const w = Math.min(1, (340 - d) / 140);
        tmpCol.lerp(colCity, w * 0.3);
        // Paved courts and squares between the blocks, broken by green gardens and parks
        const park = Math.sin(wx * 0.021 + sc.x) * Math.cos(wz * 0.024 + sc.z) > 0.42;
        if (!park) tmpCol.lerp(colPaving, Math.max(0, Math.min(1, ((sc.isTown ? 170 : 310) - d) / 90)) * (sc.isTown ? 0.6 : 0.86));
      }
      // Canyon walls: banded red / buff rock strata, with a green river floor
      const relief = reliefInfoAt(wx, wz);
      if (relief.canyon > 0 && !onRoadBed) {
        const band = 0.4;
        tmpCol.lerp(band > 0.5 ? colStrataA : colStrataB, Math.min(1, relief.canyon * 2.2));
        
      }
      // Rock on steep high ground, snow on the highest peaks (lower snowline near the poles)
      const hy = wy - relief.lift; // plateaus around canyons are not mountains
      // (high plains like the Serengeti or the Ethiopian highlands stay grassy; only real ranges turn to rock)
      if (!onRoadBed && hy > 40 && relief.canyon === 0) {
        tmpCol.lerp(colRock, Math.min(1, (hy - 40) / 45) * 0.8);
        const snowLine = (biome === 'desert' || biome === 'redDesert' ? 60 : 0) + Math.max(24, 150 - Math.max(0, Math.abs(geo.lat) - 22) * 2.3) + (valueNoise(wx * 0.02, wz * 0.02) - 0.5) * 22;
        if (hy > snowLine) tmpCol.lerp(colSnow, Math.min(1, (hy - snowLine) / 9));
      }
      // Beaches and the seabed along real coastlines
      const land = landFactorAt(wx, wz);
      if (land < 0.9 && !onRoadBed) {
        tmpCol.lerp(Math.abs(geo.lat) > 55 ? colRock : colRiverbank, Math.min(1, (0.9 - land) / 0.3));
        if (wy < -0.5) tmpCol.lerp(colSeabed, Math.min(1, (-0.5 - wy) / 2.5));
      }
    }


  for (const p of PEAK_SITES) {
    if (!p.volcano) continue;
    const d = Math.hypot(wx - p.x, wz - p.z) / p.r;
    if (d > 0.7) continue;
    if (d < 0.32) tmpCol.lerp(colAsh, p.active ? 0.8 : 0.35);
    if (p.active && d < 0.055) tmpCol.copy(colLava).multiplyScalar(2.2);
  }
  // coarse rings duck under the roads, which are drawn at full detail
  if (spacing > 15 && !core && distanceToNearestRoadEdge(wx, wz) < spacing * 0.8) wy = Math.min(wy, 0);
  return wy;
}

/** Ground close up: the texture at three scales so it never tiles, and rock strata on warm cliffs. */
function groundShader(m: THREE.MeshStandardMaterial, key: string) {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGp;\nvarying vec3 vGn;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGp = (modelMatrix * vec4(position, 1.0)).xyz; vGn = normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGp;\nvarying vec3 vGn;')
      .replace('#include <map_fragment>', `
        vec3 gn = normalize(vGn);
        float flatness = smoothstep(0.62, 0.86, gn.y);
        vec3 t1 = texture2D(map, vMapUv).rgb;
        vec3 t2 = texture2D(map, vMapUv.yx * 0.137 + 0.31).rgb;
        vec3 t3 = texture2D(map, vMapUv * 5.3 + 0.17).rgb;
        // cliffs are textured from the side so the grain does not smear down them
        vec2 side = abs(gn.x) > abs(gn.z) ? vGp.zy : vGp.xy;
        vec3 t4 = texture2D(map, side * 0.0021).rgb;
        vec3 grain = mix(t4 * 1.05, t1 * 0.45 + t2 * 0.3 + t3 * 0.25, flatness);
        diffuseColor.rgb *= grain;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float warm = smoothstep(0.1, 0.3, diffuseColor.r - diffuseColor.b);
        float bandY = vGp.y + sin(vGp.x * 0.021) * 1.6 + sin(vGp.z * 0.027) * 1.4;
        float band = sin(bandY * 0.55) * 0.5 + sin(bandY * 1.45 + 1.0) * 0.3 + sin(bandY * 3.7) * 0.2;
        float cliff = (1.0 - flatness);
        diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.62, 0.42, 0.34), vec3(1.25, 1.12, 0.98), band * 0.5 + 0.5), cliff * warm);
        diffuseColor.rgb *= 1.0 + cliff * (1.0 - warm) * band * 0.12;`)
      // distant ranges stand out against the haze
      .replace('#include <fog_fragment>', `#ifdef USE_FOG
        float thin = mix(1.0, 0.34, smoothstep(500.0, 3600.0, vFogDepth));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth * thin));
      #endif`);
  };
  m.customProgramCacheKey = () => key;
}

interface Ring {
  mesh: THREE.Mesh;
  n: number;
  spacing: number;
  half: number;
  snap: number;
  heights: Float32Array;
  colors: Float32Array;
  /** The next position's ground, filled in while the current one is still shown. */
  nextH: Float32Array;
  nextC: Float32Array;
  cx: number;
  cz: number;
  job: { cx: number; cz: number; row: number } | null;
  hole: { value: THREE.Vector4 } | null;
}

export class TerrainRings {
  readonly group = new THREE.Group();
  private rings: Ring[] = [];
  /** Ground around the player for the water shader: r = height, g = how open the water is. */
  readonly depthMap: THREE.DataTexture;
  readonly depthRect = new THREE.Vector4(0, 0, 1, 1);

  constructor(mat: THREE.MeshStandardMaterial, lowEnd: boolean) {
    const sizes: Array<[number, number, number]> = lowEnd
      ? [[840, 120, 70], [2100, 84, 200], [5400, 90, 600]]
      : [[840, 140, 60], [2300, 115, 200], [6000, 120, 600]];
    sizes.forEach(([half, cells, snap], level) => {
      const n = cells + 1;
      const geo = new THREE.PlaneGeometry(half * 2, half * 2, cells, cells);
      geo.rotateX(-Math.PI / 2);
      geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * n * 3), 3));
      let hole: Ring['hole'] = null;
      const m = mat.clone();
      groundShader(m, `ground${level}`);
      if (level > 0) {
        m.bumpMap = null;
        hole = { value: new THREE.Vector4(0, 0, 0, 0) };
        const uniform = hole;
        const base = m.onBeforeCompile;
        m.onBeforeCompile = (sh, gl) => {
          base.call(m, sh, gl);
          sh.uniforms.uHole = uniform;
          sh.vertexShader = sh.vertexShader
            .replace('#include <common>', '#include <common>\nvarying vec2 vGroundXZ;')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGroundXZ = (modelMatrix * vec4(position, 1.0)).xz;');
          sh.fragmentShader = sh.fragmentShader
            .replace('#include <common>', '#include <common>\nvarying vec2 vGroundXZ;\nuniform vec4 uHole;')
            .replace('void main() {', 'void main() {\nif (max(abs(vGroundXZ.x - uHole.x), abs(vGroundXZ.y - uHole.y)) < uHole.z) discard;');
        };
        m.customProgramCacheKey = () => `ring${level}`;
      }
      const mesh = new THREE.Mesh(geo, m);
      mesh.receiveShadow = level === 0;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      this.rings.push({
        mesh, n, spacing: (half * 2) / cells, half, snap,
        heights: new Float32Array(n * n), colors: new Float32Array(n * n * 3), nextH: new Float32Array(n * n), nextC: new Float32Array(n * n * 3),
        cx: 1e9, cz: 1e9, job: null, hole,
      });
    });
    const n = this.rings[0].n;
    this.depthMap = new THREE.DataTexture(new Uint16Array(n * n * 2), n, n, THREE.RGFormat, THREE.HalfFloatType);
    this.depthMap.minFilter = this.depthMap.magFilter = THREE.LinearFilter;
  }

  /** All the ground around a place, a few rows at a time. */
  *steps(x: number, z: number): Generator<void> {
    for (const r of this.rings) {
      const cx = Math.round(x / r.snap) * r.snap;
      const cz = Math.round(z / r.snap) * r.snap;
      if (cx === r.cx && cz === r.cz && !r.job) continue;
      const job = { cx, cz, row: 0 };
      r.job = job;
      while (job.row < r.n) {
        this.fillRow(r, cx, cz, job.row++);
        if (job.row % 3 === 0) yield;
        if (r.job !== job) break; // the running game got here first
      }
      while (r.job === job && job.row < r.n * 2) {
        this.shapeRow(r, job.row++ - r.n);
        if (job.row % 12 === 0) yield;
      }
      if (r.job !== job) continue;
      this.finish(r);
      yield;
    }
  }

  update(x: number, z: number, force = false) {
    const t0 = performance.now();
    for (const r of this.rings) {
      const cx = Math.round(x / r.snap) * r.snap;
      const cz = Math.round(z / r.snap) * r.snap;
      const lost = Math.max(Math.abs(x - r.cx), Math.abs(z - r.cz)) > r.half * 0.5;
      if (!r.job && Math.max(Math.abs(x - r.cx), Math.abs(z - r.cz)) > r.snap * 0.75) r.job = { cx, cz, row: 0 };
      if (!r.job) continue;
      if ((force || lost) && Math.max(Math.abs(r.job.cx - cx), Math.abs(r.job.cz - cz)) > 0) r.job = { cx, cz, row: 0 };
      while (r.job.row < r.n) {
        this.fillRow(r, r.job.cx, r.job.cz, r.job.row++);
        if (!force && !lost && performance.now() - t0 > 2.4) return;
      }
      // the new shape is written behind the scenes too, and only shown (uploaded) once complete
      while (r.job.row < r.n * 2) {
        this.shapeRow(r, r.job.row++ - r.n);
        if (!force && !lost && performance.now() - t0 > 2.4) return;
      }
      this.finish(r);
      if (!force && !lost) return;
    }
  }

  private fillRow(r: Ring, cx: number, cz: number, row: number) {
    const wz = cz - r.half + row * r.spacing;
    // rings move by whole grid steps, so most of the ground is already known
    const dc = Math.round((cx - r.cx) / r.spacing);
    const oldRow = row + Math.round((cz - r.cz) / r.spacing);
    const known = Math.abs(dc) < r.n && oldRow >= 0 && oldRow < r.n;
    for (let c = 0; c < r.n; c++) {
      const i = row * r.n + c;
      if (known && c + dc >= 0 && c + dc < r.n) {
        const o = oldRow * r.n + c + dc;
        r.nextH[i] = r.heights[o];
        r.nextC[i * 3] = r.colors[o * 3];
        r.nextC[i * 3 + 1] = r.colors[o * 3 + 1];
        r.nextC[i * 3 + 2] = r.colors[o * 3 + 2];
        continue;
      }
      r.nextH[i] = sampleGround(cx - r.half + c * r.spacing, wz, r.spacing);
      r.nextC[i * 3] = tmpCol.r;
      r.nextC[i * 3 + 1] = tmpCol.g;
      r.nextC[i * 3 + 2] = tmpCol.b;
    }
  }

  /** One row of the new shape: positions, smooth normals, bare rock on cliffs, a skirt at the rim. */
  private shapeRow(r: Ring, j: number) {
    const { cx, cz } = r.job!;
    const { n, spacing, nextH: h, nextC: colors } = r;
    const geo = r.mesh.geometry;
    const pos = geo.attributes.position.array as Float32Array;
    const nor = geo.attributes.normal.array as Float32Array;
    const col = geo.attributes.color.array as Float32Array;
    const uv = geo.attributes.uv.array as Float32Array;
    const bx = Math.floor(cx / 1200) * 1200;
    const bz = Math.floor(cz / 1200) * 1200;
    {
      for (let i = 0; i < n; i++) {
        const k = j * n + i;
        const x0 = h[i > 0 ? k - 1 : k];
        const x1 = h[i < n - 1 ? k + 1 : k];
        const z0 = h[j > 0 ? k - n : k];
        const z1 = h[j < n - 1 ? k + n : k];
        const sx = (x0 - x1) / (spacing * (i > 0 && i < n - 1 ? 2 : 1));
        const sz = (z0 - z1) / (spacing * (j > 0 && j < n - 1 ? 2 : 1));
        const l = Math.hypot(sx, 1, sz);
        nor[k * 3] = sx / l;
        nor[k * 3 + 1] = 1 / l;
        nor[k * 3 + 2] = sz / l;
        const rim = i === 0 || j === 0 || i === n - 1 || j === n - 1;
        pos[k * 3 + 1] = h[k] - (rim ? 14 : 0);
        const wx = cx - r.half + i * spacing;
        const wz = cz - r.half + j * spacing;
        uv[k * 2] = (wx - bx) / 1200;
        uv[k * 2 + 1] = (wz - bz) / 1200;
        // steep ground sheds its soil
        const steep = Math.min(1, Math.max(0, (Math.hypot(sx, sz) - 0.62) / 0.5)) * (h[k] > 2 ? 0.75 : 0);
        const warm = Math.max(0, Math.min(1, (colors[k * 3] - colors[k * 3 + 2]) * 1.6));
        const m = 1 - steep;
        const micro = 1 + Math.sin(wx * 0.08) * Math.cos(wz * 0.08) * 0.038;
        const red = colors[k * 3] > 1 ? 0 : steep;
        col[k * 3] = colors[k * 3] * (1 - red) * micro + (colRock.r + warm * 0.12) * red;
        col[k * 3 + 1] = colors[k * 3 + 1] * (red ? m : 1) * micro + colRock.g * red;
        col[k * 3 + 2] = colors[k * 3 + 2] * (red ? m : 1) * micro + (colRock.b - warm * 0.06) * red;
      }
    }
    if (r === this.rings[0]) {
      const data = this.depthMap.image.data as unknown as Uint16Array;
      for (let i = 0; i < n; i++) {
        const k = j * n + i;
        data[k * 2] = THREE.DataUtils.toHalfFloat(Math.max(-60, Math.min(400, h[k])));
        const open = h[k] < 0.2 ? 1 - Math.min(1, continentFactorAt(cx - r.half + i * spacing, cz - r.half + j * spacing) * 1.4) : 0;
        data[k * 2 + 1] = THREE.DataUtils.toHalfFloat(Math.max(0, open));
      }
    }
  }

  /** Show the finished shape. */
  private finish(r: Ring) {
    const { cx, cz } = r.job!;
    const geo = r.mesh.geometry;
    [r.heights, r.nextH] = [r.nextH, r.heights];
    [r.colors, r.nextC] = [r.nextC, r.colors];
    for (const a of ['position', 'normal', 'color', 'uv']) geo.attributes[a].needsUpdate = true;
    r.mesh.position.set(cx, 0, cz);
    r.cx = cx;
    r.cz = cz;
    r.job = null;
    const outer = this.rings[this.rings.indexOf(r) + 1];
    if (outer?.hole) outer.hole.value.set(cx, cz, r.half - r.spacing * 1.05, 0);
    if (r === this.rings[0]) {
      this.depthMap.needsUpdate = true;
      this.depthRect.set(cx - r.half, cz - r.half, r.half * 2, 0);
    }
  }
}
