#!/usr/bin/env node
/**
 * Builds the game's people from the MakeHuman base mesh (CC0).
 *
 *   NODE_USE_ENV_PROXY=1 node scripts/build-human-models.mjs [name ...]
 *
 * Downloads the MakeHuman hm08 base mesh, its shape targets, the default skeleton and its skin
 * weights (all released as CC0 by the MakeHuman team). Each person in PEOPLE below then gets:
 *   - their own ancestry, age, build and facial features from the targets,
 *   - their own hair, beard, hat or scarf, and glasses, shaped here over their own head,
 *   - clothes with real sleeves, hems, collars, skirts or robes, lifted off the body,
 *   - lip and iris colours baked into vertex colours (brows and skin detail come from the shader),
 *   - a simplified mesh for the crowd; the two leads also keep a detailed one.
 *
 * Writes public/models/people.bin (format described in src/game/humanModels.ts) and, for the
 * portraits, a detailed copy of everybody in node_modules/.cache/makehuman/people-hi.bin.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { MeshoptSimplifier } from 'meshoptimizer';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const CACHE = path.join(ROOT, 'node_modules/.cache/makehuman');
const OUT = path.join(ROOT, 'public/models');
const MH = 'https://raw.githubusercontent.com/makehumancommunity/makehuman/master/makehuman/data/';
const MPFB = 'https://raw.githubusercontent.com/makehumancommunity/mpfb2/master/src/mpfb/data/';

async function cached(url, name) {
  fs.mkdirSync(CACHE, { recursive: true });
  const file = path.join(CACHE, name);
  if (!fs.existsSync(file)) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
    fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  }
  return fs.readFileSync(file);
}

// ---------------------------------------------------------------- source data
const objText = (await cached(MH + '3dobjs/base.obj', 'base.obj')).toString();
const skel = JSON.parse((await cached(MH + 'rigs/default.mhskel', 'default.mhskel')).toString());
const weightsJson = JSON.parse((await cached(MH + 'rigs/default_weights.mhw', 'default_weights.mhw')).toString());
const target = async (name) =>
  zlib.gunzipSync(await cached(MPFB + 'targets/' + name + '.target.gz', name.replace(/\//g, '_') + '.target.gz')).toString();

const basePos = [];
const faces = []; // { v: number[], group: string }
{
  let group = 'body';
  for (const line of objText.split('\n')) {
    if (line.startsWith('v ')) {
      const p = line.split(/\s+/);
      basePos.push(+p[1], +p[2], +p[3]);
    } else if (line.startsWith('g ')) {
      group = line.slice(2).trim();
    } else if (line.startsWith('f ')) {
      const v = line
        .slice(2)
        .trim()
        .split(/\s+/)
        .map((t) => parseInt(t.split('/')[0], 10) - 1);
      faces.push({ v, group });
    }
  }
}
const VCOUNT = basePos.length / 3;

function applyTarget(pos, text, w) {
  for (const line of text.split('\n')) {
    if (!line || line[0] === '#') continue;
    const p = line.trim().split(/\s+/);
    if (p.length < 4) continue;
    const i = +p[0];
    pos[i * 3] += +p[1] * w;
    pos[i * 3 + 1] += +p[2] * w;
    pos[i * 3 + 2] += +p[3] * w;
  }
}

// Bones the game drives; everything else is folded into its nearest kept ancestor.
const KEEP = new Set([
  'root', 'spine05', 'spine04', 'spine03', 'spine02', 'spine01', 'neck01', 'neck02', 'neck03', 'head',
  ...['L', 'R'].flatMap((s) => [
    `clavicle.${s}`, `shoulder01.${s}`, `upperarm01.${s}`, `upperarm02.${s}`, `lowerarm01.${s}`,
    `lowerarm02.${s}`, `wrist.${s}`, `pelvis.${s}`, `upperleg01.${s}`, `upperleg02.${s}`,
    `lowerleg01.${s}`, `lowerleg02.${s}`, `foot.${s}`,
    // hands: metacarpals and every finger joint so fingers can curl around a grip
    ...[1, 2, 3, 4].map((m) => `metacarpal${m}.${s}`),
    ...[1, 2, 3, 4, 5].flatMap((f) => [1, 2, 3].map((j) => `finger${f}-${j}.${s}`)),
  ]),
]);
const boneDefs = skel.bones;
const keptOf = (name) => {
  let n = name;
  while (n && !KEEP.has(n)) n = boneDefs[n]?.parent;
  return n ?? 'root';
};


const SKIN = 0, TOP = 1, INNER = 2, BOTTOM = 3, SHOES = 4, HAIR = 5, EYE = 6, DARK = 7, GEAR = 8;
const CLASS_NAMES = ['skin', 'top', 'inner', 'bottom', 'shoes', 'hair', 'eye', 'dark', 'gear'];

// ---------------------------------------------------------------- who there is
// race: [african, asian, european]. face: MakeHuman feature targets ('*' = both sides).
// skin: which of the game's skin tones (0 dark .. 14 light) suit them. only: where they live, if not everywhere.
const M = 'male', F = 'female';
const PEOPLE = [
  { id: 'kwame', lead: true, g: M, race: [1, 0, 0], age: 0, muscle: 0.5, height: 1.82, face: { 'chin/chin-width-incr': 0.3 }, hair: 'fade', top: 'jacket', sleeve: 'long', bottom: 'jeans', skin: [0, 7] },
  { id: 'abena', lead: true, g: F, race: [1, 0, 0], age: 0, muscle: 0, height: 1.7, face: { 'cheek/*-cheek-bones-incr': 0.5 }, hair: 'braids', top: 'tee', sleeve: 'short', bottom: 'jeans', skin: [0, 7] },

  { id: 'm-fade', g: M, race: [1, 0, 0], age: 0.1, muscle: 0.7, height: 1.8, face: { 'head/head-square': 0.6, 'nose/nose-width2-incr': 0.6, 'mouth/mouth-scale-horiz-incr': 0.4 }, hair: 'fade', top: 'tee', sleeve: 'short', bottom: 'jeans', skin: [0, 6] },
  { id: 'm-locs', g: M, race: [0.85, 0, 0.15], age: 0.05, muscle: -0.5, weight: -0.6, height: 1.85, face: { 'head/head-oval': 0.8, 'chin/chin-height-incr': 0.5, 'nose/nose-scale-vert-incr': 0.4 }, hair: 'locs', beard: 0.5, top: 'hoodie', sleeve: 'long', bottom: 'baggy', skin: [0, 8] },
  { id: 'm-elder', g: M, race: [1, 0, 0], age: 0.95, weight: 0.45, height: 1.72, face: { 'head/head-round': 0.6, 'nose/nose-scale-horiz-incr': 0.6, 'eyes/*-eye-bag-incr': 0.7 }, hair: 'bald', beard: 1, grey: true, gear: 'kufi', top: 'robe', sleeve: 'long', bottom: 'robe', skin: [0, 6], only: ['west-africa', 'east-africa', 'north-africa', 'middle-east'] },
  { id: 'm-stocky', g: M, race: [0.8, 0, 0.2], age: 0.4, weight: 1.05, height: 1.71, face: { 'head/head-fat-incr': 0.8, 'neck/neck-double-incr': 0.5, 'nose/nose-flaring-incr': 0.6 }, hair: 'buzz', beard: 0.6, top: 'shirt', sleeve: 'short', bottom: 'chinos', skin: [0, 8] },
  { id: 'm-flat', g: M, race: [0.9, 0, 0.1], age: 0, weight: -0.3, height: 1.76, face: { 'head/head-rectangular': 0.8, 'ears/*-ear-scale-incr': 0.6, 'chin/chin-prominent-incr': 0.5 }, hair: 'hightop', top: 'tee', sleeve: 'short', bottom: 'shorts', skin: [0, 7] },
  { id: 'm-office', g: M, race: [0.95, 0, 0.05], age: 0.35, weight: 0.1, height: 1.77, face: { 'head/head-triangular': 0.6, 'nose/nose-scale-horiz-incr': 0.4, 'mouth/mouth-lowerlip-volume-incr': 0.5, 'forehead/forehead-scale-vert-incr': 0.5 }, hair: 'buzz', beard: 0.5, glasses: true, top: 'shirt', sleeve: 'long', bottom: 'chinos', skin: [0, 7] },
  { id: 'm-twists', g: M, race: [1, 0, 0], age: 0, muscle: 0.3, height: 1.74, face: { 'head/head-diamond': 0.7, 'eyes/*-eye-scale-incr': 0.5, 'chin/chin-triangle': 0.5 }, hair: 'wavy', top: 'hoodie', sleeve: 'long', bottom: 'jeans', skin: [0, 7] },
  { id: 'm-fringe', g: M, race: [0, 1, 0], age: 0, weight: -0.5, height: 1.75, face: { 'head/head-oval': 0.5, 'eyes/*-eye-epicanthus-in': 0.6 }, hair: 'fringe', top: 'jacket', sleeve: 'long', bottom: 'chinos', skin: [8, 14], only: ['east-asia', 'southeast-asia', 'north-america', 'oceania'] },
  { id: 'm-grandad', g: M, race: [0, 1, 0], age: 1, weight: -0.4, height: 1.66, face: { 'head/head-triangular': 0.4, 'eyes/*-eye-bag-incr': 0.8, 'mouth/mouth-laugh-lines-in': 1 }, hair: 'receding', grey: true, glasses: true, top: 'shirt', sleeve: 'long', bottom: 'chinos', skin: [7, 14], only: ['east-asia', 'southeast-asia', 'north-america'] },
  { id: 'm-swept', g: M, race: [0, 0, 1], age: 0.08, muscle: 0.2, height: 1.83, face: { 'nose/nose-scale-vert-incr': 0.5, 'chin/chin-cleft-incr': 0.8, 'chin/chin-width-incr': 0.4 }, hair: 'swept', top: 'tee', sleeve: 'short', bottom: 'jeans', skin: [9, 14] },
  { id: 'm-bear', g: M, race: [0, 0, 1], age: 0.75, weight: 1.3, height: 1.8, face: { 'head/head-fat-incr': 0.7, 'nose/nose-volume-incr': 0.7, 'eyebrows/eyebrows-trans-down': 0.5 }, hair: 'receding', beard: 1, grey: true, top: 'jacket', sleeve: 'long', bottom: 'jeans', skin: [9, 14] },
  { id: 'm-bald', g: M, race: [0.45, 0, 0.55], age: 0.3, muscle: 0.9, weight: 0.3, height: 1.84, face: { 'head/head-square': 0.7, 'neck/neck-scale-horiz-incr': 0.4, 'nose/nose-width1-incr': 0.6, 'chin/chin-width-incr': 0.5 }, hair: 'bald', beard: 0.95, top: 'tee', sleeve: 'short', bottom: 'jeans', skin: [0, 13] },
  { id: 'm-silver', g: M, race: [0.1, 0, 0.9], age: 0.8, weight: -0.3, height: 1.79, face: { 'head/head-rectangular': 0.5, 'nose/nose-hump-incr': 0.5, 'nose/nose-scale-vert-incr': 0.4, 'cheek/*-cheek-volume-decr': 0.5 }, hair: 'swept', grey: true, top: 'jacket', sleeve: 'long', bottom: 'chinos', skin: [5, 14] },
  { id: 'm-beanie', g: M, race: [0.1, 0, 0.9], age: 0.25, weight: -0.2, height: 1.78, face: { 'head/head-diamond': 0.6, 'nose/nose-hump-incr': 0.8, 'cheek/*-cheek-volume-decr': 0.6 }, hair: 'bald', beard: 0.9, gear: 'beanie', top: 'hoodie', sleeve: 'long', bottom: 'jeans', skin: [8, 14] },
  { id: 'm-wavy', g: M, race: [0.25, 0.25, 0.5], age: 0.3, weight: 0.2, height: 1.74, face: { 'nose/nose-hump-incr': 0.9, 'nose/nose-scale-depth-incr': 0.6, 'eyes/*-eye-scale-incr': 0.4, 'eyebrows/eyebrows-trans-down': 0.4 }, hair: 'wavy', beard: 0.8, top: 'shirt', sleeve: 'long', bottom: 'chinos', skin: [4, 11] },
  { id: 'm-thobe', g: M, race: [0.25, 0.1, 0.65], age: 0.35, weight: 0.25, height: 1.77, face: { 'nose/nose-hump-incr': 0.7, 'nose/nose-point-down': 0.6, 'head/head-oval': 0.4 }, hair: 'bald', beard: 1, gear: 'headcloth', top: 'robe', sleeve: 'long', bottom: 'robe', skin: [6, 12], only: ['middle-east', 'north-africa'] },
  { id: 'm-cap', g: M, race: [0.3, 0.35, 0.35], age: 0.12, weight: 0.15, height: 1.73, face: { 'head/head-round': 0.5, 'nose/nose-width2-incr': 0.3, 'cheek/*-cheek-volume-incr': 0.5 }, hair: 'buzz', gear: 'cap', beard: 0.4, top: 'tee', sleeve: 'short', bottom: 'shorts', skin: [4, 12] },

  { id: 'f-afro', g: F, race: [1, 0, 0], age: 0.05, weight: -0.4, height: 1.72, face: { 'head/head-oval': 0.7, 'cheek/*-cheek-bones-incr': 0.7, 'eyes/*-eye-scale-incr': 0.5 }, hair: 'afro', top: 'tee', sleeve: 'short', bottom: 'jeans', skin: [0, 7] },
  { id: 'f-wrap', g: F, race: [1, 0, 0], age: 0.7, weight: 1.25, height: 1.64, face: { 'head/head-round': 0.8, 'nose/nose-scale-horiz-incr': 0.6, 'head/head-fat-incr': 0.6 }, hair: 'bald', gear: 'wrap', top: 'blouse', sleeve: 'short', bottom: 'longskirt', skin: [0, 6], only: ['west-africa', 'east-africa', 'southern-africa'] },
  { id: 'f-braids', g: F, race: [0.9, 0, 0.1], age: 0.15, weight: 0.3, height: 1.68, face: { 'head/head-round': 0.4, 'mouth/mouth-upperlip-volume-incr': 0.6, 'nose/nose-width2-incr': 0.4 }, hair: 'braids', top: 'jacket', sleeve: 'long', bottom: 'skirt', skin: [0, 8] },
  { id: 'f-office', g: F, race: [0.95, 0, 0.05], age: 0.4, weight: 0.35, height: 1.66, face: { 'head/head-square': 0.4, 'nose/nose-width2-incr': 0.5, 'cheek/*-cheek-volume-incr': 0.4 }, hair: 'bun', glasses: true, top: 'jacket', sleeve: 'long', bottom: 'skirt', skin: [0, 7] },
  { id: 'f-locs', g: F, race: [1, 0, 0], age: 0.05, height: 1.76, face: { 'head/head-rectangular': 0.4, 'chin/chin-prominent-incr': 0.4, 'mouth/mouth-scale-horiz-incr': 0.4 }, hair: 'locs', top: 'blouse', sleeve: 'short', bottom: 'longskirt', skin: [0, 6] },
  { id: 'f-crop', g: F, race: [1, 0, 0], age: 0.2, muscle: 0.4, height: 1.74, face: { 'head/head-diamond': 0.6, 'chin/chin-triangle': 0.6, 'ears/*-ear-scale-decr': 0.4 }, hair: 'crop', top: 'shirt', sleeve: 'long', bottom: 'chinos', skin: [0, 6] },
  { id: 'f-bob', g: F, race: [0, 1, 0], age: 0, weight: -0.4, height: 1.61, face: { 'head/head-round': 0.5, 'eyes/*-eye-epicanthus-in': 0.6, 'chin/chin-triangle': 0.4 }, hair: 'bob', top: 'blouse', sleeve: 'long', bottom: 'skirt', skin: [8, 14], only: ['east-asia', 'southeast-asia', 'north-america', 'oceania'] },
  { id: 'f-long', g: F, race: [0, 0.85, 0.15], age: 0.1, height: 1.65, face: { 'head/head-oval': 0.7, 'nose/nose-scale-vert-decr': 0.4 }, hair: 'long', top: 'tee', sleeve: 'short', bottom: 'jeans', skin: [7, 14], only: ['east-asia', 'southeast-asia', 'latin-america', 'oceania'] },
  { id: 'f-granny', g: F, race: [0, 1, 0], age: 1, weight: 0.2, height: 1.55, face: { 'head/head-round': 0.7, 'eyes/*-eye-bag-incr': 0.8, 'mouth/mouth-laugh-lines-in': 1 }, hair: 'bun', grey: true, glasses: true, top: 'jacket', sleeve: 'long', bottom: 'chinos', skin: [7, 14], only: ['east-asia', 'southeast-asia', 'north-america'] },
  { id: 'f-pony', g: F, race: [0, 0, 1], age: 0.05, muscle: 0.4, weight: -0.2, height: 1.72, face: { 'nose/nose-point-up': 0.5, 'head/head-oval': 0.5, 'chin/chin-height-decr': 0.3 }, hair: 'ponytail', top: 'hoodie', sleeve: 'long', bottom: 'jeans', skin: [8, 14] },
  { id: 'f-waves', g: F, race: [0.1, 0, 0.9], age: 0.15, height: 1.69, face: { 'head/head-triangular': 0.4, 'nose/nose-hump-incr': 0.4, 'mouth/mouth-scale-horiz-incr': 0.5 }, hair: 'waves', top: 'blouse', sleeve: 'long', bottom: 'skirt', skin: [6, 14] },
  { id: 'f-silver', g: F, race: [0, 0, 1], age: 0.95, weight: 0.8, height: 1.62, face: { 'head/head-square': 0.5, 'nose/nose-volume-incr': 0.4, 'neck/neck-double-incr': 0.6 }, hair: 'pixie', grey: true, glasses: true, top: 'jacket', sleeve: 'long', bottom: 'chinos', skin: [9, 14] },
  { id: 'f-hijab', g: F, race: [0.2, 0.25, 0.55], age: 0.2, height: 1.65, face: { 'nose/nose-hump-incr': 0.5, 'eyes/*-eye-scale-incr': 0.5, 'head/head-oval': 0.5 }, hair: 'bald', gear: 'hijab', top: 'blouse', sleeve: 'long', bottom: 'longskirt', skin: [3, 12], only: ['middle-east', 'north-africa', 'south-asia', 'southeast-asia', 'west-africa', 'east-africa'] },
  { id: 'f-curvy', g: F, race: [0.35, 0.2, 0.45], age: 0.3, weight: 1, height: 1.63, face: { 'head/head-fat-incr': 0.5, 'cheek/*-cheek-volume-incr': 0.6, 'mouth/mouth-lowerlip-volume-incr': 0.6 }, hair: 'long', top: 'tee', sleeve: 'short', bottom: 'longskirt', skin: [3, 12] },
];

// ---------------------------------------------------------------- small maths
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smoothstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const rng = (str) => { let h = 7; for (const c of str) h = (h * 31 + c.charCodeAt(0)) >>> 0; return () => ((h = (h * 1664525 + 1013904223) >>> 0) / 4294967296); };
const hash3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y, z) => {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
  const f = (t) => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z);
  const c = (a, b, d) => hash3(X + a, Y + b, Z + d);
  return mix(mix(mix(c(0, 0, 0), c(1, 0, 0), u), mix(c(0, 1, 0), c(1, 1, 0), u), v), mix(mix(c(0, 0, 1), c(1, 0, 1), u), mix(c(0, 1, 1), c(1, 1, 1), u), v), w);
};

async function shape(o) {
  const pos = basePos.slice();
  const add = async (name, w) => {
    if (Math.abs(w) < 1e-3) return;
    applyTarget(pos, await target(name), w);
  };
  const ages = [['young', 1 - o.age], ['old', o.age]];
  for (const [age, aw] of ages) {
    for (const [r, rw] of [['african', o.race[0]], ['asian', o.race[1]], ['caucasian', o.race[2]]]) await add(`macrodetails/${r}-${o.g}-${age}`, rw * aw);
    const m = o.muscle ?? 0, w = o.weight ?? 0;
    const mus = [['averagemuscle', 1 - Math.abs(m)], [m > 0 ? 'maxmuscle' : 'minmuscle', Math.abs(m)]];
    const wei = [['averageweight', 1 - Math.abs(w)], [w > 0 ? 'maxweight' : 'minweight', Math.abs(w)]];
    for (const [mn, mw] of mus) for (const [wn, ww] of wei) await add(`macrodetails/universal-${o.g}-${age}-${mn}-${wn}`, aw * mw * ww);
  }
  for (const [name, w] of Object.entries(o.face ?? {})) for (const n of name.includes('*') ? [name.replace('*', 'l'), name.replace('*', 'r')] : [name]) await add(n, w);
  const w0 = o.weight ?? 0;
  if (w0 > 0.6) await add('stomach/stomach-pregnant-incr', (w0 - 0.6) * (o.g === M ? 1.1 : 0.6));
  await add('mouth/mouth-angles-up', 0.45);
  if (o.g === F) for (const [n, w] of [['eyes/l-eye-scale-incr', 0.3], ['eyes/r-eye-scale-incr', 0.3], ['mouth/mouth-upperlip-volume-incr', 0.35], ['mouth/mouth-lowerlip-volume-incr', 0.35], ['chin/chin-width-decr', 0.4], ['chin/chin-jaw-drop-decr', 0.4], ['eyebrows/eyebrows-trans-up', 0.4], ['head/head-age-decr', 0.6 * (1 - o.age)]]) await add(n, w);
  // small everyday differences on top, different for each person
  const r = rng(o.id);
  for (const pair of [['nose/nose-scale-horiz-incr', 'nose/nose-scale-horiz-decr'], ['nose/nose-trans-up', 'nose/nose-trans-down'], ['mouth/mouth-scale-vert-incr', 'mouth/mouth-scale-vert-decr'], ['mouth/mouth-trans-up', 'mouth/mouth-trans-down'], ['chin/chin-height-incr', 'chin/chin-height-decr'], ['chin/chin-width-incr', 'chin/chin-width-decr'], ['forehead/forehead-scale-vert-incr', 'forehead/forehead-scale-vert-decr'], ['eyebrows/eyebrows-angle-up', 'eyebrows/eyebrows-angle-down'], ['head/head-scale-horiz-incr', 'head/head-scale-horiz-decr']]) {
    const v = r() * 2 - 1;
    await add(pair[v > 0 ? 0 : 1], Math.abs(v) * 0.45);
  }
  return pos;
}

async function build(o) {
  const female = o.g === F;
  const pos = await shape(o);
  const rand = rng(o.id + 'x');

  // -------- scale to metres, feet on the ground
  let minY = Infinity, maxY = -Infinity;
  const isBody = new Uint8Array(VCOUNT);
  for (const f of faces) if (f.group === 'body') f.v.forEach((i) => (isBody[i] = 1));
  for (let i = 0; i < VCOUNT; i++) if (isBody[i]) { minY = Math.min(minY, pos[i * 3 + 1]); maxY = Math.max(maxY, pos[i * 3 + 1]); }
  const s = o.height / (maxY - minY);
  for (let i = 0; i < VCOUNT; i++) { pos[i * 3] *= s; pos[i * 3 + 1] = (pos[i * 3 + 1] - minY) * s; pos[i * 3 + 2] *= s; }

  // -------- joints and kept bones
  const jointPos = (name) => {
    const idx = skel.joints[name], out = [0, 0, 0];
    for (const i of idx) for (let k = 0; k < 3; k++) out[k] += pos[i * 3 + k];
    return out.map((v) => v / idx.length);
  };
  const depth = (n) => { let d = 0; for (let p = boneDefs[n].parent; p; p = boneDefs[p].parent) d++; return d; };
  const keptNames = Object.keys(boneDefs).filter((n) => KEEP.has(n)).sort((a, b) => depth(a) - depth(b));
  const B = new Map(keptNames.map((n, i) => [n, i]));
  const bones = keptNames.map((n) => ({ name: n, parent: boneDefs[n].parent ? B.get(keptOf(boneDefs[n].parent)) : -1, head: jointPos(boneDefs[n].head) }));
  const at = (n) => bones[B.get(n)].head;

  // -------- weights
  const W = Array.from({ length: VCOUNT }, () => new Map());
  const dom = new Array(VCOUNT).fill(null), domW = new Float32Array(VCOUNT);
  for (const [bone, list] of Object.entries(weightsJson.weights)) {
    const kept = B.get(keptOf(bone));
    for (const [vi, w] of list) {
      W[vi].set(kept, (W[vi].get(kept) ?? 0) + w);
      if (w > domW[vi]) { domW[vi] = w; dom[vi] = bone; }
    }
  }
  const iHead = B.get('head'), iNeck = B.get('neck01'), iSpine = B.get('spine01');
  for (let i = 0; i < VCOUNT; i++) if (!isBody[i] && W[i].size === 0) W[i].set(iHead, 1);

  // -------- output mesh being put together: positions, colours, weights and triangle lists
  const P = Array.from(pos), C = new Array(VCOUNT * 3).fill(255);
  const parts = []; // { cls, hi, lo, tris }
  const newVert = (x, y, z, w, c = 255) => { P.push(x, y, z); if (Array.isArray(c)) C.push(...c); else C.push(c, c, c); W.push(w); return P.length / 3 - 1; };

  // -------- the head
  const eyeC = [];
  for (const g of ['helper-l-eye', 'helper-r-eye']) {
    const set = new Set();
    for (const f of faces) if (f.group === g) f.v.forEach((i) => set.add(i));
    const c = [0, 0, 0];
    for (const i of set) for (let k = 0; k < 3; k++) c[k] += pos[i * 3 + k] / set.size;
    let r = 0;
    for (const i of set) r = Math.max(r, Math.hypot(pos[i * 3] - c[0], pos[i * 3 + 1] - c[1], pos[i * 3 + 2] - c[2]));
    eyeC.push(c);
    const iris = o.race[2] > 0.8 ? [[74, 92, 104], [58, 74, 44], [84, 56, 28]][Math.floor(rand() * 3)] : [52, 31, 17];
    for (const i of set) {
      const d = [0, 1, 2].map((k) => pos[i * 3 + k] - c[k]);
      const fwd = d[2] / Math.max(1e-6, Math.hypot(...d));
      const rgb = fwd > 0.93 ? [6, 5, 4] : fwd > 0.74 ? iris : [205, 198, 188];
      for (let k = 0; k < 3; k++) C[i * 3 + k] = rgb[k];
    }
  }
  const eyeY = (eyeC[0][1] + eyeC[1][1]) / 2, eyeZ = (eyeC[0][2] + eyeC[1][2]) / 2;
  const onHead = (i) => isBody[i] && !/^(neck0[12]|spine|clavicle|shoulder|upperarm|lowerarm|wrist|finger|metacarpal|pelvis|upperleg|lowerleg|foot|toe|breast|root)/.test(dom[i] ?? 'head');
  let zMin = 9, zMax = -9, xMax = 0, crown = 0;
  for (let i = 0; i < VCOUNT; i++) {
    if (!isBody[i]) continue;
    const y = pos[i * 3 + 1];
    crown = Math.max(crown, y);
    if (y > eyeY + 0.03 && y < eyeY + 0.07) { zMin = Math.min(zMin, pos[i * 3 + 2]); zMax = Math.max(zMax, pos[i * 3 + 2]); xMax = Math.max(xMax, Math.abs(pos[i * 3])); }
  }
  const midZ = (zMin + zMax) / 2, halfZ = (zMax - zMin) / 2;
  const top = crown - eyeY;
  let nose = -9, noseY = eyeY;
  for (let i = 0; i < VCOUNT; i++) if (isBody[i] && Math.abs(pos[i * 3]) < 0.01 && pos[i * 3 + 1] < eyeY - 0.015 && pos[i * 3 + 1] > eyeY - 0.075 && pos[i * 3 + 2] > nose) { nose = pos[i * 3 + 2]; noseY = pos[i * 3 + 1]; }
  // lips: a touch darker and warmer
  for (let i = 0; i < VCOUNT; i++) {
    if (!isBody[i] || !/^oris/.test(dom[i] ?? '') || domW[i] <= 0.35) continue;
    const t = Math.min(1, (domW[i] - 0.35) * 2.2) * (female ? 1.15 : 0.9);
    [255 - 62 * t, 255 - 100 * t, 255 - 88 * t].forEach((v, k) => (C[i * 3 + k] = Math.round(v)));
  }
  let lipX = 0, lipY = 0, lipN = 0;
  for (let i = 0; i < VCOUNT; i++) if (isBody[i] && /^oris/.test(dom[i] ?? '') && domW[i] > 0.6) { lipY += pos[i * 3 + 1]; lipN++; lipX = Math.max(lipX, Math.abs(pos[i * 3])); }
  lipY /= Math.max(1, lipN);

  // -------- a layer lifted off the body: clothes, short hair, hats
  function layer(list, opt) {
    const map = new Map(), src = [];
    const loc = (i) => { let j = map.get(i); if (j === undefined) { map.set(i, (j = src.length)); src.push(i); } return j; };
    const quads = list.map((f) => f.map(loc));
    const n = src.length;
    const p = new Float64Array(n * 3);
    src.forEach((i, j) => { for (let k = 0; k < 3; k++) p[j * 3 + k] = P[i * 3 + k]; });
    const nb = Array.from({ length: n }, () => new Set()), edges = new Map();
    for (const q of quads) for (let k = 0; k < q.length; k++) {
      const a = q[k], b = q[(k + 1) % q.length];
      nb[a].add(b); nb[b].add(a);
      const key = a < b ? a * 1e6 + b : b * 1e6 + a;
      edges.set(key, edges.has(key) ? null : [a, b]);
    }
    const rim = [...edges.values()].filter(Boolean);
    const bnb = new Map();
    for (const [a, b] of rim) { (bnb.get(a) ?? bnb.set(a, []).get(a)).push(b); (bnb.get(b) ?? bnb.set(b, []).get(b)).push(a); }
    const relax = (its, amt, edgeOnly) => {
      for (let it = 0; it < its; it++) {
        const q = p.slice();
        for (let i = 0; i < n; i++) {
          const near = bnb.get(i) ?? (edgeOnly ? null : [...nb[i]]);
          if (!near?.length) continue;
          for (let k = 0; k < 3; k++) { let c = 0; for (const j of near) c += p[j * 3 + k]; q[i * 3 + k] = mix(p[i * 3 + k], c / near.length, amt); }
        }
        p.set(q);
      }
    };
    const normals = () => {
      const m = new Float64Array(n * 3);
      for (const q of quads) for (let k = 1; k + 1 < q.length; k++) {
        const [a, b, c] = [q[0] * 3, q[k] * 3, q[k + 1] * 3];
        const u = [0, 1, 2].map((t) => p[b + t] - p[a + t]), v = [0, 1, 2].map((t) => p[c + t] - p[a + t]);
        const x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        for (const i of [a, b, c]) for (let t = 0; t < 3; t++) m[i + t] += x[t];
      }
      for (let i = 0; i < n; i++) { const l = Math.hypot(m[i * 3], m[i * 3 + 1], m[i * 3 + 2]) || 1; for (let t = 0; t < 3; t++) m[i * 3 + t] /= l; }
      return m;
    };
    const snap = () => {
      if (opt.snap) for (const i of bnb.keys()) { const y = opt.snap(p[i * 3], p[i * 3 + 1], p[i * 3 + 2], src[i]); if (y !== undefined) p[i * 3 + 1] = y; }
      if (opt.snapX) for (const i of bnb.keys()) { const x = opt.snapX(p[i * 3], p[i * 3 + 1], p[i * 3 + 2], src[i]); if (x !== undefined) p[i * 3] = x; }
    };
    relax(opt.hem ?? 6, 0.5, true);
    snap();
    relax(opt.smooth ?? 6, 0.5, false);
    snap();
    const ring = new Uint8Array(n).fill(9); // rings in from the edge
    if (opt.fade) { let cur = [...bnb.keys()]; cur.forEach((i) => (ring[i] = 0)); for (let d = 1; d < 5; d++) { const nx = []; for (const i of cur) for (const j of nb[i]) if (ring[j] === 9) { ring[j] = d; nx.push(j); } cur = nx; } }
    const N = normals();
    const base = p.slice();
    for (let i = 0; i < n; i++) {
      const v = [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]], nn = [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]];
      const d = opt.lift(v[0], v[1], v[2], src[i], nn) * (ring[i] < 4 ? opt.fade[ring[i]] : 1);
      const out = opt.move ? opt.move([v[0] + nn[0] * d, v[1] + nn[1] * d, v[2] + nn[2] * d], nn, src[i]) : [v[0] + nn[0] * d, v[1] + nn[1] * d, v[2] + nn[2] * d];
      for (let k = 0; k < 3; k++) p[i * 3 + k] = out[k];
    }
    if (opt.after) relax(opt.after, 0.4, false);
    snap();
    const first = P.length / 3;
    for (let i = 0; i < n; i++) newVert(p[i * 3], p[i * 3 + 1], p[i * 3 + 2], opt.weight ? opt.weight([p[i * 3], p[i * 3 + 1], p[i * 3 + 2]]) : W[src[i]], bnb.has(i) && !opt.softEdge ? 205 : 255);
    const tris = [];
    for (const q of quads) for (let k = 1; k + 1 < q.length; k++) tris.push(first + q[0], first + q[k], first + q[k + 1]);
    // the edge has thickness: turn it back in towards the body
    const inner = new Map();
    const inn = (i) => {
      let j = inner.get(i);
      if (j === undefined) inner.set(i, (j = newVert(mix(p[i * 3], base[i * 3], opt.turn ?? 0.75), mix(p[i * 3 + 1], base[i * 3 + 1], opt.turn ?? 0.75), mix(p[i * 3 + 2], base[i * 3 + 2], opt.turn ?? 0.75), W[first + i], 120)));
      return j;
    };
    for (const [a, b] of rim) tris.push(first + b, first + a, inn(a), first + b, inn(a), inn(b));
    const part = { cls: opt.cls, tris, lo: opt.lo ?? 0.2, hi: opt.hi ?? 0.85 };
    parts.push(part);
    return { part, rim: rim.map(([a, b]) => [first + a, first + b]), first, n };
  }
  /** A tube through points; r(t) is its radius. */
  function tube(cls, pts, r, w, sides = 7, col = 255, lo = 0.35) {
    const tris = [], start = P.length / 3;
    pts.forEach((q, j) => {
      const a = pts[Math.max(0, j - 1)], b = pts[Math.min(pts.length - 1, j + 1)];
      let d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const l = Math.hypot(...d) || 1; d = d.map((v) => v / l);
      let u = Math.abs(d[1]) < 0.9 ? [d[2], 0, -d[0]] : [0, -d[2], d[1]]; const ul = Math.hypot(...u); u = u.map((v) => v / ul);
      const v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
      const t = j / (pts.length - 1);
      for (let k = 0; k < sides; k++) {
        const an = (k / sides) * Math.PI * 2, rr = typeof r === 'function' ? r(t, k) : r;
        newVert(...[0, 1, 2].map((m) => q[m] + (u[m] * Math.cos(an) + v[m] * Math.sin(an)) * rr), typeof w === 'function' ? w(t) : w, col);
      }
    });
    for (let j = 0; j + 1 < pts.length; j++) for (let k = 0; k < sides; k++) {
      const a = start + j * sides + k, b = start + j * sides + ((k + 1) % sides);
      tris.push(a, b, a + sides, b, b + sides, a + sides);
    }
    for (const [j, flip] of [[0, true], [pts.length - 1, false]]) for (let k = 1; k + 1 < sides; k++) {
      const a = start + j * sides; tris.push(a, a + (flip ? k + 1 : k), a + (flip ? k : k + 1));
    }
    parts.push({ cls, tris, lo, hi: 1 });
  }
  function ball(cls, c, r, w, bump = 0, lo = 0.4) {
    const U = 18, V = 12, start = P.length / 3, tris = [];
    for (let j = 0; j <= V; j++) for (let k = 0; k < U; k++) {
      const a = (k / U) * Math.PI * 2, b = (j / V) * Math.PI, d = [Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b)];
      const m = 1 + bump * (noise(d[0] * 5 + 9, d[1] * 5, d[2] * 5) - 0.5);
      newVert(...[0, 1, 2].map((t) => c[t] + d[t] * r[t] * m), w);
    }
    for (let j = 0; j < V; j++) for (let k = 0; k < U; k++) { const a = start + j * U + k, b = start + j * U + ((k + 1) % U); tris.push(a, b, a + U, b, b + U, a + U); }
    parts.push({ cls, tris, lo, hi: 1 });
  }
  const headW = new Map([[iHead, 1]]);
  const covers = []; // body faces hidden by hair or a hat
  const fall = (y, neckY, backY) => { // hair or cloth that hangs: follows the head, then the neck, then the back
    const a = smoothstep(neckY + 0.05, neckY - 0.01, y), b = smoothstep(neckY, backY, y);
    return new Map([[iHead, (1 - a) + 1e-3], [iNeck, a * (1 - b) + 1e-3], [iSpine, a * b + 1e-3]]);
  };
  const neckY = at('neck01')[1];

  // -------- sort the body's faces
  const bodyFaces = faces.filter((f) => f.group === 'body').map((f) => f.v);
  const mid = (v, k) => { let c = 0; for (const i of v) c += pos[i * 3 + k]; return c / v.length; };
  const boneOf = (v) => { const c = new Map(); for (const i of v) { const b = dom[i] ?? 'head'; c.set(b, (c.get(b) ?? 0) + 1); } return [...c].sort((a, b) => b[1] - a[1])[0][0]; };
  const info = bodyFaces.map((v) => ({ v, x: mid(v, 0), y: mid(v, 1), z: mid(v, 2), b: boneOf(v) }));
  const isArm = (b) => /^(upperarm|lowerarm|wrist|finger|metacarpal)/.test(b);
  const isTorso = (b) => /^(spine|clavicle|shoulder|breast|pelvis|root|neck01)/.test(b);
  const isLeg = (b) => /^(upperleg|lowerleg|foot|toe)/.test(b);
  let crotch = 9;
  for (let i = 0; i < VCOUNT; i++) if (isBody[i] && Math.abs(pos[i * 3]) < 0.008 && pos[i * 3 + 1] > o.height * 0.3) crotch = Math.min(crotch, pos[i * 3 + 1]);
  const waistY = at('spine04')[1] + 0.03;
  const robe = o.bottom === 'robe';
  const skirted = robe || /skirt/.test(o.bottom);
  const loose = { tee: 0.6, shirt: 0.6, jacket: 1.1, hoodie: 1.2, blouse: 0.35, robe: 1.3 }[o.top] * (female ? 0.75 : 1);
  const hemY = skirted && !robe ? waistY - 0.03 : Math.max(crotch + 0.035, waistY - (female ? 0.1 : 0.13));
  const collarY = neckY + ({ hoodie: 0.022, jacket: 0.018, shirt: 0.018 }[o.top] ?? 0.004);
  const kneeY = at('lowerleg01.L')[1];
  const elbow = at('lowerarm01.L'), wrist = at('wrist.L'), shoulder = at('upperarm01.L');
  // how far down the arm a point is: 0 shoulder, 1 elbow, 2 wrist
  const along = (x, y, z) => {
    const pt = [Math.abs(x), y, z], q = (a, b) => { const d = [0, 1, 2].map((k) => (k ? b[k] : Math.abs(b[k])) - (k ? a[k] : Math.abs(a[k]))); return [0, 1, 2].reduce((m, k) => m + (pt[k] - (k ? a[k] : Math.abs(a[k]))) * d[k], 0) / d.reduce((m, v) => m + v * v, 0); };
    const t = q(shoulder, elbow); return t < 1 ? t : 1 + Math.max(0, q(elbow, wrist));
  };
  const sleeveEnd = o.sleeve === 'long' ? 1.93 : 0.74;
  const inTop = (f) => (isArm(f.b) ? !/^(wrist|finger|metacarpal)/.test(f.b) && along(f.x, f.y, f.z) < sleeveEnd : isTorso(f.b) || /^upperleg/.test(f.b) ? f.y > hemY && (!/^neck/.test(f.b) || f.y < collarY) && f.y < collarY + 0.02 : /^neck/.test(f.b) && f.y < collarY);
  const legEnd = { shorts: kneeY + 0.015 }[o.bottom] ?? 0.1;
  const inBottom = (f) => !skirted && (isLeg(f.b) ? f.y > legEnd : /^(pelvis|root|spine0[45])/.test(f.b)) && f.y < hemY + 0.07;
  const inShoe = (f) => /^(foot|toe)/.test(f.b) || (/^lowerleg/.test(f.b) && f.y < 0.1);
  const grow = (test, rings) => { // faces inside, plus a few rings of the neighbours, so skin carries on under the clothes
    const set = new Set(); info.forEach((f, k) => test(f) && set.add(k));
    for (let r = 0; r < rings; r++) { const vs = new Set(); for (const k of set) info[k].v.forEach((i) => vs.add(i)); info.forEach((f, k) => { if (!set.has(k) && f.v.some((i) => vs.has(i))) set.add(k); }); }
    return [...set].map((k) => info[k]);
  };

  // -------- skin
  const skirtEnd = { skirt: kneeY + 0.02, longskirt: 0.16, robe: 0.09 }[o.bottom];
  const bare = grow((f) => !inTop(f) && !inBottom(f) && !inShoe(f) && !(skirted && f.y > skirtEnd + 0.06 && (isLeg(f.b) || (isTorso(f.b) && f.y < hemY + 0.02))), 3).filter((f) => !(skirted && f.y > skirtEnd + 0.015 && f.y < hemY - 0.02 && !isArm(f.b)));
  const tri = (list) => list.flatMap(({ v }) => { const t = []; for (let k = 1; k + 1 < v.length; k++) t.push(v[0], v[k], v[k + 1]); return t; });
  const hat = o.gear && o.gear !== 'hijab' ? o.gear : null;
  parts.push({ cls: SKIN, tris: tri(bare.filter((f) => f.y > neckY - 0.06 && !isArm(f.b) && !isLeg(f.b))), lo: 0.3, hi: 1, face: true });
  parts.push({ cls: SKIN, tris: tri(bare.filter((f) => isArm(f.b))), lo: 0.12, hi: 0.8 });
  parts.push({ cls: SKIN, tris: tri(bare.filter((f) => isLeg(f.b))), lo: 0.15, hi: 0.7 });
  for (const f of faces) {
    if (f.group === 'helper-l-eye' || f.group === 'helper-r-eye') (parts.eye ??= []).push({ v: f.v });
    else if (f.group.includes('eyelashes')) (parts.lash ??= []).push({ v: f.v });
  }
  parts.push({ cls: EYE, tris: tri(parts.eye), lo: 0.7, hi: 1 }, { cls: DARK, tris: tri(parts.lash), lo: female ? 0.6 : 0.3, hi: 1 });

  // -------- shoes
  for (const side of ['L', 'R']) {
    const foot = at(`foot.${side}`), iF = B.get(`foot.${side}`), iT = iF;
    const sx = Math.sign(foot[0]);
    const own = []; for (let i = 0; i < VCOUNT; i++) if (isBody[i] && Math.sign(pos[i * 3]) === sx && pos[i * 3 + 1] < 0.1) own.push(i);
    // along the foot: from the middle of the heel to the middle of the toes
    const zs = own.map((i) => pos[i * 3 + 2]), z0 = Math.min(...zs), z1 = Math.max(...zs), avg = (lo, hi) => { const l = own.filter((i) => pos[i * 3 + 2] >= lo && pos[i * 3 + 2] <= hi && pos[i * 3 + 1] < 0.05).map((i) => pos[i * 3]); return (Math.min(...l) + Math.max(...l)) / 2; };
    const L = z1 - z0, xa = avg(z0, z0 + L * 0.22), xb = avg(z0 + L * 0.62, z0 + L * 0.82), slope = (xb - xa) / (L * 0.61);
    const SEC = 15, RAD = 16, start = P.length / 3, tris = [];
    const heelW = 0.034 * (o.height / 1.75), ballW = (female ? 0.043 : 0.05) * (o.height / 1.75);
    for (let j = 0; j <= SEC; j++) {
      const t = j / SEC, u = 0.5 - 0.5 * Math.cos(t * Math.PI), z = z0 - 0.012 + u * (L + 0.026);
      const cx = xa + (z - z0 - L * 0.11) * slope;
      const round = Math.sqrt(Math.max(0, 1 - ((u - 0.5) * 2) ** 8)) * (u > 0.85 ? Math.sqrt(Math.max(0, 1 - ((u - 0.85) / 0.152) ** 2)) * 0.72 + 0.28 * (1 - (u - 0.85) / 0.15) : 1);
      const w = (mix(heelW, ballW, smoothstep(0.25, 0.7, u)) + 0.006) * Math.max(0.04, round);
      const h = (mix(0.07, 0.044, smoothstep(0.14, 0.5, u)) + 0.004) * mix(0.55, 1, Math.min(1, round * 1.3));
      const wt = smoothstep(0.62, 0.8, u), ww = new Map([[iF, 1 - wt + 1e-3], [iT, wt + 1e-3]]);
      for (let k = 0; k < RAD; k++) {
        const a = (k / RAD) * Math.PI * 2, c = Math.cos(a), q = Math.sin(a);
        const px = Math.sign(c) * Math.abs(c) ** 0.62, py = q < 0 ? 0 : q ** 0.8;
        const sole = q <= 0.01;
        newVert(cx + px * w * (sole ? 1.07 : mix(1.02, 0.6, Math.max(0, q) ** 2.5)), sole ? (Math.abs(c) > 0.9 ? 0.02 : 0) : 0.02 + py * (h - 0.02), z, ww, 255);
      }
    }
    for (let j = 0; j < SEC; j++) for (let k = 0; k < RAD; k++) { const a = start + j * RAD + k, b = start + j * RAD + ((k + 1) % RAD); tris.push(a, a + RAD, b, b, a + RAD, b + RAD); }
    for (const [j, flip] of [[0, false], [SEC, true]]) for (let k = 1; k + 1 < RAD; k++) { const a = start + j * RAD; tris.push(a, a + (flip ? k + 1 : k), a + (flip ? k : k + 1)); }
    parts.push({ cls: SHOES, tris, lo: 0.55, hi: 1 });
  }

  // -------- trousers or shorts
  const folds = (x, y, z, f, a) => (noise(x * f, y * f * 2.2, z * f) - 0.5) * a;
  if (!skirted) {
    const wide = { jeans: 0.35, chinos: 0.7, baggy: 1.5, shorts: 1.2 }[o.bottom] * (female ? 0.6 : 1);
    layer(info.filter(inBottom).map((f) => f.v), {
      cls: BOTTOM, smooth: female ? 4 : 6, hem: 10, lo: 0.17,
      lift: (x, y, z) => y > hemY + 0.015 ? 0.001 : 0.006 + wide * smoothstep(hemY + 0.015, hemY - 0.05, y) * (0.008 + 0.016 * smoothstep(crotch, legEnd + 0.05, y)) + folds(x, y, z, 16, 0.008 * (0.5 + wide)) + (o.bottom !== 'shorts' ? 0.02 * smoothstep(0.2, 0.06, y) : 0),
      snap: (x, y) => (y < legEnd + 0.08 ? (o.bottom === 'shorts' ? legEnd : 0.036) : undefined),
      move: (q) => (q[1] < crotch - 0.01 ? [Math.sign(q[0]) * Math.max(Math.abs(q[0]), 0.005), q[1], q[2]] : q),
      after: 1,
    });
  }

  // -------- the top
  const chestZ = at('spine01')[2];
  const gap = (y) => mix(0.022, 0.05, smoothstep(hemY, neckY - 0.03, y));
  const isOpen = (f) => o.top === 'jacket' && f.z > chestZ + 0.05 && !isArm(f.b) && Math.abs(f.x) < gap(f.y);
  const torsoHem = (x, y, z, i) => (!isArm(dom[i] ?? '') && y < hemY + 0.09 ? hemY : undefined);
  if (o.top === 'jacket') layer(info.filter((f) => inTop(f) && !isArm(f.b) && f.z > chestZ + 0.04 && Math.abs(f.x) < gap(f.y) + 0.024).map((f) => f.v), { cls: INNER, smooth: 9, hem: 6, lo: 0.25, snap: torsoHem, lift: (x, y, z) => 0.006 + 0.008 * smoothstep(neckY - 0.22, hemY, y) });
  const topLayer = layer(info.filter((f) => inTop(f) && !isOpen(f)).map((f) => f.v), {
    cls: TOP, smooth: female ? 10 : 9, hem: 12, lo: 0.17, snap: torsoHem,
    snapX: o.top === 'jacket' ? (x, y, z, i) => (!isArm(dom[i] ?? '') && z > chestZ + 0.05 && Math.abs(x) < 0.1 && y < neckY - 0.015 && y > hemY - 0.02 ? Math.sign(x) * gap(y) : undefined) : undefined,
    lift: (x, y, z, i) => {
      const arm = isArm(dom[i] ?? '');
      const drape = arm ? smoothstep(0.2, sleeveEnd, along(x, y, z)) * (o.sleeve === 'long' ? 0.008 : 0.016) : smoothstep(neckY - 0.22, hemY, y) * 0.02;
      if (robe && !arm) return 0.012 - 0.006 * smoothstep(waistY, hemY, y);
      return (o.top === 'jacket' ? 0.012 : 0.008) + (arm ? 0 : 0.007 * smoothstep(hemY + 0.12, hemY, y)) + loose * (0.004 + drape) + folds(x, y, z, 13, 0.009 * loose) * (y < neckY - 0.08 ? 1 : 0.3);
    },
    after: 1,
  });
  // -------- collars and hoods, worked up from the neckline
  if (/shirt|jacket|hoodie/.test(o.top)) {
    const c0 = at('neck01'), K = 40, ring = [];
    const pts = [];
    for (const [a] of topLayer.rim) if (P[a * 3 + 1] > neckY - 0.09 && Math.abs(P[a * 3]) < 0.12) pts.push(a);
    const cz = pts.reduce((m, a) => m + P[a * 3 + 2], 0) / pts.length;
    void c0;
    for (let k = 0; k < K; k++) { // an even ring around the neckline
      const an = (k / K) * Math.PI * 2; let w = 0, rr = 0, y = 0, best = 9, near = pts[0];
      for (const a of pts) {
        let d = Math.abs(Math.atan2(P[a * 3], P[a * 3 + 2] - cz) - an); d = Math.min(d, Math.PI * 2 - d);
        const g = Math.exp(-d * d * 14); w += g; rr += g * Math.hypot(P[a * 3], P[a * 3 + 2] - cz); y += g * P[a * 3 + 1];
        if (d < best) { best = d; near = a; }
      }
      ring.push({ an, r: rr / w, y: y / w, near });
    }
    const hood = o.top === 'hoodie';
    const prof = hood ? [[-0.004, -0.01], [0.012, 0.012], [0.03, 0.008], [0.042, -0.016], [0.034, -0.045]] : [[-0.004, -0.012], [-0.003, 0.02], [0.004, 0.026], [0.02, 0.002], [0.022, -0.006]];
    const start = P.length / 3, tris = [];
    for (const q of ring) {
      const back = 0.5 - 0.5 * Math.cos(q.an), open = hood ? 0 : 0.012 * Math.exp(-(Math.min(q.an, Math.PI * 2 - q.an) ** 2) * 6);
      for (const [dr, h] of prof) { const m = hood ? 0.35 + back * 1.25 : 1, R = q.r + dr * m; newVert(Math.sin(q.an) * R, q.y + h * m - open, cz + Math.cos(q.an) * R, W[q.near], 238); }
    }
    for (let k = 0; k < K; k++) {
      if (!hood && (k === 0 || k === K - 1)) continue; // open at the throat
      const k2 = (k + 1) % K;
      for (let j = 0; j + 1 < prof.length; j++) { const a = start + k * prof.length + j, b = start + k2 * prof.length + j; tris.push(a, b, a + 1, b, b + 1, a + 1); }
    }
    parts.push({ cls: TOP, tris, lo: 0.6, hi: 1 });
  }

  // -------- skirts and robes
  if (skirted) {
    const L = B.get('upperleg01.L'), R = B.get('upperleg01.R'), l2 = B.get('lowerleg01.L'), r2 = B.get('lowerleg01.R'), root = B.get('root');
    const lx = Math.sign(at('upperleg01.L')[0]);
    const cz = at('root')[2];
    const list = faces.filter((f) => f.group === 'helper-skirt').map((f) => f.v).filter((v) => mid(v, 1) > skirtEnd);
    const flare = { skirt: 0.93, longskirt: 0.9, robe: 0.95 }[o.bottom];
    layer(list, {
      cls: robe ? TOP : BOTTOM, smooth: 3, hem: 3, snap: (x, y) => (y < skirtEnd + 0.07 ? skirtEnd : undefined), lo: 0.75, hi: 1, turn: 0.4,
      lift: (x, y, z) => { const a = Math.atan2(x, z - cz), d = smoothstep(waistY - 0.05, skirtEnd, y); return (robe ? 0.022 : 0.012) + d * 0.011 * Math.sin(a * 9 + Math.sin(a * 2) * 2); },
      move: (q) => { const k = mix(1, flare, smoothstep(crotch, skirtEnd, q[1])); return [q[0] * k, q[1], cz + (q[2] - cz) * k]; },
      weight: ([x, y]) => {
        const t = smoothstep(waistY, crotch - 0.06, y) * 0.8, side = clamp(0.5 + (x * lx) / 0.18, 0, 1), k = smoothstep(kneeY + 0.08, kneeY - 0.2, y) * 0.5;
        return new Map([[root, 1 - t + 1e-3], [L, t * side * (1 - k)], [R, t * (1 - side) * (1 - k)], [l2, t * side * k], [r2, t * (1 - side) * k]]);
      },
    });
  }

  // -------- hair
  const front = zMax - 0.012;
  const hairline = (z, raise = 0) => {
    const t = (z - midZ) / halfZ;
    if (t < -0.12) return eyeY - 0.055 + 0.075 * smoothstep(-0.75, -0.12, t) * (t > -0.4 ? 1 : 0.6);
    return eyeY + 0.024 + (0.036 + raise) * smoothstep(0.2, 0.92, t);
  };
  void front;
  const scalp = (raise = 0) => info.filter((f) => onHeadFace(f) && f.y > hairline(f.z, raise * (Math.abs(f.x) < 0.03 ? 0.5 : 1)) + (f.z > midZ + halfZ * 0.4 ? 0.012 * smoothstep(0.25, 0.5, Math.abs(f.x) / xMax) * smoothstep(0.95, 0.7, Math.abs(f.x) / xMax) * (female ? 0.4 : 1) : 0));
  function onHeadFace(f) { return f.y > eyeY - 0.06 && f.v.every((i) => onHead(i) || pos[i * 3 + 1] > eyeY) && Math.abs(f.x) < xMax + 0.002; }
  const upness = (y) => smoothstep(eyeY + 0.01, eyeY + 0.09, y);
  const hatLine = { cap: [0.05, 0.022], beanie: [0.026, 0.045], kufi: [0.062, 0.008], wrap: [0.03, 0.045], headcloth: [0.042, 0.03] }[o.gear];
  const underHat = (f) => hatLine && f.y > eyeY + hatLine[0] + hatLine[1] * ((f.z - midZ) / halfZ) + 0.022;
  const cap = (lift, opt = {}) => { const l = scalp(opt.raise).filter((f) => !underHat(f)).map((f) => f.v); covers.push(l); return layer(l, { cls: HAIR, smooth: 4, hem: 6, lo: 0.4, hi: 1, softEdge: true, turn: 1, fade: [0.2, 0.55, 0.85, 1], lift, ...opt }); };
  /** Hair hanging in a sheet round the back and sides, from the widest part of the head down. */
  const curtain = ({ len, open = 0.95, flare = 0.012, wave = 0, curl = 0, cls = HAIR, yTop = eyeY + 0.045, inset = 0, lo = 0.4, lock = 0.005 }) => {
    const U = 56, V = 13, start = P.length / 3, tris = [];
    for (let u = 0; u <= U; u++) {
      const a = mix(open, Math.PI * 2 - open, u / U); // 0 = straight ahead
      const dx = Math.sin(a), dz = Math.cos(a);
      const sideways = Math.abs(dx);
      const lk = noise(u * 0.9, 3, len * 50) - 0.5, tip = noise(u * 0.55, 9, 1) * 0.035;
      for (let v = 0; v <= V; v++) {
        const t = v / V, y = yTop - t * (len - tip * (cls === HAIR ? 1 : 0.2));
        const shoulderY = neckY - 0.02;
        // lies against the head, then over the shoulders and back
        const rx = xMax + 0.012 - inset, rz = halfZ + 0.014 - inset;
        const drop = smoothstep(eyeY - 0.03, neckY, y);
        const nx = mix(rx, rx * 0.93, drop), nz = mix(rz, rz * 0.8, drop);
        const over = smoothstep(shoulderY + 0.03, shoulderY - 0.09, y);
        const w = wave * Math.sin(t * 13 + u * 0.35) * t + lk * lock * 2 * (0.4 + t) + flare * t - curl * smoothstep(0.7, 1, t);
        const r = 1 - (1 - smoothstep(0, 5, Math.min(u, U - u))) * 0.13;
        newVert(dx * (nx + w + over * 0.012 * sideways) * r, y, midZ + dz * (nz + w) - over * (dz < 0 ? 0.075 : -0.05), fall(y, neckY, neckY - 0.2), v === V ? 205 : 235 + Math.round(lk * 36));
      }
    }
    for (let u = 0; u < U; u++) for (let v = 0; v < V; v++) { const a = start + u * (V + 1) + v, b = a + V + 1; tris.push(a, a + 1, b, b, a + 1, b + 1); }
    parts.push({ cls, tris, lo, hi: 1 });
  };
  /** Rope-like strands from all over the scalp. */
  const strands = (rows, len, radius, segs = 7) => {
    for (const [elev, count] of rows) for (let k = 0; k < count; k++) {
      const a = mix(0.95, Math.PI * 2 - 0.95, (k + 0.5) / count) + (rand() - 0.5) * 0.12;
      const e = elev + (rand() - 0.5) * 0.1, L = len * (0.82 + rand() * 0.3);
      const x0 = Math.sin(a) * (xMax + 0.004) * Math.cos(e), z0 = midZ + Math.cos(a) * (halfZ + 0.006) * Math.cos(e), y0 = eyeY + 0.035 + Math.sin(e) * (top - 0.03);
      const pts = [];
      for (let j = 0; j <= segs; j++) {
        const t = j / segs, y = y0 - Math.max(0, t * L - 0.012 * Math.sin(t * 3)), out = 0.016 + 0.02 * smoothstep(0, 0.35, t);
        const k2 = Math.max(Math.cos(e), smoothstep(0, 0.35, t));
        const inn = smoothstep(eyeY - 0.03, neckY, y) * 0.14, over = smoothstep(neckY + 0.01, neckY - 0.09, y);
        pts.push([Math.sin(a) * (xMax + out) * k2 * (1 - inn), y, midZ + Math.cos(a) * (halfZ + out) * k2 * (1 - inn) - over * (Math.cos(a) < 0 ? 0.075 : -0.055)]);
        void x0; void z0;
      }
      tube(HAIR, pts, (t, kk) => radius * (1 - t * 0.35) * (1 + 0.2 * Math.cos(t * 26 + kk)), (t) => fall(pts[Math.round(t * segs)][1], neckY, neckY - 0.2), 6, 215 + Math.round(rand() * 40), 0.45);
    }
  };
  const under = Boolean(hat); // a hat squashes what is beneath it
  const tuft = (x, y, z, f, a) => (noise(x * f, y * f, z * f) - 0.35) * a;
  switch (o.hair) {
    case 'buzz': cap(() => 0.005); break;
    case 'fade': cap((x, y, z) => 0.003 + 0.013 * upness(y) + tuft(x, y, z, 90, 0.003)); break;
    case 'crop': cap((x, y, z) => 0.006 + 0.012 * upness(y) + tuft(x, y, z, 80, 0.004)); break;
    case 'hightop': cap((x, y, z) => 0.004 + tuft(x, y, z, 80, 0.003), { move: (q) => { const u = smoothstep(eyeY + 0.05, eyeY + 0.085, q[1]); return [q[0] * (1 + u * 0.05), q[1] + u * (mix(crown + 0.055, q[1] + 0.05, 0.25) - q[1]), q[2] + u * 0.004]; } }); break;
    case 'afro': cap(() => 0.01, { smooth: 5, fade: [1, 1, 1, 1], move: (q, nn) => { const c = [0, eyeY + 0.055, midZ - 0.012], d = q.map((v, k) => v - c[k]), l = Math.hypot(...d) || 1, k = smoothstep(eyeY - 0.075, eyeY + 0.03, q[1]), R = 0.157 + 0.012 * noise(q[0] * 45, q[1] * 45, q[2] * 45); void nn; return q.map((v, m) => mix(v, c[m] + (d[m] / l) * R, k * (m === 2 && d[2] > 0 ? 0.75 : 1))); } }); break;
    case 'receding': cap((x, y, z) => 0.0045 + 0.004 * upness(y) + tuft(x, y, z, 60, 0.003), { raise: 0.05 }); break;
    case 'fringe': cap((x, y, z) => 0.009 + 0.016 * upness(y) + tuft(x * 1.6, y * 0.6, z * 1.6, 55, 0.012), { fade: [0.6, 0.9, 1, 1], move: (q) => { const f = smoothstep(midZ + halfZ * 0.55, midZ + halfZ, q[2]) * smoothstep(eyeY + 0.095, eyeY + 0.055, q[1]); return [q[0], q[1] - f * (0.026 + noise(q[0] * 70, 1, 1) * 0.014), q[2] + f * 0.006]; } }); break;
    case 'swept': cap((x, y, z) => 0.006 + 0.026 * upness(y) * smoothstep(-0.07, 0.05, x) + 0.008 * upness(y) + tuft(x * 0.6, y, z * 1.7, 60, 0.01), { move: (q) => { const u = upness(q[1]) * smoothstep(midZ, midZ + halfZ, q[2]); return [q[0] + u * 0.012, q[1] + u * 0.012, q[2]]; } }); break;
    case 'wavy': cap((x, y, z) => 0.009 + 0.017 * upness(y) + tuft(x, y, z, 42, 0.02)); break;
    case 'pixie': cap((x, y, z) => 0.012 + 0.017 * upness(y) + tuft(x * 1.4, y * 0.8, z * 1.4, 50, 0.014), { move: (q) => { const f = smoothstep(midZ + halfZ * 0.6, midZ + halfZ, q[2]) * smoothstep(eyeY + 0.09, eyeY + 0.055, q[1]); return [q[0] + f * 0.008, q[1] - f * 0.016, q[2] + f * 0.004]; } }); break;
    case 'locs': cap((x, y, z) => 0.008 + tuft(x, y, z, 80, 0.004)); strands([[0.15, 26], [0.62, 20], [1.05, 13]], 0.18, 0.0075); break;
    case 'braids': cap((x, y, z) => 0.007 + tuft(x, y * 0.3, z, 120, 0.004)); strands([[0.02, 30], [0.4, 24]], 0.34, 0.0068, 8); break;
    case 'bob': cap((x, y) => 0.015 + 0.01 * upness(y), { fade: [0.6, 0.9, 1, 1], move: (q) => { const f = smoothstep(midZ + halfZ * 0.6, midZ + halfZ, q[2]) * smoothstep(eyeY + 0.09, eyeY + 0.055, q[1]); return [q[0], q[1] - f * 0.032, q[2] + f * 0.005]; } }); curtain({ len: 0.155, open: 0.92, flare: 0.012, curl: 0.02, yTop: eyeY + 0.05, inset: -0.004, lock: 0.003 }); break;
    case 'long': cap((x, y) => 0.012 + 0.01 * upness(y)); curtain({ len: 0.4, open: 1.08, flare: 0.004, inset: -0.001 }); break;
    case 'waves': cap((x, y, z) => 0.014 + 0.014 * upness(y) + tuft(x, y, z, 40, 0.01)); curtain({ len: 0.33, open: 1.02, flare: 0.026, wave: 0.011, inset: -0.005, lock: 0.009 }); break;
    case 'ponytail': {
      cap((x, y, z) => 0.007 + 0.004 * upness(y) + tuft(x * 0.5, y, z * 0.3, 90, 0.003));
      for (const q of [-1, 1]) { // loose strands beside the face
        const l = []; for (let j = 0; j <= 7; j++) { const t = j / 7; l.push([q * (xMax * 0.8 + 0.014 * Math.sin(t * 2.6) + 0.004), eyeY + 0.072 - t * 0.135, midZ + halfZ * (0.72 - 0.2 * t) + 0.012]); }
        tube(HAIR, l, (t) => 0.0085 * Math.sin(Math.min(1, 0.25 + t * 1.1) * 2.6) + 0.0012, headW, 6);
      }
      const z0 = zMin - 0.012, y0 = eyeY + 0.07, pts = [];
      for (let j = 0; j <= 11; j++) { const t = j / 11; pts.push([Math.sin(t * 5) * 0.006, y0 + 0.022 * Math.sin(Math.min(1, t * 4) * 1.6) - t * t * 0.31 - t * 0.02, z0 + 0.012 - 0.062 * Math.sin(Math.min(1, t * 1.6) * 1.57) + t * 0.018]); }
      tube(HAIR, pts, (t, k) => (0.013 + 0.019 * Math.sin(Math.min(1, t * 1.5 + 0.1) * 2.4)) * (1 + 0.14 * Math.cos(k * 2.6)), (t) => fall(pts[Math.round(t * 11)][1] + 0.06, neckY, neckY - 0.2), 10);
      break;
    }
    case 'bun': cap((x, y, z) => 0.008 + 0.006 * upness(y) + tuft(x * 0.6, y, z * 0.4, 80, 0.003)); ball(HAIR, [0, eyeY + 0.085, zMin - 0.018], [0.04, 0.038, 0.034], headW, 0.25); break;
    default:
  }

  // -------- beards
  if (o.beard >= 0.9 && !female) {
    const chinY = (() => { let y = 9; for (let i = 0; i < VCOUNT; i++) if (isBody[i] && Math.abs(pos[i * 3]) < 0.012 && pos[i * 3 + 2] > midZ + halfZ * 0.55 && pos[i * 3 + 1] > neckY) y = Math.min(y, pos[i * 3 + 1]); return y; })();
    const list = info.filter((f) => {
      if (!f.v.every((i) => onHead(i)) || f.y > noseY - 0.008 || f.z < midZ + 0.012) return false;
      const jaw = mix(noseY - 0.012, noseY + 0.012, smoothstep(0.045, 0.07, Math.abs(f.x)));
      if (f.y > jaw) return false;
      if (Math.hypot(f.x / (lipX + 0.005), (f.y - lipY) / 0.0135) < 1) return false;
      return f.y > chinY - 0.012 && !(f.y > lipY + 0.012 && Math.abs(f.x) > 0.03 && Math.abs(f.x) < 0.047);
    });
    layer(list.map((f) => f.v), { cls: HAIR, smooth: 1, hem: 2, lo: 0.5, hi: 1, softEdge: true, turn: 1, fade: [0.15, 0.7, 1, 1], lift: (x, y, z) => 0.003 + (0.012 * smoothstep(lipY, chinY + 0.004, y) + 0.003) * (0.75 + 0.5 * noise(x * 120, y * 60, z * 120)) });
  }

  // -------- hats, wraps and scarves
  const brim = (x, y, z) => eyeY + hatLine[0] + hatLine[1] * ((z - midZ) / halfZ);
  const crownFaces = () => { const l = info.filter((f) => f.y > eyeY - 0.05 && f.y > eyeY + hatLine[0] + hatLine[1] * ((f.z - midZ) / halfZ)).map((f) => f.v); covers.push(l); return l; };
  if (o.gear === 'cap') {
    layer(crownFaces(), { cls: GEAR, snap: brim, smooth: 6, hem: 12, lo: 0.4, hi: 1, lift: (x, y) => 0.017 + 0.013 * upness(y) });
    const U = 16, V = 4, start = P.length / 3, tris = [];
    for (let v = 0; v <= V; v++) for (let u = 0; u <= U; u++) { const a = mix(-1.15, 1.15, u / U), t = v / V, r = 1 + t * 0.62 * Math.cos(a * 1.1) ; newVert(Math.sin(a) * (xMax + 0.012) * (1 + t * 0.05), eyeY + 0.074 - t * 0.02 - 0.012 * Math.sin(a) ** 2, midZ + Math.cos(a) * (halfZ + 0.012) * r, headW, 225); }
    for (let v = 0; v < V; v++) for (let u = 0; u < U; u++) { const a = start + v * (U + 1) + u; tris.push(a, a + U + 1, a + 1, a + 1, a + U + 1, a + U + 2); }
    parts.push({ cls: GEAR, tris, lo: 0.6, hi: 1 });
  } else if (o.gear === 'beanie') {
    layer(crownFaces(), { cls: GEAR, snap: brim, smooth: 9, hem: 12, lo: 0.4, hi: 1, lift: (x, y, z) => 0.018 + 0.018 * upness(y) + (y < eyeY + 0.05 ? 0.004 : 0) + folds(x, y, z, 30, 0.004) });
  } else if (o.gear === 'kufi') {
    layer(crownFaces(), { cls: GEAR, snap: brim, smooth: 6, hem: 12, lo: 0.4, hi: 1, lift: () => 0.014, move: (q) => { const u = smoothstep(eyeY + 0.062, eyeY + 0.1, q[1]); return [q[0], mix(q[1], Math.min(crown + 0.022, q[1] + 0.04), u), q[2]]; } });
  } else if (o.gear === 'wrap') {
    layer(crownFaces(), { cls: GEAR, snap: brim, smooth: 9, hem: 12, lo: 0.4, hi: 1, lift: (x, y, z) => 0.02 + 0.016 * upness(y) + 0.005 * Math.sin((y + x * 0.5 + z * 0.35) * 130) });
    for (const [h, r, t] of [[0.075, 1.12, 0.2], [0.105, 1.0, -0.22], [0.13, 0.78, 0.15]]) {
      const pts = []; for (let k = 0; k <= 26; k++) { const a = (k / 26) * Math.PI * 2; pts.push([Math.sin(a) * (xMax + 0.008) * r, eyeY + h + Math.cos(a) * 0.022 + Math.sin(a) * t * 0.07, midZ - 0.008 + Math.cos(a) * (halfZ + 0.002) * r]); }
      tube(GEAR, pts, (q, k) => 0.021 * (1 + 0.12 * Math.cos(k * 2)), headW, 8, 240, 0.5);
    }
    ball(GEAR, [0.03, eyeY + 0.135, midZ + halfZ * 0.72], [0.032, 0.026, 0.024], headW, 0.4);
  } else if (o.gear === 'hijab') {
    const faceHole = (f) => f.z > midZ && Math.hypot(f.x / (xMax * 0.8), (f.y - (eyeY - 0.022)) / 0.088) < 1;
    const list = info.filter((f) => !isArm(f.b) && f.y > neckY - 0.075 - 0.05 * smoothstep(midZ, midZ + 0.1, f.z) && !faceHole(f) && Math.abs(f.x) < 0.17 && (onHeadFace(f) || f.y > eyeY - 0.03 || f.z < midZ + halfZ * 0.98)).map((f) => f.v);
    covers.push(list.filter((v) => mid(v, 1) > neckY + 0.02));
    layer(list, { cls: GEAR, smooth: 26, hem: 40, lo: 0.3, hi: 1, turn: 0.5, lift: (x, y, z) => mix(0.034, 0.02, smoothstep(neckY, eyeY + 0.03, y)) + 0.012 * upness(y) + 0.0045 * Math.sin(y * 115 + Math.abs(x) * 40 + z * 30) * smoothstep(eyeY, neckY, y) });
  } else if (o.gear === 'headcloth') {
    layer(crownFaces(), { cls: GEAR, snap: brim, smooth: 8, hem: 12, lo: 0.4, hi: 1, lift: () => 0.022 });
    curtain({ len: 0.36, open: 0.88, flare: 0.045, wave: 0.004, cls: GEAR, yTop: eyeY + 0.062, inset: -0.002, lock: 0.008 });
    for (const h of [0.078, 0.09]) { const pts = []; for (let k = 0; k <= 26; k++) { const a = (k / 26) * Math.PI * 2; pts.push([Math.sin(a) * (xMax + 0.012), eyeY + h, midZ + Math.cos(a) * (halfZ + 0.012)]); } tube(DARK, pts, 0.0062, headW, 6, 255, 0.6); }
  }
  void under;
  if (o.glasses) {
    for (const [k, c] of eyeC.entries()) {
      const pts = [], sx = Math.sign(c[0]); for (let j = 0; j <= 18; j++) { const a = (j / 18) * Math.PI * 2; pts.push([c[0] + sx * 0.002 + Math.cos(a) * 0.0235, c[1] - 0.003 + Math.sin(a) * 0.0185, eyeZ + 0.027 - Math.abs(Math.cos(a)) * 0.002]); }
      tube(DARK, pts, 0.0015, headW, 5, 255, 0.7);
      tube(DARK, [[c[0] + sx * 0.0255, c[1] + 0.003, eyeZ + 0.025], [sx * (xMax + 0.004), c[1] + 0.005, eyeZ - 0.02], [sx * (xMax + 0.004), c[1] + 0.003, midZ - 0.005]], 0.0014, headW, 5, 255, 1);
      if (k === 0) tube(DARK, [[-0.0085, c[1] + 0.002, eyeZ + 0.028], [0, c[1] + 0.005, eyeZ + 0.031], [0.0085, c[1] + 0.002, eyeZ + 0.028]], 0.0014, headW, 5, 255, 1);
    }
  }

  // -------- skin hidden under hair and hats goes, so it can never show through
  const erode = (list, n) => { let cur = list; for (let k = 0; k < n; k++) { const e = new Map(); for (const v of cur) v.forEach((a, m) => { const b = v[(m + 1) % v.length], key = a < b ? `${a}_${b}` : `${b}_${a}`; e.set(key, (e.get(key) ?? 0) + 1); }); const edge = new Set(); for (const [key, c] of e) if (c === 1) key.split('_').forEach((x) => edge.add(+x)); cur = cur.filter((v) => !v.some((x) => edge.has(x))); } return cur; };
  const gone = new Set(covers.flatMap((l) => erode(l, 1)).map((v) => v[0] + '_' + v[1] + '_' + v[2]));
  const faceSkin = parts.find((q) => q.face);
  faceSkin.tris = tri(bare.filter((f) => f.y > neckY - 0.06 && !isArm(f.b) && !isLeg(f.b) && !gone.has(f.v[0] + '_' + f.v[1] + '_' + f.v[2])));

  // skin that carries on under the clothes sinks a little, so it cannot poke through them
  {
    const seen = new Set(info.filter((f) => !inTop(f) && !inBottom(f) && !inShoe(f)).flatMap((f) => f.v));
    const N = new Map();
    for (const { v } of info) {
      const [a, b, c] = [v[0], v[1], v[2]].map((i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]);
      const u = a.map((q, k) => b[k] - q), w = a.map((q, k) => c[k] - q), x = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      for (const i of v) { const m = N.get(i) ?? N.set(i, [0, 0, 0]).get(i); for (let k = 0; k < 3; k++) m[k] += x[k]; }
    }
    for (const [i, m] of N) if (!seen.has(i)) { const l = Math.hypot(...m) || 1; for (let k = 0; k < 3; k++) P[i * 3 + k] -= (m[k] / l) * 0.009; }
  }

  // -------- levels of detail
  await MeshoptSimplifier.ready;
  const all = new Float32Array(P);
  const reduce = (list, ratio, err, lock) => {
    if (!list.length || ratio >= 1) return Uint32Array.from(list);
    const idx = Uint32Array.from(list);
    return MeshoptSimplifier.simplify(idx, all, 3, Math.max(3, Math.floor((idx.length * ratio) / 3) * 3), err, lock ? ['LockBorder'] : [])[0];
  };
  const lod = (key, err) => CLASS_NAMES.map((_, c) => parts.filter((q) => q.cls === c).flatMap((q) => Array.from(reduce(q.tris, q[key], err, q.face))));
  return { o, bones, P, C, W, iHead, hi: lod('hi', 0.01), lo: lod('lo', 0.05) };
}

// ---------------------------------------------------------------- writing
function encode(m, withHi) {
  const { o, P, C, W } = m;
  const sets = withHi ? [m.hi, m.lo] : [m.lo];
  const used = new Int32Array(P.length / 3).fill(-1), order = [];
  for (const set of sets) for (const list of set) for (const i of list) if (used[i] < 0) { used[i] = order.length; order.push(i); }
  const n = order.length;
  if (n > 65535) throw new Error('too many vertices: ' + n);
  // positions in tenths of a millimetre
  const pos = new Int16Array(n * 3), col = new Uint8Array(n * 3), J = new Uint8Array(n * 4), Q = new Uint8Array(n * 4);
  order.forEach((i, j) => {
    for (let k = 0; k < 3; k++) { pos[j * 3 + k] = Math.round(P[i * 3 + k] * 10000); col[j * 3 + k] = C[i * 3 + k]; }
    const t = [...W[i].entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
    if (!t.length) t.push([m.iHead, 1]);
    const sum = t.reduce((a, b) => a + b[1], 0);
    let acc = 0;
    t.forEach(([b, w], k) => { const q = k === t.length - 1 ? 255 - acc : Math.min(255 - acc, Math.round((w / sum) * 255)); J[j * 4 + k] = b; Q[j * 4 + k] = q; acc += q; });
  });
  const chunks = []; let offset = 0;
  const add = (arr) => { const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength), pad = (4 - (b.length % 4)) % 4, e = { offset, length: arr.length }; chunks.push(b, Buffer.alloc(pad)); offset += b.length + pad; return e; };
  const ids = (set) => set.map((l) => add(Uint16Array.from(l, (i) => used[i])));
  const header = {
    version: 2, id: o.id, lead: Boolean(o.lead), gender: o.g, height: o.height, age: o.age, hair: o.hair, beard: o.beard ?? 0, grey: Boolean(o.grey), gear: o.gear ?? null, sleeve: o.sleeve, top: o.top, bottom: o.bottom, straight: o.race[0] < 0.5 && !/afro|locs|braids/.test(o.hair),
    skin: o.skin, only: o.only ?? null, classes: CLASS_NAMES, vertexCount: n,
    bones: m.bones.map((b) => ({ name: b.name, parent: b.parent, head: b.head.map((v) => +v.toFixed(5)) })),
    position: add(pos), color: add(col), joints: add(J), weights: add(Q),
    lods: withHi ? { hi: ids(m.hi), lo: ids(m.lo) } : { lo: ids(m.lo) },
  };
  const h = Buffer.from(JSON.stringify(header)), pad = (4 - ((4 + h.length) % 4)) % 4, len = Buffer.alloc(4);
  len.writeUInt32LE(h.length + pad);
  return Buffer.concat([len, h, Buffer.alloc(pad, 32), ...chunks]);
}
const pack = (list) => { const n = Buffer.alloc(4 + list.length * 4); n.writeUInt32LE(list.length); list.forEach((b, i) => n.writeUInt32LE(b.length, 4 + i * 4)); return Buffer.concat([n, ...list]); };

const only = process.argv.slice(2);
const tri = (s) => Math.round(s.reduce((a, l) => a + l.length / 3, 0));
const small = [], big = [];
for (const o of PEOPLE) {
  if (only.length && !only.includes(o.id)) continue;
  const m = await build(o);
  small.push(encode(m, o.lead));
  big.push(encode(m, true));
  console.log(o.id.padEnd(10), 'crowd', tri(m.lo), 'detailed', tri(m.hi), 'by part', m.lo.map((l) => l.length / 3).join(' '), Math.round(small.at(-1).length / 1024) + ' KB');
}
fs.mkdirSync(OUT, { recursive: true });
const file = pack(small);
if (!only.length) { fs.writeFileSync(path.join(OUT, 'people.bin'), file); console.log('people.bin', Math.round(file.length / 1024), 'KB, gzipped', Math.round(zlib.gzipSync(file).length / 1024)); }
fs.writeFileSync(path.join(CACHE, 'people-hi.bin'), pack(big));
