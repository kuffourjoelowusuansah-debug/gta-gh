// Realistic pedestrian appearance: real-world skin tones, everyday clothing colours,
// hairstyles, heights and builds, weighted by the region a crowd is standing in.

import type { CityCulture } from './earthGeo';
import type { CharacterLook, HairStyle } from './models';

/** Natural human skin tones, darkest to lightest. */
export const SKIN_TONES = [
  0x3b2219, 0x4a2c1d, 0x5c3a24, 0x6f4329, 0x7d4a2b, 0x8d5524, 0xa0673f, 0xb57b4f, 0xc68642, 0xd8a47f, 0xe0ac69, 0xeac09a,
  0xf1c27d, 0xf3d1b8, 0xffdbac,
];

const HAIR_DARK = [0x0b0b0b, 0x16110d, 0x2b1a10, 0x3b2614];
const HAIR_ANY = [0x0b0b0b, 0x2b1a10, 0x4a2f1b, 0x7a5230, 0xa6814f, 0xc8a165, 0x7c2d12];
const HAIR_GREY = [0x6b7280, 0x9ca3af, 0xd1d5db];

const TOPS_WARM = [0xf5f5f4, 0x93c5fd, 0x1e3a8a, 0x6b7280, 0x111827, 0x556b2f, 0x7f1d1d, 0xd6c7a1, 0xca8a04, 0x0f766e, 0xf9a8d4, 0xb91c1c, 0xfde68a, 0x059669, 0xea580c];
const TOPS_COOL = [0x1f2937, 0x374151, 0x111827, 0x3f3f46, 0x1e3a8a, 0x78350f, 0x4b5563, 0x7f1d1d, 0x14532d, 0x9ca3af, 0xd6c7a1];
const BOTTOMS = [0x1e3a5f, 0x2b4a6f, 0x22344d, 0x111111, 0xa89270, 0x4b5563, 0x5b4636, 0xd6c7a1, 0x1f2937];
const SKIRTS = [0x1f2937, 0x7f1d1d, 0x1e3a8a, 0xca8a04, 0x0f766e, 0x6b21a8, 0xd6c7a1, 0xb45309];
const SHOES = [0x111111, 0x2b211b, 0x4a3426, 0xf5f5f4, 0x6b7280, 0x7c2d12, 0x1e3a8a];
const EYES = [0x2b1a10, 0x2b1a10, 0x3b2614, 0x4a3426, 0x3f6212, 0x1e40af, 0x6b7280];

/** Indices into SKIN_TONES that are most typical locally (the rest of the crowd is mixed). */
const LOCAL_SKIN_RANGE: Record<CityCulture, [number, number]> = {
  'west-africa': [0, 5],
  'east-africa': [0, 6],
  'southern-africa': [0, 7],
  'north-africa': [5, 11],
  'middle-east': [6, 12],
  'south-asia': [3, 9],
  'latin-america': [5, 13],
  'east-asia': [9, 14],
  'southeast-asia': [6, 11],
  europe: [9, 14],
  'north-america': [4, 14],
  oceania: [8, 14],
};

const COOL_CLIMATE = new Set<CityCulture>(['europe', 'north-america']);

/** Small deterministic PRNG so the same seed always produces the same person. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface PersonAppearance {
  shirt: number;
  pants: number;
  skin: number;
  hair: number;
  sunglasses: boolean;
  look: CharacterLook;
}

function pick<T>(rng: () => number, arr: readonly T[]): T {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

export function pickSkinTone(rng: () => number, culture: CityCulture): number {
  // ~70% locally typical, ~30% anyone (cities are diverse)
  if (rng() < 0.7) {
    const [lo, hi] = LOCAL_SKIN_RANGE[culture];
    return SKIN_TONES[lo + Math.floor(rng() * (hi - lo + 1))];
  }
  return pick(rng, SKIN_TONES);
}

export function pickHairColor(rng: () => number, skin: number, older: boolean): number {
  if (older && rng() < 0.6) return pick(rng, HAIR_GREY);
  const idx = SKIN_TONES.indexOf(skin);
  return idx >= 10 && rng() < 0.6 ? pick(rng, HAIR_ANY) : pick(rng, HAIR_DARK);
}

export function randomPerson(seed: number, culture: CityCulture = 'west-africa'): PersonAppearance {
  const rng = mulberry32(seed * 2654435761);
  const female = rng() < 0.5;
  const older = rng() < 0.18;
  const skin = pickSkinTone(rng, culture);
  const hair = pickHairColor(rng, skin, older);
  const cool = COOL_CLIMATE.has(culture);
  const skirt = female && rng() < 0.38;

  const femaleStyles: HairStyle[] = ['long', 'long', 'ponytail', 'bun', 'braids', 'afro', 'short'];
  const maleStyles: HairStyle[] = ['short', 'short', 'buzz', 'buzz', 'afro', 'bald', 'ponytail'];
  let hairStyle = pick(rng, female ? femaleStyles : maleStyles);
  if (older && !female && rng() < 0.4) hairStyle = 'bald';

  // Adult heights: men ~1.65-1.90 m, women ~1.55-1.78 m (rig is ~1.78 m at scale 1)
  const height = female ? 0.88 + rng() * 0.12 : 0.93 + rng() * 0.14;
  const build = 0.9 + rng() * (rng() < 0.2 ? 0.28 : 0.14);

  return {
    shirt: pick(rng, cool ? TOPS_COOL : TOPS_WARM),
    pants: skirt ? pick(rng, SKIRTS) : pick(rng, BOTTOMS),
    skin,
    hair,
    sunglasses: !cool && rng() < 0.14,
    look: {
      female,
      height,
      build,
      hairStyle,
      skirt,
      shoeColor: pick(rng, SHOES),
      beltColor: rng() < 0.5 ? 0x2a1d14 : 0x111111,
      longSleeves: cool ? rng() < 0.8 : rng() < 0.2,
      hasBeard: !female && rng() < 0.28,
      eyeColor: SKIN_TONES.indexOf(skin) >= 11 ? pick(rng, EYES) : 0x2b1a10,
    },
  };
}
