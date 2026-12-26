import { nearby } from './recentre';
import * as THREE from 'three';
import { groundHeightAt } from './worldLogic';
import { landFactorAt } from './earthGeo';
import { buildAnimal, buildFlyingBird, buildSeaCreature } from './animalMesh';
import type { AnimalDef } from './animalMesh';

/**
 * Animals, pets, birds and sea life.
 *
 * Every species is one InstancedMesh: legs, head, tail and wings are moved in the vertex shader
 * from per-instance animation values, so a whole herd or flock costs a single draw call.
 */

export type Species =
  | 'cow'
  | 'sheep'
  | 'goat'
  | 'horse'
  | 'pig'
  | 'chicken'
  | 'dog'
  | 'husky'
  | 'blackLab'
  | 'terrier'
  | 'dalmatian'
  | 'cat'
  | 'gingerCat'
  | 'blackCat'
  | 'tortoise'
  | 'deer'
  | 'moose'
  | 'bear'
  | 'polarBear'
  | 'fox'
  | 'rabbit'
  | 'zebra'
  | 'giraffe'
  | 'elephant'
  | 'lion'
  | 'antelope'
  | 'camel'
  | 'kangaroo'
  | 'reindeer'
  | 'boar'
  | 'llama'
  | 'ostrich'
  | 'penguin'
  | 'monkey'
  | 'coyote'
  | 'wolf';

// ------------------------------------------------------------------ geometry: see animalMesh.ts

// ------------------------------------------------------------------ species table

interface SpeciesInfo {
  geo: () => (detail: number) => THREE.BufferGeometry;
  walk: number; // m/s
  run: number;
  stride: number; // metres per leg cycle
  gait: 'trot' | 'hop' | 'biped';
  shy: number; // flee distance (0 = tame)
  height: number;
}

const C = (body: number, belly: number, leg: number, head: number, hoof = 0x2b2118) => ({ body, belly, leg, head, hoof });

const animal = (d: AnimalDef) => (detail: number) => buildAnimal(d, detail);

const SPECIES: Record<Species, SpeciesInfo> = {
  cow: { geo: () => animal({ len: 2.2, bodyH: 1.0, bodyW: 0.85, leg: 0.8, legW: 0.11, neck: 0.4, neckTilt: 0.35, head: [0.38, 0.4, 0.58], colors: C(0xf2efe8, 0xe9e2d6, 0xe8e2d6, 0xf0ece4), pattern: 'cow', tail: 'tuft', ears: 'floppy', horns: 'short', snout: 0.25, feet: 'hoof', muzzle: 1.05 }), walk: 0.9, run: 4, stride: 1.4, gait: 'trot', shy: 0, height: 1.5 },
  sheep: { geo: () => animal({ len: 1.2, bodyH: 0.7, bodyW: 0.6, leg: 0.42, legW: 0.06, neck: 0.18, neckTilt: 0.6, head: [0.22, 0.26, 0.34], colors: C(0xece6d8, 0xe2dccd, 0x2a2622, 0x2a2622, 0x111111), wool: 0xece6d8, tail: 'short', ears: 'floppy', feet: 'hoof' }), walk: 0.8, run: 3.5, stride: 0.8, gait: 'trot', shy: 6, height: 0.9 },
  goat: { geo: () => animal({ len: 1.1, bodyH: 0.55, bodyW: 0.42, leg: 0.5, legW: 0.05, neck: 0.32, neckTilt: 0.9, head: [0.18, 0.22, 0.34], colors: C(0xd8c7a8, 0xc9b693, 0xbfae8f, 0xcdbb98), pattern: 'pinto', tail: 'short', ears: 'floppy', horns: 'curved', feet: 'hoof' }), walk: 0.9, run: 4, stride: 0.8, gait: 'trot', shy: 5, height: 0.9 },
  horse: { geo: () => animal({ len: 2.1, bodyH: 0.85, bodyW: 0.62, leg: 1.0, legW: 0.08, neck: 0.85, neckTilt: 0.9, head: [0.26, 0.3, 0.68], colors: C(0x6b3f22, 0x5e371e, 0x3a2414, 0x6b3f22, 0x1c120a), mane: 0x1e140d, tail: 'long', ears: 'pointy', feet: 'hoof', hairTail: true, muzzle: 0.8 }), walk: 1.3, run: 9, stride: 1.8, gait: 'trot', shy: 9, height: 1.7 },
  pig: { geo: () => animal({ len: 1.3, bodyH: 0.7, bodyW: 0.62, leg: 0.32, legW: 0.07, neck: 0.05, neckTilt: 0.1, head: [0.4, 0.38, 0.38], colors: C(0xf0b4a6, 0xe8a597, 0xe8a597, 0xf0b4a6, 0x5b3a2e), tail: 'curly', ears: 'floppy', snout: 0.3, feet: 'hoof', muzzle: 1.25 }), walk: 0.6, run: 3, stride: 0.6, gait: 'trot', shy: 4, height: 0.8 },
  chicken: { geo: () => animal({ len: 0.36, bodyH: 0.3, bodyW: 0.24, leg: 0.16, legW: 0.015, neck: 0.12, neckTilt: 1.2, head: [0.1, 0.12, 0.12], colors: C(0xb8642a, 0xa9572a, 0xe8a13a, 0xc4472a, 0xe8a13a), tail: 'bushy', biped: true, snout: 0.25, feet: 'claw', bird: true }), walk: 0.5, run: 2.5, stride: 0.2, gait: 'biped', shy: 3, height: 0.45 },
  dog: { geo: () => animal({ len: 0.9, bodyH: 0.4, bodyW: 0.32, leg: 0.42, legW: 0.045, neck: 0.22, neckTilt: 0.8, head: [0.2, 0.2, 0.26], colors: C(0xa8743e, 0xd9b98a, 0x9a6a38, 0xa8743e, 0x2b1d12), tail: 'bushy', ears: 'floppy', snout: 0.35, feet: 'paw' }), walk: 1.3, run: 6, stride: 0.75, gait: 'trot', shy: 0, height: 0.7 },
  cat: { geo: () => animal({ len: 0.48, bodyH: 0.24, bodyW: 0.18, leg: 0.22, legW: 0.025, neck: 0.08, neckTilt: 0.8, head: [0.13, 0.12, 0.12], colors: C(0x9a6b3e, 0xd8c1a0, 0x8a5e35, 0x9a6b3e, 0x2b1d12), pattern: 'tabby', tail: 'long', ears: 'pointy', feet: 'paw', snout: 0.12 }), walk: 0.6, run: 4, stride: 0.35, gait: 'trot', shy: 4, height: 0.35 },
  husky: { geo: () => animal({ len: 1.0, bodyH: 0.44, bodyW: 0.34, leg: 0.48, legW: 0.05, neck: 0.24, neckTilt: 0.8, head: [0.21, 0.2, 0.28], colors: C(0x6b7280, 0xf3f4f6, 0x9ca3af, 0x6b7280, 0x1f2937), tail: 'bushy', ears: 'pointy', snout: 0.35, feet: 'paw' }), walk: 1.4, run: 7, stride: 0.8, gait: 'trot', shy: 0, height: 0.75 },
  blackLab: { geo: () => animal({ len: 1.0, bodyH: 0.44, bodyW: 0.36, leg: 0.46, legW: 0.05, neck: 0.22, neckTilt: 0.8, head: [0.22, 0.21, 0.28], colors: C(0x1c1917, 0x292524, 0x1c1917, 0x1c1917, 0x0c0a09), tail: 'long', ears: 'floppy', snout: 0.35, feet: 'paw' }), walk: 1.3, run: 6.5, stride: 0.8, gait: 'trot', shy: 0, height: 0.75 },
  terrier: { geo: () => animal({ len: 0.55, bodyH: 0.26, bodyW: 0.22, leg: 0.24, legW: 0.035, neck: 0.12, neckTilt: 0.9, head: [0.15, 0.15, 0.17], colors: C(0xf5f5f4, 0xfafaf9, 0xe7e5e4, 0xb45309, 0x1c1917), tail: 'short', ears: 'pointy', snout: 0.3, feet: 'paw' }), walk: 1.0, run: 5, stride: 0.45, gait: 'trot', shy: 0, height: 0.42 },
  dalmatian: { geo: () => animal({ len: 1.05, bodyH: 0.44, bodyW: 0.32, leg: 0.5, legW: 0.045, neck: 0.24, neckTilt: 0.8, head: [0.2, 0.2, 0.28], colors: C(0xfafaf9, 0xfafaf9, 0xf5f5f4, 0xfafaf9, 0x1c1917), tail: 'long', ears: 'floppy', snout: 0.35, feet: 'paw', pattern: 'spots' }), walk: 1.4, run: 7, stride: 0.85, gait: 'trot', shy: 0, height: 0.78 },
  gingerCat: { geo: () => animal({ len: 0.5, bodyH: 0.25, bodyW: 0.19, leg: 0.22, legW: 0.025, neck: 0.08, neckTilt: 0.8, head: [0.14, 0.12, 0.12], colors: C(0xd97706, 0xfde68a, 0xc2410c, 0xd97706, 0x431407), pattern: 'tabby', tail: 'long', ears: 'pointy', feet: 'paw', snout: 0.12 }), walk: 0.6, run: 4, stride: 0.35, gait: 'trot', shy: 0, height: 0.35 },
  blackCat: { geo: () => animal({ len: 0.48, bodyH: 0.24, bodyW: 0.18, leg: 0.22, legW: 0.025, neck: 0.08, neckTilt: 0.8, head: [0.13, 0.12, 0.12], colors: C(0x18181b, 0x27272a, 0x18181b, 0x18181b, 0x09090b), tail: 'long', ears: 'pointy', feet: 'paw', snout: 0.12 }), walk: 0.6, run: 4, stride: 0.35, gait: 'trot', shy: 0, height: 0.35 },
  tortoise: { geo: () => animal({ len: 0.7, bodyH: 0.34, bodyW: 0.55, leg: 0.12, legW: 0.07, neck: 0.12, neckTilt: 0.3, head: [0.12, 0.12, 0.16], colors: C(0x57534e, 0x78716c, 0x7c7a52, 0x8a8a5a, 0x4a4a32), tail: 'short', feet: 'pad', shell: true }), walk: 0.18, run: 0.35, stride: 0.2, gait: 'trot', shy: 0, height: 0.4 },
  deer: { geo: () => animal({ len: 1.5, bodyH: 0.62, bodyW: 0.42, leg: 0.85, legW: 0.045, neck: 0.55, neckTilt: 1.0, head: [0.2, 0.22, 0.38], colors: C(0x9c6a3d, 0xe8dcc4, 0x8a5c33, 0x9c6a3d), tail: 'short', ears: 'pointy', horns: 'antlers', feet: 'hoof' }), walk: 1.0, run: 11, stride: 1.3, gait: 'trot', shy: 22, height: 1.4 },
  moose: { geo: () => animal({ len: 2.6, bodyH: 1.1, bodyW: 0.8, leg: 1.3, legW: 0.09, neck: 0.5, neckTilt: 0.5, head: [0.34, 0.42, 0.78], colors: C(0x3b2a1e, 0x2f2218, 0x5c4a3a, 0x3b2a1e), tail: 'short', ears: 'pointy', horns: 'palmate', feet: 'hoof', muzzle: 1.0 }), walk: 1.1, run: 9, stride: 2, gait: 'trot', shy: 16, height: 2.2 },
  bear: { geo: () => animal({ len: 1.9, bodyH: 1.0, bodyW: 0.95, leg: 0.6, legW: 0.15, neck: 0.25, neckTilt: 0.3, head: [0.5, 0.46, 0.55], colors: C(0x4a3020, 0x3e2819, 0x3a2418, 0x4a3020, 0x1a110b), tail: 'short', ears: 'round', snout: 0.32, feet: 'paw' }), walk: 0.9, run: 8, stride: 1.2, gait: 'trot', shy: 0, height: 1.4 },
  polarBear: { geo: () => animal({ len: 2.2, bodyH: 1.0, bodyW: 0.95, leg: 0.7, legW: 0.16, neck: 0.4, neckTilt: 0.25, head: [0.45, 0.42, 0.6], colors: C(0xf3f0e6, 0xe9e5d8, 0xece8dc, 0xf3f0e6, 0x2a2a2a), tail: 'short', ears: 'round', snout: 0.32, feet: 'paw' }), walk: 0.9, run: 7, stride: 1.3, gait: 'trot', shy: 0, height: 1.5 },
  fox: { geo: () => animal({ len: 0.75, bodyH: 0.3, bodyW: 0.24, leg: 0.34, legW: 0.03, neck: 0.16, neckTilt: 0.6, head: [0.17, 0.16, 0.26], colors: C(0xc4581f, 0xf0e6d8, 0x2b1d12, 0xc4581f), tail: 'bushy', ears: 'pointy', snout: 0.35, feet: 'paw' }), walk: 1, run: 8, stride: 0.6, gait: 'trot', shy: 18, height: 0.5 },
  rabbit: { geo: () => animal({ len: 0.36, bodyH: 0.26, bodyW: 0.22, leg: 0.1, legW: 0.03, neck: 0.05, neckTilt: 0.8, head: [0.13, 0.13, 0.16], colors: C(0x8b7355, 0xd6c8b4, 0x7a6448, 0x8b7355), tail: 'short', ears: 'long', feet: 'paw', snout: 0.1 }), walk: 0.6, run: 7, stride: 0.5, gait: 'hop', shy: 12, height: 0.35 },
  zebra: { geo: () => animal({ len: 2.0, bodyH: 0.8, bodyW: 0.56, leg: 0.9, legW: 0.07, neck: 0.75, neckTilt: 0.85, head: [0.24, 0.28, 0.6], colors: C(0xf2f2ee, 0xf2f2ee, 0xf2f2ee, 0xf2f2ee, 0x111111), pattern: 'zebra', mane: 0x161616, tail: 'tuft', ears: 'pointy', feet: 'hoof', muzzle: 0.85 }), walk: 1.2, run: 10, stride: 1.7, gait: 'trot', shy: 20, height: 1.5 },
  giraffe: { geo: () => animal({ len: 2.2, bodyH: 0.9, bodyW: 0.6, leg: 1.85, legW: 0.07, neck: 2.2, neckTilt: 1.15, head: [0.24, 0.28, 0.6], colors: C(0xe8c48a, 0xf1e3c4, 0xf1e3c4, 0xd9a868), pattern: 'giraffe', tail: 'tuft', ears: 'pointy', horns: 'ossicones', feet: 'hoof' }), walk: 1.0, run: 9, stride: 2.4, gait: 'trot', shy: 16, height: 5 },
  elephant: { geo: () => animal({ len: 3.6, bodyH: 2.0, bodyW: 1.7, leg: 1.4, legW: 0.3, neck: 0.25, neckTilt: 0.3, head: [0.95, 1.05, 0.95], colors: C(0x7d7670, 0x6e6863, 0x7a736d, 0x7d7670, 0x5a5550), tail: 'tuft', ears: 'big', horns: 'tusks', trunk: true, feet: 'pad' }), walk: 1.0, run: 5, stride: 2.2, gait: 'trot', shy: 0, height: 3.2 },
  lion: { geo: () => animal({ len: 1.8, bodyH: 0.7, bodyW: 0.55, leg: 0.6, legW: 0.08, neck: 0.25, neckTilt: 0.45, head: [0.36, 0.36, 0.44], colors: C(0xc9a063, 0xe0c494, 0xc39a5d, 0xc9a063), mane: 0x7a4a1f, tail: 'tuft', ears: 'round', snout: 0.3, feet: 'paw', ruff: true }), walk: 1.0, run: 13, stride: 1.4, gait: 'trot', shy: 0, height: 1.2 },
  antelope: { geo: () => animal({ len: 1.3, bodyH: 0.55, bodyW: 0.36, leg: 0.8, legW: 0.035, neck: 0.42, neckTilt: 1.0, head: [0.16, 0.2, 0.32], colors: C(0xb77a3e, 0xf3ece0, 0xa86f39, 0xb77a3e), tail: 'short', ears: 'pointy', horns: 'curved', feet: 'hoof' }), walk: 1.1, run: 14, stride: 1.4, gait: 'trot', shy: 24, height: 1.2 },
  camel: { geo: () => animal({ len: 2.4, bodyH: 0.95, bodyW: 0.7, leg: 1.35, legW: 0.08, neck: 0.95, neckTilt: 0.55, head: [0.28, 0.3, 0.55], colors: C(0xc8a06a, 0xbf9660, 0xc39b66, 0xc8a06a, 0x6b5638), hump: 1, tail: 'tuft', ears: 'round', feet: 'hoof', muzzle: 0.8 }), walk: 1.1, run: 6, stride: 2, gait: 'trot', shy: 0, height: 2.2 },
  kangaroo: { geo: () => animal({ len: 1.0, bodyH: 0.75, bodyW: 0.45, leg: 0.45, legW: 0.08, neck: 0.3, neckTilt: 1.3, head: [0.2, 0.22, 0.3], colors: C(0xa8683f, 0xd6b48c, 0x985c36, 0xa8683f), tail: 'thick', ears: 'long', biped: true, bodyTilt: -0.7, feet: 'paw', snout: 0.2 }), walk: 1.2, run: 12, stride: 2.5, gait: 'hop', shy: 18, height: 1.5 },
  reindeer: { geo: () => animal({ len: 1.7, bodyH: 0.72, bodyW: 0.52, leg: 0.85, legW: 0.06, neck: 0.5, neckTilt: 0.85, head: [0.22, 0.26, 0.42], colors: C(0x7a6450, 0xe8e0d2, 0x5c4a3a, 0x8b7560), tail: 'short', ears: 'pointy', horns: 'antlers', feet: 'hoof' }), walk: 1.0, run: 10, stride: 1.4, gait: 'trot', shy: 14, height: 1.5 },
  boar: { geo: () => animal({ len: 1.3, bodyH: 0.7, bodyW: 0.5, leg: 0.4, legW: 0.07, neck: 0.05, neckTilt: 0.1, head: [0.32, 0.36, 0.48], colors: C(0x3b2e24, 0x30251d, 0x2b211a, 0x3b2e24), tail: 'short', ears: 'pointy', horns: 'tusks', snout: 0.3, feet: 'hoof', muzzle: 1.25 }), walk: 0.8, run: 8, stride: 0.8, gait: 'trot', shy: 14, height: 0.9 },
  llama: { geo: () => animal({ len: 1.5, bodyH: 0.75, bodyW: 0.55, leg: 0.85, legW: 0.07, neck: 0.85, neckTilt: 1.25, head: [0.2, 0.24, 0.36], colors: C(0xe9e0d0, 0xe0d6c4, 0xd8ccb8, 0xe9e0d0), wool: 0xe6dccb, tail: 'short', ears: 'long', feet: 'hoof' }), walk: 1.0, run: 6, stride: 1.2, gait: 'trot', shy: 8, height: 1.8 },
  ostrich: { geo: () => animal({ len: 1.1, bodyH: 0.8, bodyW: 0.7, leg: 1.1, legW: 0.05, neck: 0.95, neckTilt: 1.4, head: [0.12, 0.12, 0.2], colors: C(0x1d1a18, 0x1d1a18, 0xe0b8a0, 0xc9a48d, 0xc9a48d), tail: 'bushy', biped: true, snout: 0.4, feet: 'claw', bird: true }), walk: 1.3, run: 14, stride: 2, gait: 'biped', shy: 22, height: 2.4 },
  penguin: { geo: () => animal({ len: 0.72, bodyH: 0.42, bodyW: 0.4, leg: 0.06, legW: 0.05, neck: 0.05, neckTilt: 1.5, head: [0.2, 0.2, 0.2], colors: C(0x15171a, 0xf4f4f0, 0xe8a13a, 0x15171a, 0xe8a13a), biped: true, bodyTilt: -1.35, snout: 0.35, feet: 'claw', bird: true }), walk: 0.35, run: 0.9, stride: 0.14, gait: 'biped', shy: 3, height: 0.8 },
  monkey: { geo: () => animal({ len: 0.6, bodyH: 0.4, bodyW: 0.3, leg: 0.32, legW: 0.04, neck: 0.1, neckTilt: 0.9, head: [0.2, 0.2, 0.18], colors: C(0x5b4632, 0x8a7258, 0x4a3828, 0xc9a88a), tail: 'long', ears: 'round', feet: 'paw', snout: 0.1 }), walk: 0.9, run: 6, stride: 0.5, gait: 'trot', shy: 8, height: 0.6 },
  coyote: { geo: () => animal({ len: 1.0, bodyH: 0.38, bodyW: 0.3, leg: 0.48, legW: 0.04, neck: 0.2, neckTilt: 0.55, head: [0.2, 0.2, 0.3], colors: C(0x9c8463, 0xd6c4a6, 0x8a7457, 0x9c8463), tail: 'bushy', ears: 'pointy', snout: 0.4, feet: 'paw' }), walk: 1.1, run: 10, stride: 0.8, gait: 'trot', shy: 20, height: 0.65 },
  wolf: { geo: () => animal({ len: 1.2, bodyH: 0.45, bodyW: 0.34, leg: 0.55, legW: 0.05, neck: 0.22, neckTilt: 0.55, head: [0.22, 0.22, 0.34], colors: C(0x6b6b6b, 0xcfcac0, 0x5a5a5a, 0x7a7a7a), tail: 'bushy', ears: 'pointy', snout: 0.4, feet: 'paw' }), walk: 1.2, run: 11, stride: 0.95, gait: 'trot', shy: 20, height: 0.8 },
};

// ------------------------------------------------------------------ shared animated material

const SPECIES_PATTERN: Partial<Record<Species, string>> = {
  zebra: 'zebra', giraffe: 'giraffe', cow: 'cow', goat: 'pinto', cat: 'tabby', gingerCat: 'tabby', dalmatian: 'spots',
};
const PATTERN_ID: Record<string, number> = { zebra: 1, giraffe: 2, cow: 3, pinto: 4, tabby: 5, spots: 6 };

function patchAnimShader(mat: THREE.MeshStandardMaterial, gait: 'trot' | 'hop' | 'biped' | 'bird', pattern = 0) {
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute float aPart;
attribute vec3 aPivot;
attribute float aWeight;
attribute vec4 aKnee;
attribute float aPat;
attribute vec4 aAnim; // x: leg phase, y: swing, z: head pitch, w: tail / wing phase
varying vec3 vFurPos;
varying float vPat;
varying float vUpN;
mat3 rotX(float a) { float c = cos(a); float s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
mat3 rotY(float a) { float c = cos(a); float s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
mat3 rotZ(float a) { float c = cos(a); float s = sin(a); return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0); }
`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
int part = int(aPart + 0.5);
float ph = aAnim.x;
float ang = 0.0;
float kneeA = 0.0;
int axis = 0;
${
  gait === 'bird'
    ? `if (part == 7) { ang = sin(aAnim.w) * aAnim.y; axis = 2; }
else if (part == 8) { ang = -sin(aAnim.w) * aAnim.y; axis = 2; }
else if (part == 6) { ang = sin(aAnim.w * 0.5) * 0.15; }`
    : `float off = ${gait === 'hop' ? '0.0' : '3.14159'};
float hopK = ${gait === 'hop' ? '1.4' : '1.0'};
if (part == 1) { ang = sin(ph) * aAnim.y; kneeA = max(0.0, cos(ph)) * aAnim.y * 1.7; }
else if (part == 2) { ang = sin(ph + off) * aAnim.y; kneeA = max(0.0, cos(ph + off)) * aAnim.y * 1.7; }
else if (part == 3) { ang = sin(ph + off) * aAnim.y * hopK; kneeA = max(0.0, cos(ph + off)) * aAnim.y * 1.4; }
else if (part == 4) { ang = sin(ph) * aAnim.y * hopK; kneeA = max(0.0, cos(ph)) * aAnim.y * 1.4; }
else if (part == 5) { ang = aAnim.z + sin(ph * 2.0) * aAnim.y * 0.08; }
else if (part == 6) { ang = sin(aAnim.w) * 0.35; axis = 1; }`
}
float wa = ang * aWeight;
mat3 animR = axis == 0 ? rotX(wa) : axis == 1 ? rotY(wa) : rotZ(wa);
mat3 kneeR = rotX(-kneeA * aKnee.w);
vUpN = objectNormal.y;
objectNormal = animR * (kneeR * objectNormal);
`,
      )
      .replace(
        '#include <begin_vertex>',
        `vec3 transformed = position;
if (aKnee.w > 0.001) transformed = kneeR * (transformed - aKnee.xyz) + aKnee.xyz;
transformed = animR * (transformed - aPivot) + aPivot;
vFurPos = position;
vPat = aPat;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vFurPos;
varying float vPat;
varying float vUpN;
float wlHash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
vec3 wlLin(vec3 c) { return pow(c, vec3(2.2)); }
`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
{
  vec3 fp = vFurPos;
  const int PAT = ${pattern};
  if (vPat > 0.5 && PAT > 0) {
    if (PAT == 1) {
      float st = vPat > 1.5 ? sin(fp.y * 34.0) : sin(fp.z * 40.0 + sin(fp.y * 5.0) * 1.6 + abs(fp.x) * 4.0);
      if (st > 0.05) diffuseColor.rgb = wlLin(vec3(0.07));
    } else if (PAT == 2) {
      float a = sin(fp.z * 12.0 + sin(fp.y * 10.0) * 1.5);
      float b = sin(fp.y * 12.0 + fp.x * 8.0 + sin(fp.z * 10.0) * 1.5);
      if (!(abs(a) < 0.22 || abs(b) < 0.22) && fp.y > 0.9) diffuseColor.rgb = wlLin(vec3(0.6, 0.33, 0.15)) * (0.85 + 0.15 * sin(fp.x * 30.0));
    } else if (PAT == 3) {
      float n = sin(fp.z * 5.5 + 1.2) * sin(fp.y * 7.0 + fp.x * 4.0) + 0.3 * sin(fp.x * 11.0 + fp.z * 9.0);
      if (n > 0.25) diffuseColor.rgb = wlLin(vec3(0.08));
    } else if (PAT == 4) {
      if (sin(fp.z * 4.0 + 0.4) * sin(fp.y * 5.0 - fp.x * 3.0) > 0.3) diffuseColor.rgb = wlLin(vec3(0.95, 0.93, 0.88));
    } else if (PAT == 5) {
      if (sin(fp.z * 30.0 + fp.y * 6.0 + sin(fp.x * 20.0) * 0.8) > 0.45) diffuseColor.rgb *= 0.5;
    } else if (PAT == 6) {
      vec3 q = fp * 8.0;
      vec3 c = floor(q);
      vec3 f = fract(q);
      float h = wlHash(c);
      vec3 o = vec3(wlHash(c + 1.3), wlHash(c + 2.1), wlHash(c + 3.7)) * 0.6 + 0.2;
      if (h > 0.4 && length(f - o) < 0.16 + 0.12 * h) diffuseColor.rgb = wlLin(vec3(0.07));
    }
  }
  // fine fur grain, and shade the underside the way a real coat falls into shadow
  float g = wlHash(floor(fp * vec3(150.0, 150.0, 60.0)));
  diffuseColor.rgb *= 0.9 + 0.16 * g;
  diffuseColor.rgb *= mix(0.68, 1.0, smoothstep(-0.75, 0.35, vUpN));
}`,
      );
  };
  mat.customProgramCacheKey = () => `wildlife2-${gait}-${pattern}`;
}

// ------------------------------------------------------------------ the system

export interface Animal {
  id: number;
  species: Species;
  x: number;
  z: number;
  y: number;
  heading: number;
  speed: number;
  homeX: number;
  homeZ: number;
  roam: number;
  state: 'idle' | 'walk' | 'graze' | 'flee' | 'follow';
  timer: number;
  phase: number;
  tailPhase: number;
  head: number;
  scale: number;
  group: string; // owning cell / pet key
  targetX: number;
  targetZ: number;
  /** pets: where the owner is right now (null = owner not around) */
  follow?: () => { x: number; z: number; heading: number; moving: boolean } | null;
  hidden?: boolean;
  hp?: number;
  dead?: boolean;
  deadTimer?: number;
  /** A player is on its back. */
  ridden?: boolean;
  /** Angry: running at the player. */
  charging?: boolean;
  attackCd?: number;
}

/** Health by species (anything not listed: scales with size). */
const ANIMAL_HP: Partial<Record<Species, number>> = {
  elephant: 900, bear: 320, polarBear: 360, moose: 280, giraffe: 300, camel: 220, horse: 200, cow: 200,
  lion: 220, zebra: 170, boar: 120, kangaroo: 110, wolf: 90, deer: 90, reindeer: 100, ostrich: 110,
};
/** Animals that fight back when hurt (and a few that hunt you when you get close). */
const DANGEROUS: Partial<Record<Species, { dmg: number; hunts: number }>> = {
  lion: { dmg: 26, hunts: 14 },
  bear: { dmg: 30, hunts: 10 },
  polarBear: { dmg: 34, hunts: 12 },
  wolf: { dmg: 14, hunts: 0 },
  boar: { dmg: 16, hunts: 0 },
  elephant: { dmg: 45, hunts: 0 },
  moose: { dmg: 24, hunts: 0 },
  dog: { dmg: 8, hunts: 0 },
  husky: { dmg: 10, hunts: 0 },
  blackLab: { dmg: 9, hunts: 0 },
  terrier: { dmg: 5, hunts: 0 },
  dalmatian: { dmg: 9, hunts: 0 },
};
/** Animals people keep as pets (and you can adopt). */
export const PET_SPECIES: Species[] = ['dog', 'husky', 'blackLab', 'terrier', 'dalmatian', 'cat', 'gingerCat', 'blackCat', 'tortoise'];
export const PET_NAMES: Partial<Record<Species, string>> = {
  dog: 'Dog', husky: 'Husky', blackLab: 'Labrador', terrier: 'Terrier', dalmatian: 'Dalmatian',
  cat: 'Tabby Cat', gingerCat: 'Ginger Cat', blackCat: 'Black Cat', tortoise: 'Tortoise',
};
const isDog = (sp: Species) => sp === 'dog' || sp === 'husky' || sp === 'blackLab' || sp === 'terrier' || sp === 'dalmatian';
/** What you can ride, and how high the saddle is. */
export const RIDEABLE: Partial<Record<Species, { saddle: number; name: string }>> = {
  horse: { saddle: 1.32, name: 'Horse' },
  camel: { saddle: 2.05, name: 'Camel' },
  elephant: { saddle: 3.05, name: 'Elephant' },
  llama: { saddle: 1.15, name: 'Llama' },
  ostrich: { saddle: 1.35, name: 'Ostrich' },
};
export const SPECIES_NAMES: Record<string, string> = {
  polarBear: 'Polar bear',
};
export function speciesInfo(sp: Species) {
  return SPECIES[sp];
}

interface SpeciesMesh {
  mesh: THREE.InstancedMesh;
  anim: THREE.InstancedBufferAttribute;
  cap: number;
}

interface Bird {
  x: number;
  y: number;
  z: number;
  heading: number;
  bank: number;
  flap: number;
  glide: number;
}

interface Flock {
  kind: 'gull' | 'vulture' | 'songbird' | 'pigeon' | 'goose' | 'parrot' | 'flamingo';
  cx: number;
  cz: number;
  alt: number;
  radius: number;
  angle: number;
  speed: number;
  birds: Bird[];
  dirX: number;
  dirZ: number;
  life: number;
}

interface SeaCreature {
  kind: 'dolphin' | 'whale' | 'shark' | 'turtle';
  x: number;
  z: number;
  heading: number;
  speed: number;
  phase: number;
  period: number;
  mesh: THREE.Object3D;
  spout?: THREE.Mesh;
  life: number;
  up?: boolean;
}

const BIRD_DEFS: Record<Flock['kind'], { colors: { body: number; wing: number; beak: number; head?: number }; span: number; flap: number; glide: number }> = {
  gull: { colors: { body: 0xf4f4f2, wing: 0xb9c0c7, beak: 0xe8b23a }, span: 1.2, flap: 9, glide: 0.55 },
  vulture: { colors: { body: 0x2a2522, wing: 0x1f1b18, beak: 0xc9b9a0, head: 0xcf9a8a }, span: 2.2, flap: 5, glide: 0.85 },
  songbird: { colors: { body: 0x7a5a3a, wing: 0x5b4330, beak: 0x2a2a2a, head: 0x8a3a2a }, span: 0.3, flap: 22, glide: 0.1 },
  pigeon: { colors: { body: 0x8d939b, wing: 0x7a8088, beak: 0x2a2a2a, head: 0x5c6a6a }, span: 0.65, flap: 15, glide: 0.25 },
  goose: { colors: { body: 0x6b5e50, wing: 0x5a4f44, beak: 0x1a1a1a, head: 0x111111 }, span: 1.6, flap: 6, glide: 0.2 },
  parrot: { colors: { body: 0x16a34a, wing: 0x1d4ed8, beak: 0xf5e6c8, head: 0xdc2626 }, span: 0.8, flap: 16, glide: 0.2 },
  flamingo: { colors: { body: 0xf49aa8, wing: 0xe8798c, beak: 0x1a1a1a }, span: 1.5, flap: 6, glide: 0.3 },
};

export class WildlifeSystem {
  readonly group = new THREE.Group();
  private animals: Animal[] = [];
  private meshes = new Map<string, SpeciesMesh>();
  private nextId = 1;
  private dummy = new THREE.Object3D();
  private birdMeshes = new Map<Flock['kind'], SpeciesMesh>();
  private flocks: Flock[] = [];
  private sea: SeaCreature[] = [];
  private seaTimer = 0;
  private flockTimer = 0;
  private lowEnd: boolean;
  private seaMats: Record<string, THREE.Material> = {};

  constructor(lowEnd: boolean) {
    this.lowEnd = lowEnd;
    this.group.name = 'wildlife';
  }

  private speciesMesh(sp: Species, far = false): SpeciesMesh {
    const lod = far || this.lowEnd;
    const key = lod ? `${sp}:lo` : sp;
    let m = this.meshes.get(key);
    if (m) return m;
    const info = SPECIES[sp];
    const geo = info.geo()(lod ? 0.5 : 1);
    const cap = sp === 'chicken' || sp === 'sheep' ? 48 : 32;
    const anim = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    anim.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aAnim', anim);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 });
    patchAnimShader(mat, info.gait, PATTERN_ID[SPECIES_PATTERN[sp] ?? ''] ?? 0);
    const mesh = new THREE.InstancedMesh(geo, mat, cap);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.castShadow = !this.lowEnd;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    m = { mesh, anim, cap };
    this.meshes.set(key, m);
    return m;
  }

  private birdMesh(kind: Flock['kind']): SpeciesMesh {
    let m = this.birdMeshes.get(kind);
    if (m) return m;
    const def = BIRD_DEFS[kind];
    const geo = buildFlyingBird(def.colors, def.span);
    const cap = 24;
    const anim = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    anim.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aAnim', anim);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
    patchAnimShader(mat, 'bird');
    const mesh = new THREE.InstancedMesh(geo, mat, cap);
    mesh.count = 0;
    mesh.frustumCulled = false;
    this.group.add(mesh);
    m = { mesh, anim, cap };
    this.birdMeshes.set(kind, m);
    return m;
  }

  add(species: Species, x: number, z: number, group: string, opts: Partial<Animal> = {}): Animal {
    const a: Animal = {
      id: this.nextId++,
      species,
      x,
      z,
      y: groundHeightAt(x, z),
      heading: (this.nextId * 2.39996) % (Math.PI * 2),
      speed: 0,
      homeX: x,
      homeZ: z,
      roam: 18,
      state: 'idle',
      timer: (this.nextId % 7) * 0.6,
      phase: this.nextId,
      tailPhase: this.nextId * 1.3,
      head: 0,
      scale: 0.9 + ((this.nextId * 37) % 20) / 100,
      group,
      targetX: x,
      targetZ: z,
      ...opts,
    };
    this.animals.push(a);
    return a;
  }

  removeGroup(group: string) {
    this.animals = this.animals.filter((a) => a.group !== group);
  }

  count() {
    return this.animals.length;
  }

  clear() {
    this.animals = [];
    this.flocks = [];
    for (const s of this.sea) s.mesh.removeFromParent();
    this.sea = [];
  }

  /** Per-frame: animal AI, flocks of birds and sea life near the player. */
  /** Animals close enough to hear that have something to say, and birds passing over. */
  near(x: number, z: number, reach: number): Animal[] {
    return this.animals.filter((a) => !a.dead && !a.hidden && Math.abs(a.x - x) < reach && Math.abs(a.z - z) < reach);
  }

  flocksNear(x: number, z: number, reach: number): Array<{ kind: string; x: number; y: number; z: number }> {
    return this.flocks.filter((f) => Math.hypot(f.cx - x, f.cz - z) < reach).map((f) => ({ kind: f.kind, x: f.cx, y: f.alt, z: f.cz }));
  }

  /** Called when a dolphin splashes back in or a whale blows. */
  onSurface: ((at: { x: number; y: number; z: number }, big: boolean) => void) | null = null;

  private surface(s: SeaCreature, now: boolean, y: number, big: boolean) {
    if (now && !s.up) this.onSurface?.({ x: s.x, y, z: s.z }, big);
    s.up = now;
  }

  /** Called when an animal is hit. */
  onHurt: ((a: Animal) => void) | null = null;

  /** Called when an angry animal bites, gores or tramples the player. */
  onAttack: ((damage: number, a: Animal) => void) | null = null;

  private hitVolume(a: Animal) {
    const info = SPECIES[a.species];
    return { r: Math.max(0.45, info.height * 0.42) * a.scale, h: info.height * a.scale };
  }

  /** A bullet (or anything small) at a point: hits the nearest animal whose body contains it. */
  damageAt(x: number, y: number, z: number, damage: number, fromX: number, fromZ: number): Animal | null {
    let best: Animal | null = null;
    let bestD = Infinity;
    for (const a of this.animals) {
      if (a.dead || a.hidden || a.ridden) continue;
      const dx = a.x - x;
      const dz = a.z - z;
      if (Math.abs(dx) > 4 || Math.abs(dz) > 4) continue;
      const v = this.hitVolume(a);
      const d = Math.hypot(dx, dz);
      if (d > v.r || y < a.y - 0.1 || y > a.y + v.h + 0.1) continue;
      if (d < bestD) {
        bestD = d;
        best = a;
      }
    }
    if (best) this.damage(best, damage, fromX, fromZ);
    return best;
  }

  /** Everything within a radius (explosions, being run over). Returns the animals hit. */
  damageRadius(x: number, z: number, radius: number, damage: number, maxY = Infinity): Animal[] {
    const out: Animal[] = [];
    for (const a of this.animals) {
      if (a.dead || a.hidden || a.ridden) continue;
      const dx = a.x - x;
      const dz = a.z - z;
      const r = radius + this.hitVolume(a).r * 0.6;
      if (dx * dx + dz * dz > r * r || a.y > maxY) continue;
      this.damage(a, damage, x, z);
      out.push(a);
    }
    return out;
  }

  /** Melee: animals in front of the attacker within reach. */
  meleeHit(x: number, z: number, fwdX: number, fwdZ: number, reach: number, damage: number): Animal[] {
    const out: Animal[] = [];
    for (const a of this.animals) {
      if (a.dead || a.hidden || a.ridden) continue;
      const dx = a.x - x;
      const dz = a.z - z;
      const d = Math.hypot(dx, dz);
      if (d > reach + this.hitVolume(a).r || d < 0.01) continue;
      if ((dx * fwdX + dz * fwdZ) / d < 0.2) continue;
      this.damage(a, damage, x, z);
      out.push(a);
    }
    return out;
  }

  damage(a: Animal, damage: number, fromX: number, fromZ: number) {
    if (a.dead) return;
    const info = SPECIES[a.species];
    if (a.hp === undefined) a.hp = ANIMAL_HP[a.species] ?? Math.max(25, Math.round(info.height * 70));
    a.hp -= damage;
    this.onHurt?.(a);
    if (a.hp <= 0) {
      a.dead = true;
      a.deadTimer = 0;
      a.speed = 0;
      a.charging = false;
      a.follow = undefined;
      a.state = 'idle';
      return;
    }
    // hurt: dangerous animals turn on you, everything else bolts
    if (DANGEROUS[a.species] && !isDog(a.species)) {
      a.charging = true;
      a.timer = 14;
    } else {
      a.state = 'flee';
      a.timer = 6;
      a.heading = Math.atan2(a.x - fromX, a.z - fromZ);
      if (a.follow && isDog(a.species)) {
        // a hurt pet dog defends itself
        a.charging = true;
        a.timer = 5;
      }
    }
  }

  /** The nearest pet without an owner (a household dog or cat). */
  nearestStrayPet(x: number, z: number, maxDist: number): Animal | null {
    let best: Animal | null = null;
    let bestD = maxDist;
    for (const a of this.animals) {
      if (a.dead || a.hidden || a.follow || !PET_SPECIES.includes(a.species)) continue;
      const d = Math.hypot(a.x - x, a.z - z);
      if (d < bestD) {
        bestD = d;
        best = a;
      }
    }
    return best;
  }

  /** The nearest animal you could climb onto. */
  nearestRideable(x: number, z: number, maxDist: number): Animal | null {
    let best: Animal | null = null;
    let bestD = maxDist;
    for (const a of this.animals) {
      if (a.dead || a.hidden || a.ridden || a.follow || !RIDEABLE[a.species]) continue;
      const d = Math.hypot(a.x - x, a.z - z) - this.hitVolume(a).r;
      if (d < bestD) {
        bestD = d;
        best = a;
      }
    }
    return best;
  }

  update(dt: number, px: number, pz: number, threatSpeed: number, elapsed: number, enabled: boolean) {
    this.group.visible = enabled;
    if (!enabled) return;
    const counts = new Map<SpeciesMesh, number>();
    const visR2 = 230 * 230;
    const ox = nearby(px);
    const oz = nearby(pz);
    for (const a of this.animals) {
      if (a.follow && !a.dead) a.hidden = !a.follow();
      const dx = a.x - px;
      const dz = a.z - pz;
      const d2 = dx * dx + dz * dz;
      if (a.dead) {
        a.deadTimer = (a.deadTimer ?? 0) + dt;
        if (a.deadTimer > 150) a.hidden = true;
      }
      if (d2 > visR2 || a.hidden) continue;
      if (!a.dead) this.stepAnimal(a, dt, px, pz, d2, threatSpeed);
      const sm = this.speciesMesh(a.species, d2 > 45 * 45);
      const n = counts.get(sm) ?? 0;
      if (n >= sm.cap) continue;
      counts.set(sm, n + 1);
      const info = SPECIES[a.species];
      let hop = 0;
      if (info.gait === 'hop' && a.speed > 0.2) hop = Math.abs(Math.sin(a.phase * 0.5)) * Math.min(0.9, a.speed * 0.09) * info.height;
      if (a.dead) {
        // lying on its side
        const fall = Math.min(1, (a.deadTimer ?? 0) * 2.5);
        this.dummy.position.set(a.x - ox, a.y + 0.02, a.z - oz);
        this.dummy.rotation.set(0, a.heading, fall * Math.PI * 0.5, 'YXZ');
        this.dummy.scale.setScalar(a.scale);
        this.dummy.updateMatrix();
        sm.mesh.setMatrixAt(n, this.dummy.matrix);
        sm.anim.setXYZW(n, 0, 0, 0.3, 0);
        continue;
      }
      this.dummy.position.set(a.x - ox, a.y + hop, a.z - oz);
      this.dummy.rotation.set(0, a.heading, 0);
      this.dummy.scale.setScalar(a.scale);
      this.dummy.updateMatrix();
      sm.mesh.setMatrixAt(n, this.dummy.matrix);
      const swing = info.gait === 'hop' ? Math.min(0.9, a.speed * 0.25) : Math.min(0.75, a.speed / Math.max(0.5, info.walk) * 0.32);
      sm.anim.setXYZW(n, a.phase, a.speed > 0.05 ? swing : 0, a.head, a.tailPhase);
    }
    for (const sm of this.meshes.values()) {
      sm.mesh.position.set(ox, 0, oz);
      sm.mesh.count = counts.get(sm) ?? 0;
      sm.mesh.instanceMatrix.needsUpdate = true;
      sm.anim.needsUpdate = true;
    }
    this.updateBirds(dt, px, pz, elapsed);
    this.updateSea(dt, px, pz, elapsed);
  }

  private stepAnimal(a: Animal, dt: number, px: number, pz: number, d2: number, threatSpeed: number) {
    const info = SPECIES[a.species];
    a.tailPhase += dt * (a.state === 'flee' || a.charging ? 9 : 2.2);
    if (a.ridden) {
      // the rider moves it; just keep the legs going
      a.y = groundHeightAt(a.x, a.z);
      a.phase += (a.speed / info.stride) * Math.PI * 2 * dt;
      a.head += (-0.1 - a.head) * Math.min(1, dt * 3);
      return;
    }
    // predators stalk anyone who wanders too close
    const danger = DANGEROUS[a.species];
    if (danger && danger.hunts > 0 && !a.charging && !a.follow && d2 < danger.hunts * danger.hunts) {
      a.charging = true;
      a.timer = 10;
    }
    if (a.charging) {
      a.timer -= dt;
      a.attackCd = Math.max(0, (a.attackCd ?? 0) - dt);
      const ddx = px - a.x;
      const ddz = pz - a.z;
      const dist = Math.hypot(ddx, ddz);
      if (a.timer <= 0 || dist > 70) {
        a.charging = false;
        a.state = 'idle';
        a.timer = 3;
      } else {
        a.heading = dampAngle(a.heading, Math.atan2(ddx, ddz), 6, dt);
        const reach = this.hitVolume(a).r + 0.9;
        const want = dist > reach ? info.run : 0;
        a.speed += (want - a.speed) * Math.min(1, dt * 4);
        if (dist <= reach + 0.3 && (a.attackCd ?? 0) <= 0) {
          a.attackCd = 1.3;
          this.onAttack?.(danger?.dmg ?? 10, a);
        }
        a.x += Math.sin(a.heading) * a.speed * dt;
        a.z += Math.cos(a.heading) * a.speed * dt;
        a.y = groundHeightAt(a.x, a.z);
        a.phase += (a.speed / info.stride) * Math.PI * 2 * dt;
        a.head += (-0.2 - a.head) * Math.min(1, dt * 4);
        return;
      }
    }
    if (a.follow) {
      const o = a.follow();
      if (!o) {
        a.speed = 0;
        a.state = 'idle';
      } else {
        // trot along at heel, a step behind and to the side of the owner
        const tx = o.x - Math.sin(o.heading) * 1.1 + Math.cos(o.heading) * 0.7;
        const tz = o.z - Math.cos(o.heading) * 1.1 - Math.sin(o.heading) * 0.7;
        const ddx = tx - a.x;
        const ddz = tz - a.z;
        const dist = Math.hypot(ddx, ddz);
        if (dist > 40) {
          a.x = tx;
          a.z = tz;
        }
        const want = dist > 0.35 ? Math.min(info.run, dist * 2.2) : 0;
        a.speed += (want - a.speed) * Math.min(1, dt * 6);
        if (dist > 0.2) a.heading = dampAngle(a.heading, Math.atan2(ddx, ddz), 8, dt);
        else if (!o.moving) a.heading = dampAngle(a.heading, o.heading, 3, dt);
        a.x += Math.sin(a.heading) * a.speed * dt;
        a.z += Math.cos(a.heading) * a.speed * dt;
        a.y = groundHeightAt(a.x, a.z);
        a.phase += (a.speed / info.stride) * Math.PI * 2 * dt;
        a.head = a.speed < 0.1 ? Math.sin(a.tailPhase * 0.3) * 0.15 : -0.05;
      }
      return;
    }
    // Flee from the player when they get close (sooner if they are driving fast)
    const fleeR = info.shy * (1 + Math.min(2, threatSpeed / 10));
    if (info.shy > 0 && d2 < fleeR * fleeR && a.state !== 'flee') {
      a.state = 'flee';
      a.timer = 3 + (a.id % 3);
      a.heading = Math.atan2(a.x - px, a.z - pz) + ((a.id % 5) - 2) * 0.15;
    }
    a.timer -= dt;
    let want = 0;
    if (a.state === 'flee') {
      want = info.run;
      if (a.timer <= 0) {
        a.state = 'idle';
        a.timer = 2;
        a.homeX = a.x;
        a.homeZ = a.z;
      }
    } else if (a.state === 'walk') {
      const ddx = a.targetX - a.x;
      const ddz = a.targetZ - a.z;
      const dist = Math.hypot(ddx, ddz);
      a.heading = dampAngle(a.heading, Math.atan2(ddx, ddz), 2.5, dt);
      want = info.walk;
      if (dist < 1 || a.timer <= 0) {
        a.state = a.id % 2 === 0 ? 'graze' : 'idle';
        a.timer = 3 + (a.id % 5) * 1.3;
      }
    } else if (a.timer <= 0) {
      // pick somewhere new within the home range
      const ang = (a.phase * 1.7 + a.id) % (Math.PI * 2);
      const r = a.roam * (0.3 + ((a.id * 13 + Math.floor(a.phase)) % 10) / 14);
      a.targetX = a.homeX + Math.cos(ang) * r;
      a.targetZ = a.homeZ + Math.sin(ang) * r;
      a.state = 'walk';
      a.timer = 12;
    }
    a.speed += (want - a.speed) * Math.min(1, dt * (a.state === 'flee' ? 5 : 2));
    if (a.speed > 0.02) {
      const nx = a.x + Math.sin(a.heading) * a.speed * dt;
      const nz = a.z + Math.cos(a.heading) * a.speed * dt;
      if (landFactorAt(nx, nz) > 0.88 || a.species === 'penguin') {
        a.x = nx;
        a.z = nz;
      } else {
        a.heading += Math.PI * 0.6; // don't wander into the sea
      }
      a.y = groundHeightAt(a.x, a.z);
      a.phase += (a.speed / info.stride) * Math.PI * 2 * dt;
    }
    const headTarget = a.state === 'graze' ? 0.85 : a.state === 'flee' ? -0.15 : 0;
    a.head += (headTarget - a.head) * Math.min(1, dt * 2.5);
  }

  /** Add the land animals that belong in this spot of the world (called by the countryside). */
  static herdFor(biome: string, lat: number, lon: number, seed: number): Species[] {
    const pick = <T,>(arr: T[]) => arr[seed % arr.length];
    const africa = lon > -20 && lon < 52 && lat < 35 && lat > -36;
    const americaN = lon < -50 && lat > 15;
    const americaS = lon < -30 && lat <= 15;
    const australia = lon > 112 && lat < -10;
    const asia = lon > 52 && lat > 0;
    switch (biome) {
      case 'savanna':
        if (africa) return pick([['zebra', 'zebra', 'zebra', 'zebra'], ['giraffe', 'giraffe'], ['elephant', 'elephant', 'elephant'], ['antelope', 'antelope', 'antelope', 'antelope', 'antelope'], ['lion', 'lion'], ['ostrich', 'ostrich']] as Species[][]);
        if (australia) return ['kangaroo', 'kangaroo', 'kangaroo'];
        if (americaS) return pick([['llama', 'llama'], ['deer', 'deer']] as Species[][]);
        if (asia) return pick([['elephant', 'elephant'], ['deer', 'deer', 'deer'], ['monkey', 'monkey', 'monkey']] as Species[][]);
        return ['antelope', 'antelope'];
      case 'rainforest':
        if (africa) return pick([['monkey', 'monkey', 'monkey'], ['elephant'], ['boar', 'boar']] as Species[][]);
        if (asia || australia) return pick([['monkey', 'monkey', 'monkey'], ['elephant', 'elephant'], ['boar']] as Species[][]);
        return pick([['monkey', 'monkey', 'monkey'], ['boar', 'boar']] as Species[][]);
      case 'desert':
        if (americaN) return pick([['coyote', 'coyote'], ['rabbit', 'rabbit']] as Species[][]);
        if (americaS) return ['llama', 'llama'];
        return pick([['camel', 'camel', 'camel'], ['camel', 'camel'], ['fox']] as Species[][]);
      case 'redDesert':
        return pick([['kangaroo', 'kangaroo', 'kangaroo', 'kangaroo'], ['ostrich', 'ostrich'], ['camel']] as Species[][]);
      case 'boreal':
        return pick([['moose'], ['bear'], ['deer', 'deer', 'deer'], ['wolf', 'wolf', 'wolf'], ['fox']] as Species[][]);
      case 'temperate':
        if (australia) return ['kangaroo', 'kangaroo'];
        return pick([['deer', 'deer', 'deer'], ['fox'], ['rabbit', 'rabbit', 'rabbit'], ['boar', 'boar'], ['horse', 'horse']] as Species[][]);
      case 'mediterranean':
        return pick([['goat', 'goat', 'goat'], ['rabbit', 'rabbit'], ['boar'], ['deer', 'deer']] as Species[][]);
      case 'steppe':
        return pick([['horse', 'horse', 'horse', 'horse'], ['antelope', 'antelope', 'antelope'], ['wolf', 'wolf'], ['camel', 'camel']] as Species[][]);
      case 'tundra':
        return pick([['reindeer', 'reindeer', 'reindeer', 'reindeer', 'reindeer'], ['fox'], ['wolf', 'wolf']] as Species[][]);
      case 'ice':
        return lat < -60 ? ['penguin', 'penguin', 'penguin', 'penguin', 'penguin', 'penguin'] : ['polarBear'];
      default:
        return ['rabbit'];
    }
  }

  // -------------------------------------------------------------- birds

  private updateBirds(dt: number, px: number, pz: number, elapsed: number) {
    this.flockTimer -= dt;
    const maxFlocks = this.lowEnd ? 2 : 4;
    this.flocks = this.flocks.filter((f) => {
      f.life -= dt;
      return f.life > 0 && Math.hypot(f.cx - px, f.cz - pz) < 700;
    });
    if (this.flockTimer <= 0 && this.flocks.length < maxFlocks) {
      this.flockTimer = 4;
      this.spawnFlock(px, pz, elapsed);
    }
    const counts = new Map<Flock['kind'], number>();
    for (const f of this.flocks) {
      const def = BIRD_DEFS[f.kind];
      const sm = this.birdMesh(f.kind);
      if (f.kind === 'goose') {
        // V-formation flying straight across the sky
        f.cx += f.dirX * f.speed * dt;
        f.cz += f.dirZ * f.speed * dt;
      } else {
        f.angle += (f.speed / f.radius) * dt;
      }
      const heading = f.kind === 'goose' ? Math.atan2(f.dirX, f.dirZ) : f.angle + Math.PI / 2;
      for (let i = 0; i < f.birds.length; i++) {
        const b = f.birds[i];
        let tx: number;
        let ty: number;
        let tz: number;
        if (f.kind === 'goose') {
          const row = Math.ceil(i / 2);
          const side = i % 2 === 0 ? 1 : -1;
          tx = f.cx - f.dirX * row * 2.2 + f.dirZ * side * row * 1.8;
          tz = f.cz - f.dirZ * row * 2.2 - f.dirX * side * row * 1.8;
          ty = f.alt;
        } else {
          const a2 = f.angle + i * 0.42;
          const r = f.radius * (0.7 + ((i * 37) % 10) / 22);
          tx = f.cx + Math.cos(a2) * r;
          tz = f.cz + Math.sin(a2) * r;
          ty = f.alt + Math.sin(elapsed * 0.6 + i) * 3;
        }
        const ox = b.x;
        const oz = b.z;
        b.x += (tx - b.x) * Math.min(1, dt * 1.6);
        b.y += (ty - b.y) * Math.min(1, dt * 1.2);
        b.z += (tz - b.z) * Math.min(1, dt * 1.6);
        const vx = b.x - ox;
        const vz = b.z - oz;
        const h = Math.abs(vx) + Math.abs(vz) > 1e-4 ? Math.atan2(vx, vz) : heading;
        const turn = Math.atan2(Math.sin(h - b.heading), Math.cos(h - b.heading));
        b.heading = h;
        b.bank += (-turn * 18 - b.bank) * Math.min(1, dt * 3);
        // flap in bursts, glide between
        const gliding = Math.sin(elapsed * 0.7 + i * 1.9) < def.glide * 2 - 1;
        b.flap += dt * (gliding ? 1 : def.flap);
        b.glide = gliding ? 0.08 : 0.75;
        const n = counts.get(f.kind) ?? 0;
        if (n >= sm.cap) continue;
        counts.set(f.kind, n + 1);
        this.dummy.position.set(b.x, b.y, b.z);
        this.dummy.rotation.set(0, b.heading, THREE.MathUtils.clamp(b.bank, -0.7, 0.7), 'YXZ');
        this.dummy.scale.setScalar(1);
        this.dummy.updateMatrix();
        sm.mesh.setMatrixAt(n, this.dummy.matrix);
        sm.anim.setXYZW(n, 0, b.glide, 0, b.flap);
      }
    }
    for (const [k, sm] of this.birdMeshes) {
      sm.mesh.count = counts.get(k) ?? 0;
      sm.mesh.instanceMatrix.needsUpdate = true;
      sm.anim.needsUpdate = true;
    }
  }

  private spawnFlock(px: number, pz: number, elapsed: number) {
    const lat = 5.556 - pz / 2000;
    const lon = -0.197 + px / 2000;
    const seed = Math.floor(elapsed * 7 + px * 0.01 + pz * 0.013);
    const ang = (seed * 2.39996) % (Math.PI * 2);
    const cx = px + Math.cos(ang) * 120;
    const cz = pz + Math.sin(ang) * 120;
    const land = landFactorAt(cx, cz);
    let kind: Flock['kind'];
    const a = Math.abs(lat);
    if (land < 0.9) kind = 'gull';
    else if (seed % 5 === 0 && a > 25 && a < 60) kind = 'goose';
    else if ((lat < 20 && lat > -30 && lon > -20 && lon < 50) || (lat > 15 && lat < 35 && lon > 30 && lon < 75)) kind = seed % 3 === 0 ? 'songbird' : seed % 7 === 0 ? 'flamingo' : 'vulture';
    else if (a < 18) kind = seed % 2 === 0 ? 'parrot' : 'songbird';
    else kind = seed % 3 === 0 ? 'pigeon' : 'songbird';
    const count = kind === 'vulture' ? 4 + (seed % 3) : kind === 'goose' ? 9 : kind === 'songbird' ? 10 : kind === 'pigeon' ? 12 : 7;
    const alt = (kind === 'vulture' ? 55 : kind === 'goose' ? 70 : kind === 'pigeon' ? 18 : kind === 'songbird' ? 14 : 30) + groundHeightAt(cx, cz);
    const birds: Bird[] = [];
    for (let i = 0; i < count; i++) birds.push({ x: cx + (i % 4) * 3, y: alt, z: cz + i * 1.5, heading: 0, bank: 0, flap: i, glide: 0.6 });
    const dir = ang + Math.PI * 0.5;
    this.flocks.push({
      kind,
      cx,
      cz,
      alt,
      radius: kind === 'vulture' ? 40 : kind === 'songbird' ? 12 : 25,
      angle: 0,
      speed: kind === 'vulture' ? 7 : kind === 'goose' ? 14 : 10,
      birds,
      dirX: Math.sin(dir),
      dirZ: Math.cos(dir),
      life: kind === 'goose' ? 50 : 70,
    });
  }

  // -------------------------------------------------------------- sea life

  private seaMat(key: string, color: number) {
    let m = this.seaMats[key];
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.05, vertexColors: key === 'sea' });
      this.seaMats[key] = m;
    }
    return m;
  }

  private seaGeo: Partial<Record<SeaCreature['kind'], { body: THREE.BufferGeometry; fluke?: THREE.BufferGeometry }>> = {};

  private makeSeaMesh(kind: SeaCreature['kind']): { obj: THREE.Object3D; spout?: THREE.Mesh } {
    const geo = (this.seaGeo[kind] ??= buildSeaCreature(kind));
    const mat = this.seaMat('sea', 0xffffff) as THREE.MeshStandardMaterial;
    const g = new THREE.Group();
    g.add(new THREE.Mesh(geo.body, mat));
    if (kind === 'whale') {
      const fluke = new THREE.Mesh(geo.fluke!, mat);
      fluke.position.set(0, 0, -7.5);
      fluke.name = 'fluke';
      g.add(fluke);
      const spout = new THREE.Mesh(
        new THREE.ConeGeometry(0.9, 5, 10, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false }),
      );
      spout.rotation.x = Math.PI;
      spout.position.set(0, 4, 3.5);
      spout.visible = false;
      g.add(spout);
      return { obj: g, spout };
    }
    return { obj: g };
  }

  private updateSea(dt: number, px: number, pz: number, elapsed: number) {
    this.seaTimer -= dt;
    const maxSea = this.lowEnd ? 4 : 8;
    this.sea = this.sea.filter((s) => {
      s.life -= dt;
      const keep = s.life > 0 && Math.hypot(s.x - px, s.z - pz) < 420;
      if (!keep) s.mesh.removeFromParent();
      return keep;
    });
    if (this.seaTimer <= 0 && this.sea.length < maxSea) {
      this.seaTimer = 1.5;
      const seed = Math.floor(elapsed * 13);
      const ang = (seed * 2.39996) % (Math.PI * 2);
      const r = 60 + (seed % 5) * 25;
      const x = px + Math.cos(ang) * r;
      const z = pz + Math.sin(ang) * r;
      if (landFactorAt(x, z) < 0.05 && groundHeightAt(x, z) < -2) {
        const lat = 5.556 - z / 2000;
        const roll = seed % 10;
        const kind: SeaCreature['kind'] = roll < 5 ? 'dolphin' : roll < 7 ? 'shark' : roll < 9 ? 'turtle' : 'whale';
        const n = kind === 'dolphin' ? 4 : 1;
        const heading = ang + Math.PI * 0.5 + (Math.abs(lat) > 50 ? 0 : 0.3);
        for (let i = 0; i < n; i++) {
          const { obj, spout } = this.makeSeaMesh(kind);
          this.group.add(obj);
          this.sea.push({
            kind,
            x: x + i * 3,
            z: z + (i % 2) * 4,
            heading,
            speed: kind === 'dolphin' ? 7 : kind === 'whale' ? 2.2 : kind === 'shark' ? 3.5 : 1,
            phase: i * 0.8,
            period: kind === 'dolphin' ? 2.6 : kind === 'whale' ? 14 : 6,
            mesh: obj,
            spout,
            life: 60,
          });
        }
      }
    }
    const SEA_Y = -0.36;
    for (const s of this.sea) {
      s.phase += dt;
      if (s.kind === 'shark') s.heading += dt * 0.25; // circling
      const nx = s.x + Math.sin(s.heading) * s.speed * dt;
      const nz = s.z + Math.cos(s.heading) * s.speed * dt;
      if (landFactorAt(nx, nz) > 0.2) s.heading += Math.PI * 0.5;
      else {
        s.x = nx;
        s.z = nz;
      }
      let y = SEA_Y;
      let pitch = 0;
      if (s.kind === 'dolphin') {
        // leap clear of the water every few seconds
        const t = (s.phase % s.period) / s.period;
        const arc = t < 0.42 ? Math.sin((t / 0.42) * Math.PI) : -0.4 * Math.sin(((t - 0.42) / 0.58) * Math.PI);
        y = SEA_Y - 0.35 + arc * 1.8;
        this.surface(s, t > 0.4 && t < 0.6, y, false);
        pitch = t < 0.42 ? -Math.cos((t / 0.42) * Math.PI) * 0.7 : 0.15;
      } else if (s.kind === 'whale') {
        const t = (s.phase % s.period) / s.period;
        y = SEA_Y - 1.6 + Math.sin(t * Math.PI * 2) * 0.8;
        pitch = Math.cos(t * Math.PI * 2) * 0.08;
        if (s.spout) {
          const on = t > 0.2 && t < 0.3;
          this.surface(s, on, y, true);
          s.spout.visible = on;
          if (on) s.spout.scale.setScalar(0.4 + ((t - 0.2) / 0.1) * 0.8);
        }
        const fluke = s.mesh.getObjectByName('fluke');
        if (fluke) fluke.rotation.x = Math.sin(s.phase * 0.8) * 0.25;
      } else if (s.kind === 'shark') {
        y = SEA_Y - 0.2;
      } else {
        y = SEA_Y - 0.05 + Math.sin(s.phase * 0.7) * 0.05;
      }
      s.mesh.position.set(s.x, y, s.z);
      s.mesh.rotation.set(pitch, s.heading, 0, 'YXZ');
    }
  }
}

function dampAngle(a: number, b: number, k: number, dt: number) {
  const d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + d * (1 - Math.exp(-k * dt));
}
