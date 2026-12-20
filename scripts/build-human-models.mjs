#!/usr/bin/env node
/**
 * Builds the game's realistic human bodies from the MakeHuman base mesh (CC0).
 *
 *   NODE_USE_ENV_PROXY=1 node scripts/build-human-models.mjs
 *
 * Downloads the MakeHuman hm08 base mesh, African male/female macro targets, the default
 * skeleton and its skin weights (all released as CC0 by the MakeHuman team), then:
 *   - morphs the base mesh into a young adult man / woman,
 *   - collapses the 163-bone face/hand rig to the ~36 bones the game animates,
 *   - splits faces into clothing regions (skin, top, forearm, bottom, shoes, hair, eyes, lashes),
 *   - bakes lip / eyebrow / iris shading into vertex colours,
 *   - adds braids to the female hair,
 *   - simplifies to a hero LOD and a crowd LOD (meshoptimizer),
 * and writes public/models/human-{male,female}.bin (format described in src/game/humanModels.ts).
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

const SKIN = 0, TOP = 1, FOREARM = 2, BOTTOM = 3, SHOES = 4, HAIR = 5, EYE = 6, LASH = 7;
const CLASS_NAMES = ['skin', 'top', 'forearm', 'bottom', 'shoes', 'hair', 'eye', 'lash'];

function build(gender) {
  const female = gender === 'female';
  return (async () => {
    const pos = basePos.slice();
    applyTarget(pos, await target(`macrodetails/african-${gender}-young`), 1);
    applyTarget(
      pos,
      await target(`macrodetails/universal-${gender}-young-${female ? 'averagemuscle' : 'maxmuscle'}-averageweight`),
      female ? 1 : 0.45,
    );

    // -------- scale to metres, feet on the ground, centred on x/z
    let minY = Infinity, maxY = -Infinity;
    const bodyVerts = new Set();
    for (const f of faces) if (f.group === 'body') f.v.forEach((i) => bodyVerts.add(i));
    for (const i of bodyVerts) {
      minY = Math.min(minY, pos[i * 3 + 1]);
      maxY = Math.max(maxY, pos[i * 3 + 1]);
    }
    const height = female ? 1.68 : 1.8;
    const s = height / (maxY - minY);
    for (let i = 0; i < VCOUNT; i++) {
      pos[i * 3] *= s;
      pos[i * 3 + 1] = (pos[i * 3 + 1] - minY) * s;
      pos[i * 3 + 2] *= s;
    }

    // -------- joints and kept bones
    const jointPos = (name) => {
      const idx = skel.joints[name];
      const out = [0, 0, 0];
      for (const i of idx) for (let k = 0; k < 3; k++) out[k] += pos[i * 3 + k];
      return out.map((v) => v / idx.length);
    };
    const keptNames = Object.keys(boneDefs).filter((n) => KEEP.has(n));
    // parents before children
    keptNames.sort((a, b) => depth(a) - depth(b));
    function depth(n) {
      let d = 0;
      for (let p = boneDefs[n].parent; p; p = boneDefs[p].parent) d++;
      return d;
    }
    const boneIndex = new Map(keptNames.map((n, i) => [n, i]));
    const bones = keptNames.map((n) => ({
      name: n,
      parent: boneDefs[n].parent ? boneIndex.get(keptOf(boneDefs[n].parent)) : -1,
      head: jointPos(boneDefs[n].head),
    }));

    // -------- weights (collapsed, top 4)
    const vw = Array.from({ length: VCOUNT }, () => new Map());
    const dominantOrig = new Array(VCOUNT).fill(null);
    const dominantW = new Float32Array(VCOUNT);
    for (const [bone, list] of Object.entries(weightsJson.weights)) {
      const kept = boneIndex.get(keptOf(bone));
      for (const [vi, w] of list) {
        vw[vi].set(kept, (vw[vi].get(kept) ?? 0) + w);
        if (w > dominantW[vi]) {
          dominantW[vi] = w;
          dominantOrig[vi] = bone;
        }
      }
    }
    const headIdx = boneIndex.get('head');

    // -------- classify vertices
    const waistY = bones[boneIndex.get('spine04')].head[1] + 0.03 * (female ? 1 : 1.2);
    const groupOfVert = new Array(VCOUNT).fill('body');
    for (const f of faces) for (const i of f.v) if (f.group !== 'body') groupOfVert[i] = f.group;
    const vClass = new Uint8Array(VCOUNT);
    for (let i = 0; i < VCOUNT; i++) {
      const b = dominantOrig[i] ?? 'head';
      const y = pos[i * 3 + 1];
      let c = SKIN;
      if (/^(foot|toe)/.test(b)) c = SHOES;
      else if (/^lowerleg02/.test(b) && y < 0.11) c = SHOES;
      else if (/^(lowerarm)/.test(b)) c = FOREARM;
      else if (/^(wrist|finger|metacarpal)/.test(b)) c = SKIN;
      else if (/^(pelvis|upperleg|lowerleg|root)/.test(b)) c = BOTTOM;
      else if (/^(spine|clavicle|shoulder|upperarm|breast)/.test(b)) c = y < waistY && /^spine0[45]|^root/.test(b) ? BOTTOM : TOP;
      else if (/^neck01/.test(b) && y < bones[boneIndex.get('neck01')].head[1] + 0.02) c = TOP;
      vClass[i] = c;
    }

    // -------- eyes and face shading (vertex colours, 0..255)
    const col = new Uint8Array(VCOUNT * 3).fill(255);
    const eyeCentre = {};
    for (const g of ['helper-l-eye', 'helper-r-eye']) {
      const set = new Set();
      for (const f of faces) if (f.group === g) f.v.forEach((i) => set.add(i));
      const c = [0, 0, 0];
      for (const i of set) for (let k = 0; k < 3; k++) c[k] += pos[i * 3 + k];
      for (let k = 0; k < 3; k++) c[k] /= set.size;
      let r = 0;
      for (const i of set) r = Math.max(r, Math.hypot(pos[i * 3] - c[0], pos[i * 3 + 1] - c[1], pos[i * 3 + 2] - c[2]));
      eyeCentre[g] = { c, r };
      for (const i of set) {
        const dz = (pos[i * 3 + 2] - c[2]) / r;
        const dx = (pos[i * 3] - c[0]) / r;
        const dy = (pos[i * 3 + 1] - c[1]) / r;
        const fwd = dz / Math.max(1e-6, Math.hypot(dx, dy, dz));
        const rgb = fwd > 0.93 ? [6, 5, 4] : fwd > 0.74 ? [58, 34, 18] : [205, 198, 188];
        col.set(rgb, i * 3);
      }
    }
    const eyes = Object.values(eyeCentre);
    const eyeY = (eyes[0].c[1] + eyes[1].c[1]) / 2;
    const eyeZ = (eyes[0].c[2] + eyes[1].c[2]) / 2;
    for (let i = 0; i < VCOUNT; i++) {
      if (groupOfVert[i] !== 'body' || vClass[i] !== SKIN) continue;
      const b = dominantOrig[i] ?? '';
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
      if (/^oris/.test(b) && dominantW[i] > 0.35) {
        // lips: a touch darker and warmer
        const t = Math.min(1, (dominantW[i] - 0.35) * 2.2);
        col.set([255 - 70 * t, 255 - 95 * t, 255 - 90 * t].map(Math.round), i * 3);
      }
      for (const e of eyes) {
        const ex = x - e.c[0], ey = y - e.c[1], ez = z - e.c[2];
        // eyebrow arc above each eye, on the front of the face
        if (ez > -0.004 && ey > e.r * 1.25 && ey < e.r * 2.05 && Math.abs(ex) < e.r * 1.55) {
          const arc = ey - e.r * (1.45 + 0.25 * (1 - (ex / (e.r * 1.55)) ** 2));
          if (Math.abs(arc) < e.r * (female ? 0.22 : 0.32)) col.set([70, 60, 55], i * 3);
        }
      }
    }

    // -------- clothing: smooth away anatomy under fabric, then lift it off the skin
    {
      const nbr = Array.from({ length: VCOUNT }, () => new Set());
      for (const f of faces) {
        if (f.group !== 'body') continue;
        const v = f.v;
        for (let k = 0; k < v.length; k++) {
          const a = v[k], b = v[(k + 1) % v.length];
          nbr[a].add(b);
          nbr[b].add(a);
        }
      }
      const smooth = (cls, iters, amt) => {
        for (let it = 0; it < iters; it++) {
          const next = pos.slice();
          for (let i = 0; i < VCOUNT; i++) {
            if (groupOfVert[i] !== 'body' || vClass[i] !== cls || nbr[i].size === 0) continue;
            const c = [0, 0, 0];
            for (const j of nbr[i]) for (let k = 0; k < 3; k++) c[k] += pos[j * 3 + k];
            for (let k = 0; k < 3; k++) next[i * 3 + k] = pos[i * 3 + k] * (1 - amt) + (c[k] / nbr[i].size) * amt;
          }
          for (let i = 0; i < pos.length; i++) pos[i] = next[i];
        }
      };
      smooth(SHOES, 14, 0.7);
      smooth(TOP, female ? 16 : 8, 0.5);
      smooth(BOTTOM, 2, 0.5);
      // vertex normals of the body
      const nrm = new Float32Array(VCOUNT * 3);
      for (const f of faces) {
        if (f.group !== 'body') continue;
        const v = f.v;
        for (let k = 1; k + 1 < v.length; k++) {
          const a = v[0], b = v[k], c = v[k + 1];
          const ux = pos[b * 3] - pos[a * 3], uy = pos[b * 3 + 1] - pos[a * 3 + 1], uz = pos[b * 3 + 2] - pos[a * 3 + 2];
          const wx = pos[c * 3] - pos[a * 3], wy = pos[c * 3 + 1] - pos[a * 3 + 1], wz = pos[c * 3 + 2] - pos[a * 3 + 2];
          const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
          for (const i of [a, b, c]) { nrm[i * 3] += nx; nrm[i * 3 + 1] += ny; nrm[i * 3 + 2] += nz; }
        }
      }
      const lift = { [TOP]: 0.006, [FOREARM]: 0.004, [BOTTOM]: 0.005, [SHOES]: 0.009 };
      for (let i = 0; i < VCOUNT; i++) {
        const d = lift[vClass[i]];
        if (!d || groupOfVert[i] !== 'body') continue;
        const l = Math.hypot(nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]) || 1;
        for (let k = 0; k < 3; k++) pos[i * 3 + k] += (nrm[i * 3 + k] / l) * d;
      }
    }

    // -------- fabric shading baked into vertex colours: hems, side seams, slight weave noise
    {
      const nbr2 = Array.from({ length: VCOUNT }, () => []);
      for (const f of faces) {
        if (f.group !== 'body') continue;
        for (let k = 0; k < f.v.length; k++) { const a = f.v[k], b = f.v[(k + 1) % f.v.length]; nbr2[a].push(b); nbr2[b].push(a); }
      }
      let seed = female ? 7 : 3;
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < VCOUNT; i++) {
        const c = vClass[i];
        if (groupOfVert[i] !== 'body' || (c !== TOP && c !== BOTTOM && c !== FOREARM && c !== SHOES)) continue;
        let k = 0.94 + rnd() * 0.08;
        if (nbr2[i].some((j) => vClass[j] !== c && !(c === TOP && vClass[j] === FOREARM) && !(c === FOREARM && vClass[j] === TOP))) k *= 0.72; // hem / collar
        if (c === BOTTOM && Math.abs(Math.abs(pos[i * 3]) - (female ? 0.16 : 0.175)) < 0.006 && pos[i * 3 + 1] < waistY - 0.05) k *= 0.8; // outer seam
        if (c === SHOES && pos[i * 3 + 1] < 0.022) k *= 0.45; // sole
        const v = Math.round(255 * Math.min(1, k));
        col.set([v, v, v], i * 3);
      }
    }

    // -------- triangles per class
    const tris = Array.from({ length: CLASS_NAMES.length }, () => []);
    const keepGroup = (g) =>
      g === 'body' || g === 'helper-hair' || g === 'helper-l-eye' || g === 'helper-r-eye' || g.startsWith('helper-l-eyelashes') || g.startsWith('helper-r-eyelashes');
    for (const f of faces) {
      if (!keepGroup(f.group)) continue;
      let cls;
      if (f.group === 'helper-hair') {
        const c = [0, 0, 0];
        for (const i of f.v) for (let k = 0; k < 3; k++) c[k] += pos[i * 3 + k] / f.v.length;
        const faceFront = c[2] > eyeZ - (female ? 0.03 : 0.04);
        if (faceFront && c[1] < eyeY + (female ? 0.05 : 0.065)) continue; // keep the face clear
        if (!female && c[1] < eyeY + 0.01) continue; // short cut for men
        cls = HAIR;
      }
      else if (f.group.includes('eyelashes')) cls = LASH;
      else if (f.group.includes('eye')) cls = EYE;
      else {
        const counts = new Map();
        for (const i of f.v) counts.set(vClass[i], (counts.get(vClass[i]) ?? 0) + 1);
        cls = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
      }
      const v = f.v;
      for (let k = 1; k + 1 < v.length; k++) tris[cls].push(v[0], v[k], v[k + 1]);
    }

    // helper vertices carry no weights in the rig: pin them to the head
    for (let i = 0; i < VCOUNT; i++) if (groupOfVert[i] !== 'body' && vw[i].size === 0) vw[i].set(headIdx, 1);

    // -------- vertex buffers (positions are shared by every class)
    const P = Array.from(pos);
    const C = Array.from(col);
    const W = vw;

    // braids for the female lead: strands hanging from the back of the hair cap
    if (female) {
      const hairVerts = new Set(tris[HAIR]);
      const headPos = bones[headIdx].head;
      const neckIdx = boneIndex.get('neck01');
      const spine01 = boneIndex.get('spine01');
      let capMinY = Infinity;
      for (const i of hairVerts) capMinY = Math.min(capMinY, P[i * 3 + 1]);
      const roots = [];
      const N = 22;
      for (let k = 0; k < N; k++) {
        const a = Math.PI * (0.18 + (0.64 * k) / (N - 1)); // around the back and sides
        const dir = [Math.cos(a), 0, -Math.sin(a)];
        let best = -1, bestScore = -Infinity;
        for (const i of hairVerts) {
          const dx = P[i * 3] - headPos[0], dz = P[i * 3 + 2] - headPos[2];
          const y = P[i * 3 + 1];
          if (y > capMinY + 0.05) continue;
          const score = (dx * dir[0] + dz * dir[2]) / Math.hypot(dx, dz) - Math.abs(y - (capMinY + 0.02)) * 4;
          if (score > bestScore) { bestScore = score; best = i; }
        }
        if (best >= 0) roots.push([P[best * 3], P[best * 3 + 1], P[best * 3 + 2], dir]);
      }
      const SEG = 7, RAD = 6, len = 0.2;
      for (const [rx, ry, rz, dir] of roots) {
        const ringStart = P.length / 3;
        for (let j = 0; j <= SEG; j++) {
          const t = j / SEG;
          const cx = rx + dir[0] * (0.012 + t * 0.03);
          const cz = rz + dir[2] * (0.012 + t * 0.03) - t * 0.02;
          const cy = ry - t * len;
          const r = 0.0085 * (1 - t * 0.35);
          for (let k = 0; k < RAD; k++) {
            const a = (k / RAD) * Math.PI * 2;
            // plaited look: ring radius alternates along the strand
            const rr = r * (1 + 0.28 * Math.cos(t * 30 + k));
            P.push(cx + Math.cos(a) * rr, cy, cz + Math.sin(a) * rr);
            C.push(255, 255, 255);
            const m = new Map();
            if (t < 0.35) m.set(headIdx, 1);
            else if (t < 0.7) { m.set(headIdx, 0.5); m.set(neckIdx, 0.5); }
            else { m.set(neckIdx, 0.5); m.set(spine01, 0.5); }
            W.push(m);
          }
        }
        for (let j = 0; j < SEG; j++)
          for (let k = 0; k < RAD; k++) {
            const a = ringStart + j * RAD + k, b = ringStart + j * RAD + ((k + 1) % RAD);
            const c = a + RAD, d = b + RAD;
            tris[HAIR].push(a, c, b, b, c, d);
          }
      }
    }

    // -------- LODs
    await MeshoptSimplifier.ready;
    const allPos = new Float32Array(P);
    const lod = (ratio) =>
      tris.map((list) => {
        if (list.length === 0 || ratio >= 1) return Uint32Array.from(list);
        const idx = Uint32Array.from(list);
        const targetCount = Math.max(3, Math.floor((idx.length * ratio) / 3) * 3);
        const [out] = MeshoptSimplifier.simplify(idx, allPos, 3, targetCount, 0.02, ['LockBorder']);
        return out;
      });
    const hi = lod(0.42);
    const lo = lod(0.14);

    // compact to vertices that are used
    const used = new Int32Array(P.length / 3).fill(-1);
    let n = 0;
    for (const set of [hi, lo]) for (const list of set) for (const i of list) if (used[i] < 0) used[i] = n++;
    const outPos = new Float32Array(n * 3);
    const outCol = new Uint8Array(n * 3);
    const outJ = new Uint8Array(n * 4);
    const outW = new Uint8Array(n * 4);
    for (let i = 0; i < used.length; i++) {
      const j = used[i];
      if (j < 0) continue;
      outPos.set(P.slice(i * 3, i * 3 + 3), j * 3);
      outCol.set(C.slice(i * 3, i * 3 + 3), j * 3);
      const top = [...W[i].entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
      if (top.length === 0) top.push([headIdx, 1]);
      const sum = top.reduce((a, b) => a + b[1], 0);
      let acc = 0;
      top.forEach(([bi, w], k) => {
        outJ[j * 4 + k] = bi;
        const q = k === top.length - 1 ? 255 - acc : Math.round((w / sum) * 255);
        outW[j * 4 + k] = q;
        acc += q;
      });
    }
    const remap = (set) => set.map((list) => Uint16Array.from(list, (i) => used[i]));
    const hiR = remap(hi), loR = remap(lo);
    if (n > 65535) throw new Error('too many vertices for 16-bit indices: ' + n);

    // -------- write: [u32 headerLen][header JSON][pad to 4][buffers...]
    const chunks = [];
    let offset = 0;
    const add = (arr) => {
      const buf = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength);
      const pad = (4 - (buf.length % 4)) % 4;
      const entry = { offset, length: arr.length };
      chunks.push(buf, Buffer.alloc(pad));
      offset += buf.length + pad;
      return entry;
    };
    const header = {
      version: 1,
      gender,
      height,
      classes: CLASS_NAMES,
      vertexCount: n,
      bones: bones.map((b) => ({ name: b.name, parent: b.parent, head: b.head.map((v) => +v.toFixed(5)) })),
      position: add(outPos),
      color: add(outCol),
      joints: add(outJ),
      weights: add(outW),
      lods: {
        hi: hiR.map((l) => add(l)),
        lo: loR.map((l) => add(l)),
      },
      source: 'MakeHuman hm08 base mesh, targets, skeleton and weights (CC0)',
    };
    const hjson = Buffer.from(JSON.stringify(header));
    const hpad = (4 - ((4 + hjson.length) % 4)) % 4;
    const lenBuf = Buffer.alloc(4);
    lenBuf.writeUInt32LE(hjson.length + hpad);
    const file = Buffer.concat([lenBuf, hjson, Buffer.alloc(hpad, 32), ...chunks]);
    fs.mkdirSync(OUT, { recursive: true });
    fs.writeFileSync(path.join(OUT, `human-${gender}.bin`), file);
    const triCount = (set) => set.reduce((a, l) => a + l.length / 3, 0);
    console.log(`human-${gender}.bin  ${(file.length / 1024).toFixed(0)} KB  verts ${n}  hi ${triCount(hiR)} tris  lo ${triCount(loR)} tris  bones ${bones.length}`);
  })();
}

await build('male');
await build('female');
