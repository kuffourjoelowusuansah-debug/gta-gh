// Procedural models of real-world landmarks, built to fit a city-centre plot.
// Every model stands on y = 0 at the plot centre; sizes are in metres.
import * as THREE from 'three';

export type LandmarkKind =
  | 'eiffel'
  | 'big-ben'
  | 'liberty'
  | 'pyramids'
  | 'taj-mahal'
  | 'burj-khalifa'
  | 'opera-house'
  | 'christ-redeemer'
  | 'colosseum'
  | 'lattice-tower'
  | 'onion-domes'
  | 'needle-tower'
  | 'twin-towers'
  | 'round-temple'
  | 'gothic-spires'
  | 'gate'
  | 'parthenon'
  | 'sky-park'
  | 'domed-mosque'
  | 'obelisk'
  | 'pearl-tower'
  | 'pagoda'
  | 'prang'
  | 'capitol';

export interface LandmarkSeed {
  cityId: string;
  kind: LandmarkKind;
  name: string;
  /** Height used for the collider (metres). */
  height: number;
}

export const LANDMARKS: LandmarkSeed[] = [
  { cityId: 'paris', kind: 'eiffel', name: 'Eiffel Tower', height: 150 },
  { cityId: 'london', kind: 'big-ben', name: 'Elizabeth Tower (Big Ben) & Parliament', height: 96 },
  { cityId: 'new-york', kind: 'liberty', name: 'Statue of Liberty', height: 93 },
  { cityId: 'giza', kind: 'pyramids', name: 'Pyramids of Giza & the Sphinx', height: 36 },
  { cityId: 'agra', kind: 'taj-mahal', name: 'Taj Mahal', height: 58 },
  { cityId: 'dubai', kind: 'burj-khalifa', name: 'Burj Khalifa', height: 330 },
  { cityId: 'sydney', kind: 'opera-house', name: 'Sydney Opera House', height: 34 },
  { cityId: 'rio', kind: 'christ-redeemer', name: 'Christ the Redeemer', height: 64 },
  { cityId: 'rome', kind: 'colosseum', name: 'Colosseum', height: 30 },
  { cityId: 'tokyo', kind: 'lattice-tower', name: 'Tokyo Tower', height: 160 },
  { cityId: 'moscow', kind: 'onion-domes', name: "St Basil's Cathedral", height: 52 },
  { cityId: 'toronto', kind: 'needle-tower', name: 'CN Tower', height: 280 },
  { cityId: 'seattle', kind: 'needle-tower', name: 'Space Needle', height: 92 },
  { cityId: 'kuala-lumpur', kind: 'twin-towers', name: 'Petronas Twin Towers', height: 220 },
  { cityId: 'beijing', kind: 'round-temple', name: 'Temple of Heaven', height: 38 },
  { cityId: 'barcelona', kind: 'gothic-spires', name: 'Sagrada Família', height: 90 },
  { cityId: 'berlin', kind: 'gate', name: 'Brandenburg Gate', height: 26 },
  { cityId: 'mumbai', kind: 'gate', name: 'Gateway of India', height: 26 },
  { cityId: 'new-delhi', kind: 'gate', name: 'India Gate', height: 42 },
  { cityId: 'athens', kind: 'parthenon', name: 'Parthenon', height: 20 },
  { cityId: 'singapore', kind: 'sky-park', name: 'Marina Bay Sands', height: 100 },
  { cityId: 'istanbul', kind: 'domed-mosque', name: 'Hagia Sophia', height: 55 },
  { cityId: 'washington', kind: 'obelisk', name: 'Washington Monument', height: 120 },
  { cityId: 'buenos-aires', kind: 'obelisk', name: 'Obelisco de Buenos Aires', height: 67 },
  { cityId: 'shanghai', kind: 'pearl-tower', name: 'Oriental Pearl Tower', height: 165 },
  { cityId: 'xian', kind: 'pagoda', name: 'Giant Wild Goose Pagoda', height: 64 },
  { cityId: 'bangkok', kind: 'prang', name: 'Wat Arun', height: 70 },
  { cityId: 'cairo', kind: 'domed-mosque', name: 'Mosque of Muhammad Ali', height: 52 },
];

const std = (color: number, rough = 0.6, metal = 0.1, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });

function box(w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y + h / 2, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function cyl(rt: number, rb: number, h: number, mat: THREE.Material, x = 0, y = 0, z = 0, seg = 16) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y + h / 2, z);
  m.castShadow = true;
  return m;
}

function sphereDome(r: number, mat: THREE.Material, x = 0, y = 0, z = 0, squash = 1) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat);
  m.position.set(x, y, z);
  m.scale.y = squash;
  m.castShadow = true;
  return m;
}

/** Four splayed lattice legs that meet in a tapering mast (Eiffel / Tokyo Tower). */
function latticeTower(g: THREE.Group, h: number, base: number, mat: THREE.Material, deckMat: THREE.Material, colorBands?: [THREE.Material, THREE.Material]) {
  const levels = 18;
  const halfAt = (t: number) => (base / 2) * Math.pow(1 - t, 2.1) + 0.9;
  for (let i = 0; i < levels; i++) {
    const t0 = i / levels;
    const t1 = (i + 1) / levels;
    const y0 = t0 * h * 0.92;
    const y1 = t1 * h * 0.92;
    const r0 = halfAt(t0);
    const r1 = halfAt(t1);
    const segMat = colorBands ? colorBands[i % 2] : mat;
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const a = new THREE.Vector3(sx * r0, y0, sz * r0);
      const b = new THREE.Vector3(sx * r1, y1, sz * r1);
      const len = a.distanceTo(b);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.9 + (1 - t0) * 2.2, len, 0.9 + (1 - t0) * 2.2), segMat);
      leg.position.copy(a).add(b).multiplyScalar(0.5);
      leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      leg.castShadow = true;
      g.add(leg);
    }
    // Cross bracing on each face
    if (i % 2 === 0) {
      for (const rot of [0, Math.PI / 2]) {
        for (const side of [-1, 1]) {
          const brace = new THREE.Mesh(new THREE.BoxGeometry(r0 * 2, 0.4, 0.4), segMat);
          brace.position.set(0, y0, side * r0);
          brace.rotation.y = rot;
          if (rot !== 0) brace.position.set(side * r0, y0, 0);
          g.add(brace);
        }
      }
    }
  }
  // Viewing decks
  for (const [t, size] of [[0.12, 1.0], [0.38, 0.75], [0.8, 0.5]] as const) {
    const r = halfAt(t) * 2 + 2;
    g.add(box(r * size + 4, 2.2, r * size + 4, deckMat, 0, t * h * 0.92, 0));
  }
  // Base arches
  for (const rot of [0, Math.PI / 2]) {
    const arch = new THREE.Mesh(new THREE.TorusGeometry(base * 0.3, 0.9, 6, 24, Math.PI), mat);
    arch.rotation.y = rot;
    arch.position.y = h * 0.04;
    g.add(arch);
  }
  g.add(cyl(0.3, 0.9, h * 0.1, mat, 0, h * 0.9, 0, 8));
}

export function createLandmarkMesh(kind: LandmarkKind, w: number, d: number, height: number, softwareGl: boolean): THREE.Group {
  const g = new THREE.Group();
  const s = Math.min(w, d);
  const stone = std(0xe7dcc4, 0.85);
  const white = std(0xf5f5f4, 0.55);
  const glass = std(0x93c5fd, 0.12, 0.85, { envMapIntensity: 1.2 });
  const steel = std(0x9ca3af, 0.35, 0.8);
  const gold = std(0xeab308, 0.25, 0.9);
  const plaza = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, d), std(0xd6d3d1, 0.9));
  plaza.position.y = 0.15;
  plaza.receiveShadow = true;
  g.add(plaza);

  switch (kind) {
    case 'eiffel': {
      latticeTower(g, 150, s * 0.92, std(0x7c5b3b, 0.55, 0.6), std(0x6b4f33, 0.6, 0.5));
      break;
    }
    case 'lattice-tower': {
      const red = std(0xdc2626, 0.45, 0.4);
      const wht = std(0xf8fafc, 0.45, 0.4);
      latticeTower(g, 160, s * 0.8, red, wht, [red, wht]);
      break;
    }
    case 'big-ben': {
      const sand = std(0xc9b27c, 0.8);
      // Palace of Westminster wing
      g.add(box(s * 0.9, 18, s * 0.28, sand, 0, 0, s * 0.2));
      for (let i = -4; i <= 4; i++) g.add(box(1.2, 6, 1.2, sand, (i * s * 0.9) / 9, 18, s * 0.2 + s * 0.14));
      // Clock tower
      const tx = -s * 0.3;
      const tz = -s * 0.18;
      g.add(box(12, 58, 12, sand, tx, 0, tz));
      // Gothic stonework: buttresses, tall leaded windows, string courses
      {
        const trim = std(0xdcc995, 0.8);
        const lead = std(0x2b3440, 0.25, 0.4);
        const L = s * 0.9;
        for (const [ax, az, along] of [[0, 6.05, 0], [0, -6.05, 0], [6.05, 0, 1], [-6.05, 0, 1]]) {
          for (let k = -2; k <= 2; k++) g.add(box(along ? 0.5 : 0.7, 58, along ? 0.7 : 0.5, trim, tx + ax + (along ? 0 : k * 2.8), 0, tz + az + (along ? k * 2.8 : 0)));
          for (let k = -1.5; k <= 1.5; k++) for (let y = 4; y < 54; y += 9) g.add(box(along ? 0.2 : 1.2, 6, along ? 1.2 : 0.2, lead, tx + ax + (along ? 0 : k * 2.8), y, tz + az + (along ? k * 2.8 : 0)));
        }
        for (let y = 11.5; y < 58; y += 9) g.add(box(12.9, 0.6, 12.9, trim, tx, y, tz));
        for (const side of [-1, 1]) {
          const z = s * 0.2 + side * (s * 0.14 + 0.05);
          const n = Math.floor(L / 4.4);
          for (let k = 0; k <= n; k++) g.add(box(0.8, 20, 0.7, trim, -L / 2 + (k * L) / n, 0, z));
          for (let k = 0; k < n; k++) for (const y of [2, 10]) g.add(box(L / n - 1.7, 6, 0.2, lead, -L / 2 + ((k + 0.5) * L) / n, y, z));
        }
        g.add(box(L + 1, 0.7, s * 0.28 + 1, trim, 0, 8.6, s * 0.2));
        g.add(box(L + 1, 0.9, s * 0.28 + 1, trim, 0, 17.4, s * 0.2));
        for (const [cx, cz] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) {
          const pin = new THREE.Mesh(new THREE.ConeGeometry(0.9, 6, 6), trim);
          pin.position.set(tx + cx, 73, tz + cz);
          g.add(pin);
        }
      }
      g.add(box(13.5, 12, 13.5, std(0xb59a62, 0.7), tx, 58, tz));
      for (const [fx, fz, ry] of [[0, 6.8, 0], [0, -6.8, Math.PI], [6.8, 0, Math.PI / 2], [-6.8, 0, -Math.PI / 2]]) {
        const face = new THREE.Mesh(new THREE.CircleGeometry(4.6, 32), std(0xf8f3df, 0.4, 0, { emissive: 0xfff2c0, emissiveIntensity: 0.25 }));
        face.position.set(tx + fx, 64, tz + fz);
        face.rotation.y = ry;
        g.add(face);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.35, 6, 32), gold);
        rim.position.copy(face.position);
        rim.rotation.y = ry;
        g.add(rim);
      }
      g.add(box(11, 6, 11, sand, tx, 70, tz));
      const spire = new THREE.Mesh(new THREE.ConeGeometry(7.6, 20, 4), std(0x334155, 0.5, 0.4));
      spire.position.set(tx, 86, tz);
      spire.rotation.y = Math.PI / 4;
      g.add(spire);
      break;
    }
    case 'liberty': {
      const copper = std(0x6fb3a0, 0.55, 0.35);
      g.add(box(s * 0.7, 4, s * 0.7, stone, 0, 0, 0));
      g.add(box(16, 24, 16, std(0xd8cfbf, 0.85), 0, 4, 0));
      g.add(box(12, 16, 12, std(0xcfc6b5, 0.85), 0, 28, 0));
      // Robed figure
      g.add(cyl(3.2, 5.2, 26, copper, 0, 44, 0, 18));
      g.add(cyl(2.4, 3.2, 8, copper, 0, 70, 0, 14));
      const head = new THREE.Mesh(new THREE.SphereGeometry(2.6, 16, 12), copper);
      head.position.set(0, 80.5, 0.3);
      g.add(head);
      for (let i = 0; i < 7; i++) {
        const ray = new THREE.Mesh(new THREE.ConeGeometry(0.45, 3.6, 4), copper);
        const a = -Math.PI * 0.45 + (i / 6) * Math.PI * 0.9;
        ray.position.set(Math.sin(a) * 2.6, 82.5 + Math.cos(a) * 1.6, 0.4);
        ray.rotation.z = -a;
        g.add(ray);
      }
      // Raised right arm with torch
      const arm = cyl(0.9, 1.1, 14, copper, 3.4, 72, 0, 10);
      arm.rotation.z = -0.12;
      g.add(arm);
      g.add(cyl(1.4, 0.8, 2.4, copper, 4.4, 86, 0, 12));
      const flame = new THREE.Mesh(new THREE.ConeGeometry(1.2, 3.2, 10), std(0xfacc15, 0.3, 0.6, { emissive: 0xf59e0b, emissiveIntensity: 0.8 }));
      flame.position.set(4.4, 90, 0);
      g.add(flame);
      // Tablet
      g.add(box(1.2, 6, 4, copper, -3.8, 62, 0.6));
      break;
    }
    case 'pyramids': {
      const lime = std(0xd9c08a, 0.95);
      const pyr = (size: number, x: number, z: number) => {
        const p = new THREE.Mesh(new THREE.ConeGeometry(size * 0.7071, size * 0.64, 4, 1), lime);
        p.position.set(x, (size * 0.64) / 2 + 0.3, z);
        p.rotation.y = Math.PI / 4;
        p.castShadow = true;
        g.add(p);
      };
      pyr(s * 0.56, -s * 0.12, -s * 0.12);
      pyr(s * 0.4, s * 0.3, s * 0.12);
      pyr(s * 0.2, s * 0.18, s * 0.38);
      // Sphinx
      const sph = std(0xc8a86a, 0.95);
      g.add(box(4, 3.4, 12, sph, -s * 0.34, 0.3, s * 0.34));
      g.add(box(3.6, 4, 3.2, sph, -s * 0.34, 1.6, s * 0.34 + 6.6));
      break;
    }
    case 'taj-mahal': {
      const marble = std(0xfbfaf7, 0.35, 0.05);
      g.add(box(s * 0.84, 4, s * 0.84, std(0xe9e4da, 0.6), 0, 0, 0));
      g.add(box(s * 0.44, 18, s * 0.44, marble, 0, 4, 0));
      // Iwan arches
      for (const [x, z, ry] of [[0, s * 0.221, 0], [0, -s * 0.221, 0], [s * 0.221, 0, Math.PI / 2], [-s * 0.221, 0, Math.PI / 2]]) {
        const iw = box(8, 13, 0.6, std(0xd8d2c4, 0.5), x, 6, z);
        iw.rotation.y = ry;
        g.add(iw);
      }
      g.add(cyl(7.5, 7.5, 6, marble, 0, 22, 0, 24));
      const dome = new THREE.Mesh(new THREE.SphereGeometry(9, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.62), marble);
      dome.position.y = 30;
      dome.scale.y = 1.35;
      g.add(dome);
      g.add(cyl(0.2, 0.6, 7, gold, 0, 41, 0, 8));
      for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const c = s * 0.38;
        g.add(cyl(1.4, 1.8, 34, marble, x * c, 4, z * c, 12));
        g.add(sphereDome(1.9, marble, x * c, 38, z * c));
        g.add(sphereDome(3.2, marble, x * s * 0.15, 22, z * s * 0.15));
      }
      break;
    }
    case 'burj-khalifa': {
      const tiers = 9;
      for (let i = 0; i < tiers; i++) {
        const t = i / tiers;
        const hh = 330 / tiers;
        const r = (s * 0.32) * (1 - t * 0.82);
        for (let k = 0; k < 3; k++) {
          const a = (k / 3) * Math.PI * 2 + i * 0.1;
          const wing = box(r * 0.9, hh * (1 - k * 0.04 - (i === tiers - 1 ? 0.3 : 0)), r * 0.55, glass, Math.cos(a) * r * 0.45, i * hh, Math.sin(a) * r * 0.45);
          wing.rotation.y = -a;
          g.add(wing);
        }
        g.add(cyl(r * 0.36, r * 0.4, hh, steel, 0, i * hh, 0, 12));
      }
      g.add(cyl(0.4, 2.2, 40, steel, 0, 320, 0, 8));
      break;
    }
    case 'opera-house': {
      g.add(box(s * 0.85, 6, s * 0.6, std(0xc79b6a, 0.8), 0, 0, 0));
      const shellMat = std(0xfaf8f2, 0.25, 0.05, { side: THREE.DoubleSide });
      const shells: Array<[number, number, number, number]> = [
        [-s * 0.22, 0, 28, 1],
        [-s * 0.04, 0, 24, 0.92],
        [s * 0.12, 0, 18, 0.8],
        [s * 0.26, 0, 12, 0.66],
      ];
      for (const row of [-1, 1]) {
        for (const [x, , h, sc] of shells) {
          const shell = new THREE.Mesh(new THREE.SphereGeometry(h, 16, 10, 0, Math.PI, 0, Math.PI / 2), shellMat);
          shell.scale.set(0.55 * sc, 1, 0.42 * sc);
          shell.rotation.y = Math.PI / 2 + 0.25;
          shell.rotation.z = -0.35;
          shell.position.set(x, 6, row * s * 0.12);
          shell.castShadow = true;
          g.add(shell);
        }
      }
      break;
    }
    case 'christ-redeemer': {
      const hill = new THREE.Mesh(new THREE.ConeGeometry(s * 0.5, 30, 10), std(0x3f6b2f, 0.95));
      hill.position.y = 15;
      g.add(hill);
      const soap = std(0xe5e0d5, 0.7);
      g.add(box(4, 3, 4, soap, 0, 29, 0));
      g.add(cyl(1.6, 2.6, 22, soap, 0, 32, 0, 12));
      g.add(box(30, 2.2, 2.2, soap, 0, 50, 0));
      const head = new THREE.Mesh(new THREE.SphereGeometry(1.7, 12, 10), soap);
      head.position.y = 55;
      g.add(head);
      break;
    }
    case 'colosseum': {
      const tufa = std(0xd2b48c, 0.9);
      const rings = 3;
      for (let r = 0; r < rings; r++) {
        const segs = 32;
        for (let i = 0; i < segs; i++) {
          if (r === rings - 1 && i > segs * 0.62) continue; // ruined outer wall
          const a = (i / segs) * Math.PI * 2;
          const rx = s * 0.47;
          const rz = s * 0.38;
          const x = Math.cos(a) * rx;
          const z = Math.sin(a) * rz;
          const wall = box((Math.PI * 2 * (rx + rz) * 0.5) / segs - 1.2, 9.2, 3.5, tufa, x, r * 9.6, z);
          wall.rotation.y = -a + Math.PI / 2;
          g.add(wall);
          const arch = box(2.6, 6, 3.7, std(0x3a2e22, 0.9), x * 1.0, r * 9.6 + 1.2, z * 1.0);
          arch.rotation.y = -a + Math.PI / 2;
          g.add(arch);
        }
      }
      const arena = new THREE.Mesh(new THREE.CircleGeometry(1, 32), std(0xc2a27a, 1));
      arena.scale.set(s * 0.22, s * 0.16, 1);
      arena.rotation.x = -Math.PI / 2;
      arena.position.y = 0.35;
      g.add(arena);
      break;
    }
    case 'onion-domes': {
      const brick = std(0xb91c1c, 0.8);
      g.add(box(s * 0.6, 14, s * 0.6, brick, 0, 0, 0));
      const domeCols = [0x16a34a, 0x2563eb, 0xeab308, 0xdc2626, 0x0ea5e9, 0xf97316, 0x7c3aed, 0x15803d];
      const towers: Array<[number, number, number, number]> = [[0, 0, 36, 5]];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        towers.push([Math.cos(a) * s * 0.22, Math.sin(a) * s * 0.22, 20 + (i % 2) * 6, 3.6]);
      }
      towers.forEach(([x, z, h, r], i) => {
        g.add(cyl(r * 0.8, r, h, i === 0 ? std(0xe5d3b3, 0.8) : brick, x, 14, z, 12));
        const onion = new THREE.Mesh(new THREE.SphereGeometry(r * 1.2, 14, 12), std(domeCols[i % domeCols.length], 0.4, 0.3));
        onion.scale.y = 1.25;
        onion.position.set(x, 14 + h + r * 0.9, z);
        g.add(onion);
        const tip = new THREE.Mesh(new THREE.ConeGeometry(r * 0.5, r * 1.6, 10), gold);
        tip.position.set(x, 14 + h + r * 2.6, z);
        g.add(tip);
      });
      break;
    }
    case 'needle-tower': {
      const isCN = height > 150;
      const h = height;
      const concrete = std(0xd1d5db, 0.75);
      if (isCN) {
        for (let k = 0; k < 3; k++) {
          const a = (k / 3) * Math.PI * 2;
          const leg = box(4, h * 0.6, 10, concrete, Math.cos(a) * 4, 0, Math.sin(a) * 4);
          leg.rotation.y = -a;
          g.add(leg);
        }
        g.add(cyl(3.2, 5, h * 0.82, concrete, 0, 0, 0, 12));
        g.add(cyl(11, 9, 12, std(0x9ca3af, 0.4, 0.5), 0, h * 0.62, 0, 24));
        g.add(cyl(5, 6, 4, std(0x9ca3af, 0.4, 0.5), 0, h * 0.78, 0, 16));
        g.add(cyl(0.6, 2.2, h * 0.2, steel, 0, h * 0.8, 0, 8));
      } else {
        for (let k = 0; k < 3; k++) {
          const a = (k / 3) * Math.PI * 2;
          const leg = cyl(0.6, 1.2, h * 0.68, white, Math.cos(a) * 3.5, 0, Math.sin(a) * 3.5, 8);
          g.add(leg);
        }
        g.add(cyl(1.4, 2.8, h * 0.68, white, 0, 0, 0, 10));
        const saucer = new THREE.Mesh(new THREE.CylinderGeometry(13, 7, 6, 28), std(0xf8fafc, 0.35, 0.3));
        saucer.position.y = h * 0.7;
        g.add(saucer);
        g.add(cyl(13.2, 13.2, 1.2, std(0xf97316, 0.4), 0, h * 0.7 + 3, 0, 28));
        g.add(cyl(0.3, 1, h * 0.22, steel, 0, h * 0.73, 0, 8));
      }
      break;
    }
    case 'twin-towers': {
      const steelGlass = std(0xc7d2de, 0.18, 0.85);
      for (const side of [-1, 1]) {
        const x = side * s * 0.24;
        const tiers = 8;
        for (let i = 0; i < tiers; i++) {
          const r = 9.5 * (1 - i * 0.07);
          g.add(cyl(r, r, 190 / tiers, steelGlass, x, i * (190 / tiers), 0, 16));
        }
        g.add(cyl(0.3, 2.4, 32, steel, x, 188, 0, 8));
      }
      g.add(box(s * 0.48 - 14, 3.2, 4, steel, 0, 82, 0));
      break;
    }
    case 'round-temple': {
      const blue = std(0x1e3a8a, 0.4, 0.2);
      const redM = std(0xb91c1c, 0.6);
      for (let i = 0; i < 3; i++) g.add(cyl(s * 0.42 - i * 5, s * 0.44 - i * 5, 2.2, white, 0, i * 2.2, 0, 32));
      const tiers: Array<[number, number]> = [[13, 8], [10.5, 7], [8, 6]];
      let y = 6.6;
      tiers.forEach(([r, h]) => {
        g.add(cyl(r * 0.78, r * 0.78, h, redM, 0, y, 0, 24));
        const roof = new THREE.Mesh(new THREE.ConeGeometry(r, 4.2, 24), blue);
        roof.position.y = y + h + 1.8;
        g.add(roof);
        y += h + 2.4;
      });
      g.add(sphereDome(1.6, gold, 0, y + 1.6, 0));
      break;
    }
    case 'gothic-spires': {
      const sandstone = std(0xc8b08a, 0.85);
      g.add(box(s * 0.7, 30, s * 0.4, sandstone, 0, 0, 0));
      const spires: Array<[number, number, number]> = [
        [-s * 0.26, -s * 0.2, 62], [-s * 0.1, -s * 0.2, 70], [s * 0.1, -s * 0.2, 70], [s * 0.26, -s * 0.2, 62],
        [0, 0, 90], [-s * 0.18, s * 0.1, 56], [s * 0.18, s * 0.1, 56],
      ];
      for (const [x, z, h] of spires) {
        g.add(cyl(2.2, 3.2, h * 0.72, sandstone, x, 0, z, 10));
        const top = new THREE.Mesh(new THREE.ConeGeometry(2.6, h * 0.28, 10), sandstone);
        top.position.set(x, h * 0.86, z);
        g.add(top);
        g.add(sphereDome(1.2, std(0xf59e0b, 0.4, 0.3), x, h, z));
      }
      break;
    }
    case 'gate': {
      const sandstone = std(0xd6c7a1, 0.85);
      const span = s * 0.8;
      const pillars = 6;
      for (let i = 0; i < pillars; i++) {
        const x = -span / 2 + (i / (pillars - 1)) * span;
        g.add(cyl(1.4, 1.6, 18, sandstone, x, 0.3, 0, 14));
      }
      g.add(box(span + 4, 5, 8, sandstone, 0, 18.3, 0));
      g.add(box(span * 0.4, 3, 6, sandstone, 0, 23.3, 0));
      const quadriga = box(6, 2.4, 3, std(0x3f6f5f, 0.5, 0.4), 0, 26.3, 0);
      g.add(quadriga);
      break;
    }
    case 'parthenon': {
      const marble = std(0xeee8d8, 0.7);
      g.add(box(s * 0.82, 2.5, s * 0.46, marble, 0, 0, 0));
      const cols = 8;
      const rowsZ = [-s * 0.2, s * 0.2];
      for (const z of rowsZ) {
        for (let i = 0; i < cols; i++) {
          g.add(cyl(1.2, 1.35, 11, marble, -s * 0.38 + (i / (cols - 1)) * s * 0.76, 2.5, z, 12));
        }
      }
      for (let i = 1; i < 5; i++) {
        for (const x of [-s * 0.38, s * 0.38]) g.add(cyl(1.2, 1.35, 11, marble, x, 2.5, -s * 0.2 + (i / 5) * s * 0.4, 12));
      }
      g.add(box(s * 0.84, 2.6, s * 0.48, marble, 0, 13.5, 0));
      const pediment = new THREE.Mesh(new THREE.CylinderGeometry(0.01, s * 0.26, s * 0.84, 3, 1), marble);
      pediment.rotation.z = Math.PI / 2;
      pediment.scale.set(1, 1, 0.22);
      pediment.position.y = 17;
      g.add(pediment);
      break;
    }
    case 'sky-park': {
      const towerMat = std(0xe2e8f0, 0.2, 0.7);
      for (let i = -1; i <= 1; i++) {
        const t = box(10, 88, 16, towerMat, i * s * 0.3, 0, 0);
        g.add(t);
        g.add(box(1.5, 88, 16.4, glass, i * s * 0.3, 0, 0));
      }
      const deck = new THREE.Mesh(new THREE.BoxGeometry(s * 1.05, 4, 14), std(0x334155, 0.4, 0.4));
      deck.position.set(0, 90, 0);
      g.add(deck);
      g.add(box(s * 0.6, 0.6, 8, std(0x38bdf8, 0.1, 0.2, { transparent: true, opacity: 0.85 }), 0, 92, 0));
      break;
    }
    case 'domed-mosque': {
      const wall = std(0xece3d0, 0.75);
      const domeMat = std(0x94a3b8, 0.4, 0.5);
      g.add(box(s * 0.56, 18, s * 0.56, wall, 0, 0, 0));
      g.add(cyl(13, 13, 6, wall, 0, 18, 0, 24));
      g.add(sphereDome(13, domeMat, 0, 24, 0, 0.85));
      for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.add(sphereDome(6, domeMat, x * s * 0.2, 18, z * s * 0.2, 0.8));
      for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const c = s * 0.42;
        g.add(cyl(1.1, 1.4, 44, wall, x * c, 0, z * c, 10));
        g.add(box(3.2, 1, 3.2, wall, x * c, 32, z * c));
        const cap = new THREE.Mesh(new THREE.ConeGeometry(1.4, 9, 10), domeMat);
        cap.position.set(x * c, 48.5, z * c);
        g.add(cap);
      }
      break;
    }
    case 'obelisk': {
      const marble = std(0xf1ede4, 0.6);
      const tall = height;
      g.add(box(tall * 0.1, tall * 0.92, tall * 0.1, marble, 0, 0, 0));
      const tip = new THREE.Mesh(new THREE.ConeGeometry(tall * 0.07, tall * 0.08, 4), marble);
      tip.rotation.y = Math.PI / 4;
      tip.position.y = tall * 0.96;
      g.add(tip);
      const pool = new THREE.Mesh(new THREE.BoxGeometry(s * 0.2, 0.2, s * 0.8), std(0x38bdf8, 0.1, 0.2));
      pool.position.set(s * 0.35, 0.35, 0);
      g.add(pool);
      break;
    }
    case 'pearl-tower': {
      const pink = std(0xdb2777, 0.25, 0.45);
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2;
        g.add(cyl(1.6, 2.2, 75, white, Math.cos(a) * 6, 0, Math.sin(a) * 6, 10));
      }
      g.add(cyl(2.2, 2.6, 140, white, 0, 0, 0, 12));
      for (const [y, r] of [[52, 13], [104, 8.5], [132, 4]] as const) {
        const ball = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 16), pink);
        ball.position.y = y;
        g.add(ball);
      }
      g.add(cyl(0.3, 1.2, 28, steel, 0, 136, 0, 8));
      break;
    }
    case 'pagoda': {
      const brick = std(0xb08860, 0.9);
      const levels = 7;
      for (let i = 0; i < levels; i++) {
        const sz = s * 0.5 * (1 - i * 0.09);
        g.add(box(sz, 7.2, sz, brick, 0, i * 8.4, 0));
        g.add(box(sz + 3, 1.2, sz + 3, std(0x8b6b4a, 0.9), 0, i * 8.4 + 7.2, 0));
      }
      const top = new THREE.Mesh(new THREE.ConeGeometry(4, 6, 4), brick);
      top.position.y = levels * 8.4 + 3;
      top.rotation.y = Math.PI / 4;
      g.add(top);
      break;
    }
    case 'prang': {
      const porcelain = std(0xe7e5e4, 0.6);
      const levels = 10;
      for (let i = 0; i < levels; i++) {
        const r = s * 0.3 * (1 - i * 0.085);
        g.add(cyl(r * 0.92, r, 6, porcelain, 0, i * 6, 0, 8));
      }
      const spike = new THREE.Mesh(new THREE.ConeGeometry(2.4, 14, 8), gold);
      spike.position.y = levels * 6 + 7;
      g.add(spike);
      for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        for (let i = 0; i < 5; i++) {
          const r = 5 * (1 - i * 0.15);
          g.add(cyl(r * 0.9, r, 4.5, porcelain, x * s * 0.36, i * 4.5, z * s * 0.36, 8));
        }
      }
      break;
    }
    case 'capitol': {
      g.add(box(s * 0.9, 16, s * 0.3, white, 0, 0, 0));
      g.add(cyl(10, 11, 12, white, 0, 16, 0, 24));
      g.add(sphereDome(11, white, 0, 28, 0, 1.2));
      g.add(cyl(1.5, 2, 6, white, 0, 40, 0, 10));
      break;
    }
  }

  g.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = !softwareGl;
      o.receiveShadow = true;
    }
  });
  return g;
}
