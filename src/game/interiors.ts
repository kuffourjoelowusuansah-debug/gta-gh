import * as THREE from 'three';
import { Kit } from './architecture';
import type { CityCulture } from './earthGeo';
import { createCharacterMesh, type CharacterRig, type InteriorStage } from './models';
import { randomPerson } from './people';
import type { WorldTextureSet } from './textures';

/** Furnished rooms behind the doors of ordinary homes, flats, offices, shops, warehouses and places of worship. */

export type RoomKind = 'home' | 'apartment' | 'office' | 'store' | 'depot' | 'prayer';
export const isRoomKind = (s: string): s is RoomKind => s === 'home' || s === 'apartment' || s === 'office' || s === 'store' || s === 'depot' || s === 'prayer';

let solidMat: THREE.MeshStandardMaterial | null = null;
let shinyMat: THREE.MeshStandardMaterial | null = null;
let glowMat: THREE.MeshBasicMaterial | null = null;

const WOOD = 0x8a5f3c;
const DARKWOOD = 0x4a3222;
const WHITE = 0xf2efe8;
const STEEL = 0xb4bac0;

export function createRoomStage(kind: RoomKind, culture: CityCulture, seed: number, textures: WorldTextureSet): InteriorStage {
  solidMat ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  shinyMat ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0.35 });
  glowMat ??= new THREE.MeshBasicMaterial({ vertexColors: true });

  const group = new THREE.Group();
  const k = new Kit(); // furniture and joinery
  const m = new Kit(); // metal, glass, glazed tiles
  const glow = new Kit(); // lamps, screens, daylight
  const obstacles: NonNullable<InteriorStage['obstacles']> = [];
  const rnd = (i: number) => {
    const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
    return v - Math.floor(v);
  };
  const pick = <T,>(i: number, arr: T[]) => arr[Math.floor(rnd(i) * arr.length) % arr.length];
  /** Something you cannot walk through. */
  const block = (x: number, z: number, w: number, d: number) => obstacles.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });

  const size: Record<RoomKind, [number, number, number]> = { home: [8, 6.4, 3.3], apartment: [7.6, 6, 3], office: [11, 9, 3.6], store: [9.5, 8, 3.8], depot: [13, 11, 7], prayer: [10, 11, 7.5] };
  const [HW, HD, H] = size[kind];
  const wall =
    kind === 'office' ? pick(1, [0xe8eaec, 0xdfe5e8, 0xe9e4da]) : kind === 'store' ? pick(1, [0xf3f1ea, 0xe6efe9, 0xf4ead8]) : kind === 'depot' ? 0x9aa0a2 : kind === 'prayer' ? 0xefe4cc : pick(1, [0xeadfcb, 0xd8e0d2, 0xe9d5c0, 0xd5dfe6, 0xefe9dd, 0xe6cfc6]);

  // ---- the shell
  const floorTex = (kind === 'home' || kind === 'apartment' || kind === 'prayer' ? textures.woodDeckMap : textures.sidewalkMap).clone();
  floorTex.repeat.set(HW / 2, HD / 2);
  floorTex.needsUpdate = true;
  const floorCol = kind === 'depot' ? 0x8d8f8e : kind === 'office' ? 0x7f8a94 : kind === 'store' ? 0xf0ece2 : pick(2, [0xe0c39c, 0xc79a6c, 0xf0dcbe]);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, HD * 2), new THREE.MeshStandardMaterial({ map: floorTex, color: floorCol, roughness: kind === 'store' ? 0.35 : 0.7 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);
  k.box(0, H, 0, HW * 2, 0.2, HD * 2, kind === 'depot' ? 0x5f6566 : 0xf6f4ee);
  k.box(0, 0, -HD - 0.1, HW * 2, H, 0.2, wall);
  k.box(-HW - 0.1, 0, 0, 0.2, H, HD * 2, wall);
  k.box(HW + 0.1, 0, 0, 0.2, H, HD * 2, wall);
  k.box(-HW / 2 - 0.45, 0, HD + 0.1, HW - 0.9, H, 0.2, wall);
  k.box(HW / 2 + 0.45, 0, HD + 0.1, HW - 0.9, H, 0.2, wall);
  k.box(0, 2.4, HD + 0.1, 1.8, H - 2.4, 0.2, wall);
  // skirting
  const skirt = kind === 'depot' ? 0x6b7072 : 0xfbfaf6;
  for (const s of [-1, 1]) {
    k.box(s * (HW - 0.03), 0, 0, 0.06, 0.14, HD * 2, skirt);
    k.box(0, 0, -HD + 0.03, HW * 2, 0.14, 0.06, skirt);
  }
  // front door
  k.box(0, 0, HD + 0.04, 1.5, 2.3, 0.1, kind === 'office' || kind === 'store' ? 0x3a4650 : pick(3, [0x6b3f24, 0x35524a, 0x7a2a22]));
  k.box(-0.85, 0, HD - 0.02, 0.2, 2.45, 0.16, WHITE).box(0.85, 0, HD - 0.02, 0.2, 2.45, 0.16, WHITE).box(0, 2.3, HD - 0.02, 1.9, 0.18, 0.16, WHITE);
  m.box(0.55, 1.05, HD - 0.05, 0.08, 0.08, 0.12, 0xd4a72c);
  k.box(0, 0.005, HD - 1.05, 1.7, 0.03, 1, 0x5a4a3a);
  glow.box(0, 2.6, HD - 0.03, 0.7, 0.24, 0.05, 0x2fa866);

  const windowAt = (side: 'back' | 'left' | 'right' | 'front', a: number, w: number, y: number, h: number, curtain: number | null) => {
    const put = (kit: Kit, off: number, yy: number, ww: number, hh: number, out: number, t: number, c: number) => {
      if (side === 'back') kit.box(a + off, yy, -HD + out, ww, hh, t, c);
      else if (side === 'front') kit.box(a + off, yy, HD - out, ww, hh, t, c);
      else if (side === 'left') kit.box(-HW + out, yy, a + off, t, hh, ww, c);
      else kit.box(HW - out, yy, a + off, t, hh, ww, c);
    };
    put(k, 0, y - 0.1, w + 0.2, h + 0.2, 0.03, 0.06, WHITE);
    put(glow, 0, y, w, h * 0.62, 0.06, 0.04, 0xbfd3df);
    put(glow, 0, y + h * 0.62, w, h * 0.38, 0.06, 0.04, 0xdbe9f1);
    put(k, 0, y, 0.07, h, 0.1, 0.04, WHITE);
    put(k, 0, y - 0.16, w + 0.4, 0.08, 0.14, 0.26, WHITE);
    if (curtain !== null) {
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) put(k, s * (w / 2 + 0.3 - i * 0.13), 0.25, 0.12, y + h, 0.16 + (i % 2) * 0.05, 0.08, i % 2 ? curtain : new THREE.Color(curtain).multiplyScalar(0.88).getHex());
      put(m, 0, y + h + 0.26, w + 1, 0.05, 0.18, 0.05, 0x3f3f46);
    }
  };
  const ceilingLight = (x: number, z: number, long = false) => {
    if (long) glow.box(x, H - 0.06, z, 1.4, 0.06, 0.5, 0xfffdf4);
    else {
      m.cyl(x, H - 0.7, z, 0.015, 0.7, 0x3f3f46, 0.015, 5);
      glow.cyl(x, H - 0.98, z, 0.3, 0.28, 0xffeec2, 0.16, 14);
    }
  };
  const plant = (x: number, z: number, s = 1) => {
    k.cyl(x, 0, z, 0.22 * s, 0.42 * s, 0xc4714a, 0.28 * s, 12);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      const r = 0.12 + (i % 3) * 0.11;
      k.cyl(x + Math.cos(a) * r * s, 0.4 * s, z + Math.sin(a) * r * s, 0.03, (0.65 + (i % 4) * 0.2) * s, i % 2 ? 0x3f7a45 : 0x2f6238, 0.13 * s, 5);
    }
    block(x, z, 0.5, 0.5);
  };
  const picture = (side: 'back' | 'left' | 'right', a: number, w: number, h: number, i: number) => {
    const cols = [0x2f5d73, 0xc8743c, 0xd9b25f, 0x5f7a4a, 0xa8443a, 0xe6ddc8];
    const put = (kit: Kit, off: number, yy: number, ww: number, hh: number, out: number, c: number) => {
      if (side === 'back') kit.box(a + off, yy, -HD + out, ww, hh, 0.04, c);
      else kit.box(side === 'left' ? -HW + out : HW - out, yy, a + off, 0.04, hh, ww, c);
    };
    put(k, 0, 1.45, w + 0.12, h + 0.12, 0.03, 0x2a2420);
    put(k, 0, 1.51, w, h, 0.05, 0xf4efe2);
    put(k, 0, 1.55, w * 0.86, h * 0.4, 0.065, cols[i % 6]);
    put(k, w * 0.12, 1.55 + h * 0.4, w * 0.5, h * 0.24, 0.065, cols[(i + 2) % 6]);
  };
  const chair = (x: number, z: number, face: number, col: number) => {
    // face: 0 = +z, 1 = +x, 2 = -z, 3 = -x (where the sitter looks)
    const bx = [0, -1, 0, 1][face];
    const bz = [-1, 0, 1, 0][face];
    k.box(x, 0.44, z, 0.46, 0.07, 0.46, col);
    k.box(x + bx * 0.21, 0.5, z + bz * 0.21, bx ? 0.05 : 0.46, 0.5, bz ? 0.05 : 0.46, col);
    for (const sx of [-0.19, 0.19]) for (const sz of [-0.19, 0.19]) k.box(x + sx, 0, z + sz, 0.05, 0.44, 0.05, DARKWOOD);
  };
  const table = (x: number, z: number, w: number, d: number, h: number, col: number, solid = true) => {
    k.box(x, h - 0.06, z, w, 0.06, d, col);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(x + sx * (w / 2 - 0.08), 0, z + sz * (d / 2 - 0.08), 0.07, h - 0.06, 0.07, col);
    if (solid) block(x, z, w, d);
  };
  const sofa = (x: number, z: number, w: number, face: 1 | -1 | 0, col: number) => {
    // face +1/-1: looks along +x/-x; 0: looks along +z
    const dk = new THREE.Color(col).multiplyScalar(0.82).getHex();
    if (face === 0) {
      k.box(x, 0.08, z, w, 0.34, 0.95, dk).box(x, 0.42, z + 0.08, w - 0.4, 0.14, 0.74, col).box(x, 0.4, z - 0.38, w, 0.52, 0.22, col);
      for (const s of [-1, 1]) k.box(x + s * (w / 2 - 0.1), 0.3, z, 0.22, 0.34, 0.95, dk).box(x + s * (w / 4 - 0.05), 0.55, z - 0.2, 0.5, 0.4, 0.16, pick(20 + s, [0xd9b25f, 0xc8743c, 0xe6ddc8]));
      block(x, z, w, 0.95);
    } else {
      k.box(x, 0.08, z, 0.95, 0.34, w, dk).box(x + face * 0.08, 0.42, z, 0.74, 0.14, w - 0.4, col).box(x - face * 0.38, 0.4, z, 0.22, 0.52, w, col);
      for (const s of [-1, 1]) k.box(x, 0.3, z + s * (w / 2 - 0.1), 0.95, 0.34, 0.22, dk).box(x - face * 0.2, 0.55, z + s * (w / 4 - 0.05), 0.16, 0.4, 0.5, pick(20 + s, [0xd9b25f, 0xc8743c, 0xe6ddc8]));
      block(x, z, 0.95, w);
    }
  };
  const shelfUnit = (x: number, z: number, w: number, h: number, i: number) => {
    k.box(x, 0, z, w, h, 0.05, DARKWOOD);
    for (const s of [-1, 1]) k.box(x + s * (w / 2 - 0.03), 0, z + 0.17, 0.06, h, 0.34, WOOD);
    const spines = [0x8c3b2e, 0x2f4f6a, 0x4f6a42, 0xc79a4a, 0xe6ddc8, 0x3b3340];
    for (let y = 0; y < h; y += 0.42) {
      k.box(x, y, z + 0.17, w, 0.04, 0.34, WOOD);
      if (y + 0.4 > h) break;
      let bx = x - w / 2 + 0.1;
      let q = i;
      while (bx < x + w / 2 - 0.16) {
        const bw = 0.05 + rnd(q + y * 7) * 0.05;
        if (rnd(q * 3 + y) > 0.16) k.box(bx + bw / 2, y + 0.04, z + 0.17, bw * 0.92, 0.22 + rnd(q + 9) * 0.12, 0.22, spines[Math.floor(rnd(q * 5 + y) * 6)]);
        bx += bw;
        q++;
      }
    }
    block(x, z + 0.17, w, 0.36);
  };
  const ring = (x: number, z: number, col: number) => {
    const r = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.62, 28), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.75, depthWrite: false }));
    r.rotation.x = -Math.PI / 2;
    r.position.set(x, 0.03, z);
    group.add(r);
  };

  let counterX = 0;
  let counterZ = 0;
  let eatSpotX: number | undefined;
  let eatSpotZ: number | undefined;
  let relaxSpotX: number | undefined;
  let relaxSpotZ: number | undefined;
  let host: [number, number, number] = [0, 0, 0];
  const others: Array<[number, number, number]> = [];

  if (kind === 'home' || kind === 'apartment') {
    const cloth = pick(5, [0x5f7466, 0x8a5a4a, 0x54667a, 0xb08a5a, 0x6b5a72]);
    const curtain = pick(6, [0xd9c9a8, 0x7a8f86, 0xb5654a, 0xe6ddc8]);
    // bedroom on the right, behind a part wall
    const px = HW * 0.24;
    k.box(px, 0, -HD + 1.9, 0.16, H, 3.8, wall);
    block(px, -HD + 1.9, 0.16, 3.8);
    k.box(px, 2.2, -HD + 4.4, 0.16, H - 2.2, 1.2, wall);
    // living room, left front
    k.box(-HW * 0.5, 0.01, 1.3, 3.8, 0.02, 2.8, pick(7, [0x8c3b2e, 0x2f4f6a, 0xc8b48a, 0x4f6a5a]));
    k.box(-HW * 0.5, 0.015, 1.3, 3.3, 0.022, 2.3, pick(8, [0xe0cfa8, 0xb5754a, 0xd8d2c4]));
    if (culture === 'middle-east' || culture === 'north-africa') {
      // low majlis seating round the walls
      for (const [x, z, w, d] of [
        [-HW + 0.5, 1.3, 0.9, 4],
        [-HW * 0.5, 3.6, 3.4, 0.9],
      ]) {
        k.box(x, 0, z, w, 0.3, d, 0x8c3b2e).box(x, 0.3, z, w * 0.96, 0.08, d * 0.96, 0xd9b25f);
        block(x, z, w, d);
      }
      for (let i = 0; i < 4; i++) k.box(-HW + 0.18, 0.36, -0.3 + i * 1.05, 0.22, 0.42, 0.7, i % 2 ? 0x2f4f6a : 0xc8743c);
      relaxSpotX = -HW + 1.7;
    } else {
      sofa(-HW + 0.75, 1.3, 2.5, 1, cloth);
      relaxSpotX = -HW + 2;
    }
    relaxSpotZ = 1.3;
    table(-HW * 0.5 + 0.2, 1.3, 0.9, 0.6, culture === 'east-asia' ? 0.3 : 0.42, WOOD);
    k.box(-HW * 0.5 + 0.3, 0.42, 1.3, 0.3, 0.03, 0.22, 0xe6ddc8);
    // television against the part of the wall facing the sofa
    const tv = -1.25;
    k.box(tv, 0, 1.3, 0.42, 0.5, 1.9, DARKWOOD);
    m.box(tv + 0.04, 0.62, 1.3, 0.07, 0.78, 1.4, 0x111418);
    glow.box(tv, 0.66, 1.3, 0.02, 0.7, 1.32, 0x35627e);
    k.box(tv, 0.5, 1.3, 0.1, 0.12, 0.4, 0x111418);
    block(tv, 1.3, 0.42, 1.9);
    // kitchen along the back wall, left
    const kx0 = -HW + 0.1;
    const kw = HW + px - 0.3;
    const unit = pick(9, [0xe9e6de, 0x5f7466, 0x7d8b95, 0xc9a77a]);
    const run = kw - 1.1;
    k.box(kx0 + run / 2, 0, -HD + 0.32, run, 0.86, 0.62, unit);
    m.box(kx0 + run / 2, 0.86, -HD + 0.33, run, 0.05, 0.66, 0x4b4f55);
    k.box(kx0 + run / 2, 1.55, -HD + 0.18, run, 0.75, 0.36, unit);
    m.box(kx0 + run / 2, 0.91, -HD + 0.02, run, 0.62, 0.02, 0xdfe6e6);
    for (let i = 1; i < run / 0.6; i++) k.box(kx0 + i * 0.6, 0.1, -HD + 0.635, 0.02, 0.74, 0.01, 0x55524c).box(kx0 + i * 0.6, 1.57, -HD + 0.365, 0.02, 0.7, 0.01, 0x55524c);
    m.box(kx0 + 1.2, 0.9, -HD + 0.33, 0.6, 0.03, 0.42, STEEL).cyl(kx0 + 1.2, 0.92, -HD + 0.12, 0.02, 0.3, STEEL, 0.02, 6).box(kx0 + 1.2, 1.2, -HD + 0.2, 0.03, 0.03, 0.2, STEEL);
    m.box(kx0 + 2.6, 0.02, -HD + 0.34, 0.62, 0.86, 0.64, 0x2b2f34).box(kx0 + 2.6, 0.2, -HD + 0.67, 0.5, 0.4, 0.02, 0x101316);
    for (const a of [-0.15, 0.15]) for (const c of [-0.14, 0.14]) m.cyl(kx0 + 2.6 + a, 0.91, -HD + 0.34 + c, 0.09, 0.015, 0x15181b, 0.09, 12);
    m.cyl(kx0 + 2.45, 0.93, -HD + 0.2, 0.12, 0.16, 0xa8443a, 0.12, 14);
    m.box(kx0 + kw - 0.55, 0, -HD + 0.38, 0.8, 1.85, 0.72, pick(10, [0xd9dcdf, 0xf0f0ec, 0x8d9499])).box(kx0 + kw - 0.88, 0.8, -HD + 0.76, 0.04, 0.8, 0.04, 0x55595e);
    block(kx0 + kw / 2, -HD + 0.36, kw, 0.74);
    eatSpotX = kx0 + 1.9;
    eatSpotZ = -HD + 1.5;
    // dining table
    const tx = -HW * 0.42;
    const tz = -HD + 3.05;
    table(tx, tz, 1.5, 0.85, 0.76, WOOD);
    for (const s of [-0.4, 0.4]) {
      chair(tx + s, tz - 0.62, 0, WOOD);
      chair(tx + s, tz + 0.62, 2, WOOD);
      m.cyl(tx + s, 0.76, tz - 0.2, 0.13, 0.02, WHITE, 0.13, 14).cyl(tx + s, 0.76, tz + 0.2, 0.13, 0.02, WHITE, 0.13, 14);
    }
    m.cyl(tx, 0.76, tz, 0.16, 0.09, 0xd8c8a4, 0.2, 14);
    for (const [a, c] of [[0, 0xc8443a], [2, 0xd9a83a], [4, 0x7a9a4a]]) k.cyl(tx + Math.cos(a) * 0.07, 0.82, tz + Math.sin(a) * 0.07, 0.05, 0.08, c, 0.04, 8);
    // bed, bedside table, wardrobe
    const bx = HW - 1.15;
    k.box(bx, 0, -HD + 2, 2, 0.32, 2.1, DARKWOOD).box(bx, 0.32, -HD + 2, 1.9, 0.24, 2, WHITE).box(bx, 0.5, -HD + 2.35, 1.96, 0.1, 1.35, cloth);
    k.box(HW - 0.08, 0.2, -HD + 2, 0.1, 1, 2.1, DARKWOOD);
    for (const s of [-0.5, 0.5]) k.box(HW - 0.45, 0.56, -HD + 2 + s, 0.4, 0.13, 0.7, 0xfbfaf6);
    block(bx, -HD + 2, 2, 2.1);
    k.box(HW - 0.35, 0, -HD + 0.55, 0.45, 0.5, 0.45, WOOD);
    m.cyl(HW - 0.35, 0.5, -HD + 0.55, 0.05, 0.25, 0xb08a5a, 0.04, 8);
    glow.cyl(HW - 0.35, 0.72, -HD + 0.55, 0.16, 0.2, 0xffe6b0, 0.1, 12);
    block(HW - 0.35, -HD + 0.55, 0.45, 0.45);
    // chest of drawers: valuables
    const cx = px + 0.4;
    const cz = -HD + 1.5;
    k.box(cx, 0, cz, 0.5, 0.95, 1.3, WOOD);
    for (let i = 0; i < 3; i++) k.box(cx + 0.255, 0.08 + i * 0.29, cz, 0.02, 0.25, 1.18, 0xa3764e);
    m.box(cx, 0.95, cz + 0.2, 0.2, 0.14, 0.3, 0xd4a72c);
    block(cx, cz, 0.5, 1.3);
    counterX = cx + 1;
    counterZ = cz;
    shelfUnit(HW * 0.66, HD * 0.02, 1.8, 2.1, 30);
    plant(HW - 0.6, HD - 0.7, 1.15);
    plant(-HW + 0.5, HD - 0.6, 0.9);
    windowAt('left', 1.4, 2, 0.95, 1.35, curtain);
    windowAt('right', -HD + 3.9, 1.3, 1, 1.25, curtain);
    windowAt('front', HW * 0.55, 1.8, 0.95, 1.35, curtain);
    windowAt('front', -HW * 0.55, 1.8, 0.95, 1.35, curtain);
    if (kind === 'apartment') windowAt('right', 2, 2.4, 0.8, 1.6, curtain);
    picture('left', -1.4, 0.8, 0.6, Math.floor(rnd(11) * 6));
    picture('right', 0.3, 0.7, 0.9, Math.floor(rnd(12) * 6));
    ceilingLight(-HW * 0.45, 1.3);
    ceilingLight(tx, tz);
    ceilingLight(HW * 0.62, -HD + 3);
    host = [eatSpotX + 1.5, -HD + 1.25, 0.3];
    if (rnd(14) > 0.45) others.push([HW * 0.45, 2.3, -1.9]);
    ring(relaxSpotX, relaxSpotZ, 0x5fa8d3);
    ring(eatSpotX, eatSpotZ, 0x5fbf7f);
    ring(counterX, counterZ, 0xe0b040);
  } else if (kind === 'office') {
    // open-plan desks either side of an aisle
    for (const sx of [-1, 1]) {
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 2; c++) {
          const x = sx * (3.4 + c * 3.3);
          const z = -1.2 + r * 2.4;
          if (sx > 0 && r === 2) continue; // waiting area
          table(x, z, 1.9, 0.85, 0.74, 0xe2ddd2);
          k.box(x, 0.74, z - 0.42, 1.9, 0.5, 0.05, 0x7d94a3);
          m.box(x, 0.86, z - 0.2, 0.78, 0.46, 0.05, 0x1b1f24).cyl(x, 0.74, z - 0.2, 0.12, 0.13, 0x2b2f34, 0.04, 10);
          glow.box(x, 0.89, z - 0.17, 0.72, 0.4, 0.02, (r + c) % 2 ? 0x9cc4dd : 0xe8eef0);
          k.box(x, 0.745, z + 0.12, 0.5, 0.02, 0.17, 0x33383d).box(x + 0.62, 0.745, z + 0.05, 0.24, 0.05, 0.32, WHITE);
          m.cyl(x - 0.65, 0.74, z + 0.1, 0.045, 0.1, 0xa8443a, 0.05, 10);
          // swivel chair
          k.box(x, 0.45, z + 0.85, 0.5, 0.09, 0.5, 0x2f3d4a).box(x, 0.6, z + 1.1, 0.46, 0.6, 0.07, 0x2f3d4a);
          m.cyl(x, 0.08, z + 0.85, 0.04, 0.38, 0x55595e, 0.04, 8).box(x, 0.04, z + 0.85, 0.6, 0.05, 0.07, 0x55595e).box(x, 0.04, z + 0.85, 0.07, 0.05, 0.6, 0x55595e);
          k.box(x - 0.75, 0, z + 0.1, 0.38, 0.6, 0.5, 0xb9bec2);
        }
      }
    }
    // glass meeting room at the back
    const gz = -HD + 3.6;
    m.box(-HW / 2 - 1.2, 0, gz, HW - 2.4, 0.1, 0.1, 0x3f4a54).box(-HW / 2 - 1.2, 2.7, gz, HW - 2.4, 0.1, 0.1, 0x3f4a54);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(HW - 2.4, 2.6, 0.04), new THREE.MeshStandardMaterial({ color: 0xbfd6df, transparent: true, opacity: 0.25, roughness: 0.05, metalness: 0.2 }));
    pane.position.set(-HW / 2 - 1.2, 1.4, gz);
    group.add(pane);
    block(-HW / 2 - 1.2, gz, HW - 2.4, 0.2);
    table(-HW / 2 - 1, -HD + 1.8, 4, 1.2, 0.75, DARKWOOD);
    for (let i = 0; i < 4; i++) {
      chair(-HW / 2 - 2.5 + i, -HD + 0.85, 0, 0x2f3d4a);
      chair(-HW / 2 - 2.5 + i, -HD + 2.75, 2, 0x2f3d4a);
    }
    m.box(-HW + 0.06, 1.1, -HD + 1.8, 0.06, 1.1, 1.9, 0x15181b);
    glow.box(-HW + 0.1, 1.15, -HD + 1.8, 0.02, 1, 1.8, 0x2f6b8a);
    // manager's safe and filing cabinets, back right
    m.box(HW - 1, 0, -HD + 0.6, 1.1, 1.2, 0.9, 0x4b555e).box(HW - 1, 0.15, -HD + 1.07, 0.9, 0.9, 0.04, 0x5d6872).cyl(HW - 1, 0.55, -HD + 1.1, 0.13, 0.04, 0xd4a72c, 0.13, 14);
    block(HW - 1, -HD + 0.6, 1.1, 0.95);
    for (let i = 0; i < 4; i++) {
      k.box(HW - 2.2 - i * 0.56, 0, -HD + 0.35, 0.5, 1.35, 0.6, 0x8d979f);
      for (let q = 0; q < 4; q++) m.box(HW - 2.2 - i * 0.56, 0.2 + q * 0.33, -HD + 0.66, 0.18, 0.03, 0.03, 0x3f3f46);
    }
    block(HW - 3.04, -HD + 0.35, 2.24, 0.65);
    counterX = HW - 1;
    counterZ = -HD + 2;
    // coffee corner
    k.box(2.6, 0, -HD + 0.36, 2, 0.95, 0.62, WOOD);
    m.box(2.2, 0.95, -HD + 0.34, 0.42, 0.5, 0.42, 0x23272b).box(3, 0.95, -HD + 0.34, 0.5, 0.3, 0.36, STEEL);
    for (let i = 0; i < 4; i++) m.cyl(2.55 + i * 0.1, 0.95, -HD + 0.5, 0.035, 0.09, WHITE, 0.045, 8);
    block(2.6, -HD + 0.36, 2, 0.66);
    eatSpotX = 2.6;
    eatSpotZ = -HD + 1.5;
    // waiting area
    k.box(6, 0.01, HD - 2.4, 4.4, 0.02, 3, 0x54667a);
    sofa(6, HD - 3.2, 2.4, 0, 0xb08a5a);
    table(6, HD - 1.9, 1.1, 0.6, 0.4, WOOD);
    relaxSpotX = 6;
    relaxSpotZ = HD - 1.1;
    plant(HW - 0.7, HD - 0.8, 1.4);
    plant(-HW + 0.7, HD - 0.8, 1.4);
    plant(1.2, -HD + 0.6, 1.2);
    // reception
    k.box(-2.7, 0, HD - 2.4, 0.7, 1.05, 2.6, WOOD).box(-2.6, 1.05, HD - 2.4, 0.95, 0.06, 2.8, WHITE);
    block(-2.7, HD - 2.4, 0.9, 2.8);
    host = [-3.8, HD - 2.4, 1.5];
    others.push([3.4, 0.0, Math.PI], [-6.7, 2.4, Math.PI], [-HW / 2 - 1, -HD + 3.1, Math.PI]);
    for (let i = 0; i < 4; i++) {
      windowAt('left', -2 + i * 2.6 - 1, 2.2, 0.8, 2.1, null);
      windowAt('right', -2 + i * 2.6 - 1, 2.2, 0.8, 2.1, null);
    }
    for (let x = -2; x <= 2; x++) for (let z = -1; z <= 2; z++) ceilingLight(x * 4, z * 3.2 - 0.6, true);
    ring(counterX, counterZ, 0xe0b040);
    ring(eatSpotX, eatSpotZ, 0x5fbf7f);
    ring(relaxSpotX, relaxSpotZ, 0x5fa8d3);
  } else if (kind === 'store') {
    const goods = [0xc8443a, 0xd9a83a, 0x3f7a9a, 0x5f8a4a, 0xe6ddc8, 0x8a4a6a, 0xd97a3a, 0x3a4a6a];
    const stock = (x0: number, x1: number, y: number, z: number, i: number, tall: number) => {
      let x = x0;
      let q = i;
      while (x < x1 - 0.2) {
        const run = 0.5 + rnd(q) * 0.6;
        const col = goods[Math.floor(rnd(q + 3) * goods.length)];
        const iw = 0.14 + rnd(q + 5) * 0.12;
        const ih = tall * (0.55 + rnd(q + 6) * 0.4);
        const jar = rnd(q + 8) > 0.6;
        for (let e = 0; e + iw < run && x + e + iw < x1; e += iw + 0.02) {
          if (jar) m.cyl(x + e + iw / 2, y, z, iw * 0.45, ih, col, iw * 0.4, 7);
          else k.box(x + e + iw / 2, y, z, iw, ih, 0.24, col);
        }
        x += run;
        q++;
      }
    };
    // gondolas
    for (let r = 0; r < 3; r++) {
      const z = -4.6 + r * 2.9;
      const x = 1.2;
      const w = 8.6;
      k.box(x, 0, z, w, 0.16, 1.1, 0x5d6266).box(x, 0.16, z, w, 1.6, 0.06, 0xdfe0dc);
      for (const s of [-1, 1]) {
        for (let y = 0; y < 3; y++) {
          k.box(x, 0.16 + y * 0.55, z + s * 0.28, w, 0.04, 0.5, 0xf0efea);
          stock(x - w / 2 + 0.05, x + w / 2 - 0.05, 0.2 + y * 0.55, z + s * 0.32, r * 100 + y * 17 + s * 50, 0.42);
          k.box(x, 0.13 + y * 0.55, z + s * 0.54, w, 0.07, 0.02, 0xd9a83a);
        }
        k.box(x + (s * w) / 2, 0, z, 0.06, 1.78, 1.1, 0xc9ccc8);
      }
      block(x, z, w, 1.15);
    }
    // glass-door fridges along the back
    for (let i = 0; i < 7; i++) {
      const x = -HW + 1.2 + i * 2.55;
      m.box(x, 0, -HD + 0.45, 2.5, 2.3, 0.86, 0x33383d);
      glow.box(x, 0.2, -HD + 0.885, 2.3, 1.9, 0.02, 0xcfe3ea);
      for (let y = 0; y < 4; y++) stock(x - 1.1, x + 1.1, 0.25 + y * 0.46, -HD + 0.95, i * 31 + y * 11, 0.34);
      for (const s of [-1, 0, 1]) m.box(x + s * 1.2, 0.1, -HD + 1.1, 0.05, 2.1, 0.05, 0x6d757b);
    }
    block(0, -HD + 0.6, HW * 2, 1.2);
    // fresh produce crates by the window
    for (let i = 0; i < 4; i++) {
      const x = 3 + i * 1.35;
      k.box(x, 0, HD - 0.75, 1.25, 0.7, 0.9, WOOD);
      const c = [0xc8443a, 0xd97a3a, 0x5f8a4a, 0xe0c23a][i];
      for (let a = 0; a < 5; a++) for (let b = 0; b < 3; b++) m.cyl(x - 0.46 + a * 0.23, 0.7, HD - 1.02 + b * 0.25, 0.1, 0.13, c, 0.05, 7);
    }
    block(5, HD - 0.75, 5.4, 0.95);
    // till
    k.box(-HW + 2.6, 0, 3.2, 1, 1, 3, 0x3f5f6a).box(-HW + 2.6, 1, 3.2, 1.15, 0.05, 3.1, 0xd8d2c4);
    m.box(-HW + 2.5, 1.05, 2.4, 0.4, 0.26, 0.42, 0x2b2f34).box(-HW + 2.55, 1.32, 2.4, 0.05, 0.3, 0.4, 0x1b1f24);
    glow.box(-HW + 2.51, 1.35, 2.4, 0.02, 0.24, 0.34, 0x9cc4dd);
    m.box(-HW + 2.7, 1.05, 3.8, 0.5, 0.18, 0.5, STEEL);
    block(-HW + 2.6, 3.2, 1.1, 3.1);
    for (let y = 0; y < 5; y++) {
      k.box(-HW + 0.2, 0.6 + y * 0.5, 3.2, 0.36, 0.04, 4, 0xe9e6de);
      for (let i = 0; i < 12; i++) k.box(-HW + 0.22, 0.64 + y * 0.5, 1.4 + i * 0.33, 0.2, 0.3, 0.24, goods[(i * 3 + y) % 8]);
    }
    block(-HW + 0.25, 3.2, 0.5, 4);
    counterX = -HW + 4;
    counterZ = 3.2;
    host = [-HW + 1.35, 3.2, Math.PI / 2];
    others.push([4.5, -3.2, 1.6], [-5, -4, 0.8]);
    windowAt('front', 4.6, 5.4, 0.7, 2.2, null);
    windowAt('front', -4.6, 5.4, 0.7, 2.2, null);
    k.box(0, 2.9, -HD + 0.05, 9, 0.6, 0.06, 0x3f5f6a);
    for (let x = -2; x <= 2; x++) for (let z = -1; z <= 1; z++) ceilingLight(x * 3.4, z * 4.4, true);
    ring(counterX, counterZ, 0xe0b040);
  } else if (kind === 'depot') {
    for (let x = -HW; x <= HW + 0.1; x += HW / 3) for (const z of [-HD + 0.1, HD - 0.1]) m.box(x, 0, z, 0.3, H, 0.3, 0x5a6a72);
    for (let z = -HD; z <= HD; z += HD / 3) m.box(0, H - 0.5, z, HW * 2, 0.35, 0.25, 0x5a6a72);
    const cart = [0xb98f5e, 0xc9a06c, 0xa67f52];
    for (const sx of [-1, 1]) {
      for (const c of [0, 1]) {
        const x = sx * (4.8 + c * 5);
        const zMid = -1.6;
        const len = 13;
        for (let z = 0; z <= 4; z++) for (const e of [-0.6, 0.6]) m.box(x + e, 0, zMid - len / 2 + (len / 4) * z, 0.1, 4.7, 0.1, 0x2f5d8a);
        for (let y = 0; y < 3; y++) {
          for (const e of [-0.6, 0.6]) m.box(x + e, y * 1.7 + 0.1, zMid, 0.08, 0.14, len, 0xd97a3a);
          k.box(x, y * 1.7 + 0.2, zMid, 1.2, 0.05, len, 0x9a8a6a);
          for (let i = 0; i < 9; i++) {
            const q = i + y * 10 + c * 50 + sx * 7;
            if (rnd(q) < 0.15) continue;
            const bh = 0.6 + rnd(q + 1) * 0.6;
            const bz = zMid - len / 2 + 0.75 + i * 1.43;
            k.box(x, y * 1.7 + 0.25, bz, 1.05, bh, 1.15, cart[Math.floor(rnd(q + 2) * 3)]).box(x, y * 1.7 + 0.25 + bh, bz, 0.12, 0.008, 1.16, 0xe0d0a0);
          }
        }
        block(x, zMid, 1.35, len);
      }
    }
    // open crates, pallets, forklift
    const crate = (x: number, z: number, s: number) => {
      k.box(x, 0, z, s, s * 0.8, s, 0x7a5f3c);
      for (const e of [-1, 1]) k.box(x + e * s * 0.45, 0, z + s * 0.51, 0.1, s * 0.8, 0.04, 0x5a4530).box(x, s * (0.4 + e * 0.32), z + s * 0.51, s, 0.1, 0.04, 0x5a4530);
      block(x, z, s, s);
    };
    crate(-1.2, -HD + 1.2, 1.3);
    crate(0.4, -HD + 1.1, 1.1);
    crate(1.7, -HD + 1.2, 1.3);
    counterX = 0.4;
    counterZ = -HD + 2.8;
    const fx = 5.6;
    const fz = HD - 2.4;
    m.box(fx, 0.35, fz, 1.1, 0.75, 1.9, 0xe0a52a).box(fx, 1.1, fz - 0.5, 1, 0.5, 0.6, 0x2b2f34);
    for (const e of [-0.48, 0.48]) for (const q of [-0.6, 0.6]) m.box(fx + e, 1.1, fz + q, 0.07, 1.1, 0.07, 0x2b2f34);
    m.box(fx, 2.2, fz, 1.1, 0.07, 1.4, 0x2b2f34);
    for (const e of [-0.32, 0.32]) m.box(fx + e, 0.1, fz + 1.05, 0.1, 2.2, 0.12, 0x3f4a54).box(fx + e, 0.1, fz + 1.65, 0.12, 0.06, 1.1, 0x3f4a54);
    for (const e of [-0.56, 0.56]) for (const q of [-0.65, 0.65]) m.box(fx + e, 0, fz + q, 0.2, 0.55, 0.55, 0x15181b);
    block(fx, fz + 0.3, 1.3, 3);
    k.box(-5.6, 0, HD - 1.6, 2, 0.9, 0.8, 0x6d757b).box(-5.6, 0.9, HD - 1.6, 0.5, 0.34, 0.06, 0x1b1f24);
    block(-5.6, HD - 1.6, 2, 0.8);
    host = [-5.6, HD - 2.8, -0.2];
    others.push([2.4, 2.2, 2.4]);
    for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) ceilingLight(x * 7, z * 6, true);
    ring(counterX, counterZ, 0xe0b040);
  } else {
    // A calm hall of worship: carpet in rows, columns, a decorated niche at the far end
    const muslim = culture === 'middle-east' || culture === 'north-africa' || culture === 'south-asia' || culture === 'west-africa';
    const tone = muslim ? 0x2f6b5a : 0x9a2f2a;
    k.box(0, 0.01, 0, HW * 2 - 1.6, 0.02, HD * 2 - 4, tone);
    for (let z = -HD + 3.4; z < HD - 2.4; z += 1.3) k.box(0, 0.02, z, HW * 2 - 2, 0.02, 0.1, 0xd9b25f);
    for (const x of [-HW + 2.4, HW - 2.4]) {
      for (let z = -HD + 3; z < HD - 1; z += 4.2) {
        m.cyl(x, 0, z, 0.42, 0.4, 0xd8c8a4, 0.36, 14).cyl(x, 0.4, z, 0.28, H - 1.2, muslim ? 0xe9dfc8 : 0xa8322a, 0.26, 14).cyl(x, H - 0.8, z, 0.3, 0.8, 0xd9b25f, 0.55, 14);
        block(x, z, 0.7, 0.7);
      }
    }
    k.box(0, 0, -HD + 0.5, 4.2, 4.6, 0.8, 0xd8c8a4);
    k.box(0, 0.02, -HD + 0.92, 2, 2.6, 0.06, tone).cyl(0, 2.6, -HD + 0.93, 1, 0.03, tone, 1, 20);
    for (let i = 0; i < 12; i++) for (let j = 0; j < 2; j++) k.box(-1.9 + i * 0.345, 3.7 + j * 0.34, -HD + 0.92, 0.2, 0.2, 0.05, (i + j) % 2 ? 0xd9b25f : tone);
    block(0, -HD + 0.5, 4.2, 0.9);
    if (muslim) {
      k.box(3.2, 0, -HD + 1.4, 1, 0.5, 2, WOOD).box(3.2, 0.5, -HD + 1.1, 1, 0.5, 1.4, WOOD).box(3.2, 1, -HD + 0.8, 1, 0.5, 0.8, WOOD);
      block(3.2, -HD + 1.2, 1, 2.2);
    } else {
      m.cyl(0, 0, -HD + 2, 0.5, 0.7, 0xb08a3a, 0.6, 16);
      for (let i = 0; i < 5; i++) k.box(-0.2 + i * 0.1, 0.7, -HD + 2, 0.02, 0.5, 0.02, 0x8a4a3a);
      block(0, -HD + 2, 1.1, 1.1);
    }
    for (const s of [-1, 1]) for (let z = -HD + 2.4; z < HD - 1; z += 4.2) windowAt(s < 0 ? 'left' : 'right', z + 1.6, 1.4, 1.8, 3, null);
    for (const z of [-4, 2]) {
      m.cyl(0, H - 2.2, z, 0.02, 2.2, 0xb08a3a, 0.02, 6).cyl(0, H - 2.3, z, 1.1, 0.08, 0xb08a3a, 1.1, 20);
      for (let i = 0; i < 10; i++) glow.cyl(Math.cos((i / 10) * 6.283) * 1.05, H - 2.22, z + Math.sin((i / 10) * 6.283) * 1.05, 0.06, 0.18, 0xffeec2, 0.03, 6);
    }
    relaxSpotX = 0;
    relaxSpotZ = -HD + 4;
    counterX = relaxSpotX;
    counterZ = relaxSpotZ;
    host = [-3.4, -HD + 2.2, 0.5];
    others.push([2.2, 1, Math.PI]);
    ring(relaxSpotX, relaxSpotZ, 0x5fa8d3);
  }

  group.add(k.mesh(solidMat, true), m.mesh(shinyMat, true), glow.mesh(glowMat));
  group.add(new THREE.HemisphereLight(0xfff6e6, 0x6b6258, kind === 'store' || kind === 'prayer' ? 0.75 : 0.95));

  const person = (i: number, x: number, z: number, heading: number): CharacterRig => {
    const p = randomPerson(seed + i * 17 + 3, culture);
    const rig = createCharacterMesh(textures.contactShadowMap, p.shirt, p.pants, p.skin, p.hair, false, p.shirt, p.look);
    rig.group.position.set(x, 0, z);
    rig.group.rotation.y = heading;
    group.add(rig.group);
    return rig;
  };
  const clerkRig = person(0, ...host);
  const people = others.map((o, i) => person(i + 1, ...o));

  return {
    group,
    counterX,
    counterZ,
    exitX: 0,
    exitZ: HD - 0.9,
    halfW: HW - 0.4,
    halfD: HD - 0.4,
    wallH: H,
    obstacles,
    clerkRig,
    people,
    vaultLoot: [],
    eatSpotX,
    eatSpotZ,
    relaxSpotX,
    relaxSpotZ,
    discoLights: [],
  };
}
