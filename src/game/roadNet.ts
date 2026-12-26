import {
  CITY_FOOTPRINT_HALF,
  CORE_DISTRICTS,
  CORE_WORLD_BOXES,
  PLACED_GEO_CITIES,
  continentFactorAt,
  landFactorAt,
  type CityCulture,
} from './earthGeo';
import type { RoadSegment } from './types';

/**
 * Streets, highways and airport sites for the whole planet.
 *
 * Every city gets a street plan in the manner of its region (European ring boulevards, North
 * American blocks, winding West African and South Asian lanes, suburban crescents...), and cities
 * are joined by curving highways that go round other towns and never cross open ocean.
 */

type Pt = [number, number];

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};
const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** Turn a polyline into road segments whose ends are mitred so bends have no gaps. */
function ribbon(pts: Pt[], width: number, name: string, closed = false): RoadSegment[] {
  const n = pts.length;
  const segs: RoadSegment[] = [];
  const dirs: Pt[] = [];
  const count = closed ? n : n - 1;
  for (let i = 0; i < count; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    dirs.push([(b[0] - a[0]) / l, (b[1] - a[1]) / l]);
  }
  const mitre = (i: number): Pt => {
    const prev = closed ? dirs[(i - 1 + count) % count] : dirs[Math.max(0, i - 1)];
    const next = closed ? dirs[i % count] : dirs[Math.min(count - 1, i)];
    const nx = prev[1] + next[1];
    const nz = -(prev[0] + next[0]);
    const l = Math.hypot(nx, nz);
    if (l < 0.3) return [next[1] * width * 0.5, -next[0] * width * 0.5];
    const ux = nx / l;
    const uz = nz / l;
    const k = (width * 0.5) / Math.max(0.5, ux * next[1] - uz * next[0]);
    return [ux * k, uz * k];
  };
  // both sides of a joint share one mitre: there are 80,000 of these on Earth
  let at = mitre(0);
  for (let i = 0; i < count; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const next = mitre(i + 1);
    segs.push({ x1: a[0], z1: a[1], x2: b[0], z2: b[1], width, lanes: 2, name, m1: at, m2: next });
    at = next;
  }
  return segs;
}

function nearestOnSegment(x: number, z: number, s: { x1: number; z1: number; x2: number; z2: number }) {
  const dx = s.x2 - s.x1;
  const dz = s.z2 - s.z1;
  const t = Math.max(0, Math.min(1, ((x - s.x1) * dx + (z - s.z1) * dz) / (dx * dx + dz * dz || 1)));
  const px = s.x1 + dx * t;
  const pz = s.z1 + dz * t;
  return { x: px, z: pz, d: Math.hypot(x - px, z - pz) };
}

// ---------------------------------------------------------------------------
// City street plans
// ---------------------------------------------------------------------------

type PlanKind = 'radial' | 'blocks' | 'plaza' | 'superblock' | 'winding' | 'crescent' | 'smalltown';

const CULTURE_PLAN: Record<CityCulture, PlanKind> = {
  europe: 'radial',
  'north-america': 'blocks',
  'latin-america': 'plaza',
  'east-asia': 'superblock',
  'middle-east': 'superblock',
  'southeast-asia': 'winding',
  'west-africa': 'winding',
  'east-africa': 'winding',
  'north-africa': 'winding',
  'south-asia': 'winding',
  'southern-africa': 'crescent',
  oceania: 'crescent',
};

/** The four fixed buildings around the central crossing stand inside this half-size. */
const CORE_HALF = 90;
const EDGE = CITY_FOOTPRINT_HALF - 14;

export interface CityPlan {
  streets: RoadSegment[];
  /** Closed inner ring, relative to nothing (world coordinates): local traffic circulates on it. */
  loop: Pt[];
}

export function planCity(c: { id: string; name: string; x: number; z: number; culture: CityCulture; isTown?: boolean }): CityPlan {
  const r = rng(hash(c.id));
  const base = CULTURE_PLAN[c.culture];
  // Towns are mostly grown, not planned; American and Latin ones keep a small grid
  const kind: PlanKind = c.isTown && !(base === 'plaza' || base === 'blocks') ? 'smalltown' : base;
  // Built around (0, 0), moved to the city at the end
  const segs: RoadSegment[] = [];
  const cross: RoadSegment[] = [
    { x1: -EDGE, z1: 0, x2: EDGE, z2: 0, width: 14, lanes: 2, name: '' },
    { x1: 0, z1: -EDGE, x2: 0, z2: EDGE, width: 14, lanes: 2, name: '' },
  ];
  let streetNo = 0;
  const label = () => `${c.name} ${['North', 'Market', 'Station', 'Park', 'Church', 'River', 'Garden', 'School', 'Hill', 'Mill'][streetNo++ % 10]} Street`;
  const add = (pts: Pt[], width: number, closed = false) => {
    if (pts.length >= 2) segs.push(...ribbon(pts, width, label(), closed));
  };

  const ring = (radius: number, power: number, wobble: number, n: number): Pt[] => {
    const ph = r() * 6.28;
    const ph2 = r() * 6.28;
    const out: Pt[] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const cs = Math.cos(a);
      const sn = Math.sin(a);
      let k = radius / Math.pow(Math.abs(cs) ** power + Math.abs(sn) ** power, 1 / power);
      k *= 1 + wobble * (Math.sin(a * 2 + ph) * 0.6 + Math.sin(a * 3 + ph2) * 0.4);
      let x = cs * k;
      let z = sn * k;
      // stay clear of the central buildings and inside the city
      const m = Math.max(Math.abs(x), Math.abs(z));
      if (m > EDGE - 6) {
        x *= (EDGE - 6) / m;
        z *= (EDGE - 6) / m;
      }
      if (m < CORE_HALF + 7) {
        x *= (CORE_HALF + 7) / m;
        z *= (CORE_HALF + 7) / m;
      }
      out.push([x, z]);
    }
    return out;
  };

  /**
   * Grow a lane outwards from a point on an existing street until it meets another street (it
   * then joins it as a T-junction), leaves town, or reaches its length.
   */
  const grow = (sx: number, sz: number, heading: number, maxLen: number, wiggle: number, width: number, gap = 27): Pt[] | null => {
    const pts: Pt[] = [[sx, sz]];
    let x = sx;
    let z = sz;
    let h = heading;
    const bend = (r() - 0.5) * wiggle;
    const step = 19;
    for (let d = step; d <= maxLen; d += step) {
      h += bend + (r() - 0.5) * wiggle;
      x += Math.cos(h) * step;
      z += Math.sin(h) * step;
      if (Math.max(Math.abs(x), Math.abs(z)) > EDGE) break;
      if (Math.max(Math.abs(x), Math.abs(z)) < CORE_HALF + 6) break;
      let hit: { x: number; z: number; d: number } | null = null;
      if (d > gap) {
        let beside = false;
        for (let k = 0; k < cross.length + segs.length; k++) {
          const s = k < cross.length ? cross[k] : segs[k - cross.length];
          if (Math.min(s.x1, s.x2) - gap > x || Math.max(s.x1, s.x2) + gap < x || Math.min(s.z1, s.z2) - gap > z || Math.max(s.z1, s.z2) + gap < z) continue;
          const q = nearestOnSegment(x, z, s);
          if (q.d < gap * 0.7) beside = true;
          // the street we started from does not count until we are well away from it
          if (q.d < gap && Math.hypot(q.x - sx, q.z - sz) > gap * 1.35 && (!hit || q.d < hit.d)) hit = q;
        }
        // running alongside the parent street: give up rather than leave a sliver
        if (!hit && beside) return null;
      }
      if (hit) {
        if (Math.max(Math.abs(hit.x), Math.abs(hit.z)) >= CORE_HALF) pts.push([hit.x, hit.z]);
        break;
      }
      pts.push([x, z]);
    }
    return pts.length >= 3 ? pts : null;
  };
  /** Lanes off points along the streets laid so far. */
  const branch = (count: number, len: [number, number], wiggle: number, width: number, gap = 27) => {
    for (let k = 0, tries = 0; k < count && tries < count * 5; tries++) {
      const pool = r() < 0.3 ? cross : segs;
      const s = pool[Math.floor(r() * pool.length)];
      if (!s) continue;
      const t = 0.1 + r() * 0.8;
      const sx = s.x1 + (s.x2 - s.x1) * t;
      const sz = s.z1 + (s.z2 - s.z1) * t;
      if (Math.max(Math.abs(sx), Math.abs(sz)) < CORE_HALF + 8) continue;
      const along = Math.atan2(s.z2 - s.z1, s.x2 - s.x1);
      const pts = grow(sx, sz, along + (r() < 0.5 ? 1 : -1) * (Math.PI / 2 + (r() - 0.5) * wiggle * 2), len[0] + r() * (len[1] - len[0]), wiggle, width, gap);
      if (!pts) continue;
      add(pts, width);
      k++;
    }
  };

  let loop: Pt[];
  if (kind === 'blocks' || kind === 'plaza') {
    // Straight blocks, but with this city's own block size, cut corners and missing pieces
    const a = 97 + r() * 9;
    loop = [[a, -a], [a, a], [-a, a], [-a, -a]];
    const sx = kind === 'plaza' ? 58 + r() * 8 : 48 + r() * 12;
    const sz = kind === 'plaza' ? sx : 62 + r() * 26;
    const reach = c.isTown ? 190 + r() * 40 : EDGE;
    const xs: number[] = [];
    const zs: number[] = [];
    for (let v = a; v <= reach; v += sx) xs.push(v, -v);
    for (let v = a; v <= reach; v += sz) zs.push(v, -v);
    const end = () => (r() < 0.25 ? 150 + r() * 60 : reach);
    for (const x of xs) add([[x, -end()], [x, end()]], Math.abs(x) === a ? 12 : 10);
    for (const z of zs) add([[-end(), z], [end(), z]], Math.abs(z) === a ? 12 : 10);
    // side streets between the avenue and the first cross street
    for (const s of [-1, 1]) for (const t of [-1, 1]) {
      if (r() < 0.8) add([[s * a * 0.52, t * a], [s * a * 0.52, t * reach]], 9);
      if (r() < 0.5) add([[s * a, t * a * 0.52], [s * reach, t * a * 0.52]], 9);
    }
    // a Broadway cutting across the grid
    if (!c.isTown && r() < 0.6) {
      const s = r() < 0.5 ? 1 : -1;
      add([[s * a, a], [s * (EDGE - 20), EDGE - 60]], 13);
      add([[-s * a, -a], [-s * (EDGE - 60), -(EDGE - 20)]], 13);
    }
  } else if (kind === 'radial') {
    // Old town ring, outer boulevard, and streets radiating between them
    loop = ring(138 + r() * 8, 2.1, 0.05, 22);
    add(loop, 12, true);
    add(ring(226 + r() * 14, 2.5, 0.07, 30), 13, true);
    const spokes = 7 + Math.floor(r() * 4);
    const off = r() * 6.28;
    for (let i = 0; i < spokes; i++) {
      const p = loop[Math.floor(((i + r() * 0.5) / spokes) * loop.length + off) % loop.length];
      const pts = grow(p[0], p[1], Math.atan2(p[1], p[0]) + (r() - 0.5) * 0.5, 190, 0.1, 10, 24);
      if (pts) add(pts, 10);
    }
    branch(12, [50, 130], 0.16, 8, 24);
  } else if (kind === 'superblock') {
    // Wide rounded boulevards around superblocks, narrow lanes inside
    loop = ring(108 + r() * 8, 7, 0.02, 28);
    add(loop, 14, true);
    add(ring(212 + r() * 20, 5, 0.03, 32), 16, true);
    for (const s of [-1, 1]) for (const t of [-1, 1]) {
      const v = 150 + r() * 24;
      const g1 = grow(s * v, t * 110, t * Math.PI / 2, 160, 0.05, 9, 24);
      if (g1) add([[s * v, t * 110] as Pt, ...g1.slice(1)], 9);
      const g2 = grow(s * 110, t * (145 + r() * 26), s > 0 ? 0 : Math.PI, 160, 0.05, 9, 24);
      if (g2) add(g2, 9);
    }
    branch(12, [40, 130], 0.08, 8, 24);
  } else if (kind === 'crescent') {
    // Suburban crescents and closes off a ring road
    loop = ring(136 + r() * 10, 2.4, 0.08, 22);
    add(loop, 12, true);
    for (let i = 0; i < 5; i++) {
      const a0 = (i / 5) * 6.28 + r() * 0.7;
      const span = 0.5 + r() * 0.35;
      const out = 225 + r() * 50;
      const pts: Pt[] = [];
      for (let k = 0; k <= 10; k++) {
        const t = k / 10;
        const a = a0 + span * t;
        const p = loop[Math.round((a / 6.283) * loop.length) % loop.length];
        const inner = Math.hypot(p[0], p[1]);
        const rad = inner + (out - inner) * Math.pow(Math.sin(t * Math.PI), 0.6);
        const m = Math.max(Math.abs(Math.cos(a) * rad), Math.abs(Math.sin(a) * rad));
        const k2 = m > EDGE ? EDGE / m : 1;
        pts.push([Math.cos(a) * rad * k2, Math.sin(a) * rad * k2]);
      }
      add(pts, 10);
    }
    branch(10, [40, 110], 0.22, 8, 25);
  } else {
    // Streets that grew by themselves: an uneven inner ring and winding lanes off it
    const town = kind === 'smalltown';
    loop = ring(132 + r() * 8, 2.8, town ? 0.09 : 0.08, 20);
    add(loop, town ? 10 : 12, true);
    const spokes = town ? 4 + Math.floor(r() * 3) : 8 + Math.floor(r() * 3);
    for (let i = 0; i < spokes; i++) {
      const p = loop[Math.floor(((i + r() * 0.8) / spokes) * loop.length) % loop.length];
      const pts = grow(p[0], p[1], Math.atan2(p[1], p[0]) + (r() - 0.5) * 0.9, town ? 60 + r() * 90 : 110 + r() * 100, 0.26, 9, 25);
      if (pts) add(pts, 9);
    }
    branch(town ? 5 : 18, [45, 130], 0.3, town ? 8 : 7.5, 24);
  }

  for (const s of segs) {
    s.x1 += c.x;
    s.x2 += c.x;
    s.z1 += c.z;
    s.z2 += c.z;
  }
  return { streets: segs, loop: loop.map(([x, z]) => [x + c.x, z + c.z]) };
}

export const CITY_PLANS = new Map<string, CityPlan>(PLACED_GEO_CITIES.map((c) => [c.id, planCity(c)]));

// ---------------------------------------------------------------------------
// Airport sites: a clear strip off one corner of town, away from the highway gates
// ---------------------------------------------------------------------------

export interface AirportSite {
  cityId: string;
  /** Runway start and end. */
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  deskX: number;
  deskZ: number;
}

const RUNWAY_LENGTH = 900;

export const AIRPORT_SITES: AirportSite[] = (() => {
  const out: AirportSite[] = [];
  for (const c of PLACED_GEO_CITIES) {
    if (c.country === 'Ghana' || c.isTown) continue;
    const near = PLACED_GEO_CITIES.filter((o) => o !== c && Math.abs(o.x - c.x) < 2400 && Math.abs(o.z - c.z) < 2400);
    const near2 = out.filter((o) => Math.abs(o.x1 - c.x) < 3000 && Math.abs(o.z1 - c.z) < 3000);
    let best: { s: AirportSite; score: number } | null = null;
    const spots: Array<[number, number, boolean]> = [];
    for (const sx of [1, -1]) for (const sz of [1, -1]) spots.push([sx * 610, sz * 520, true], [sx * 520, sz * 610, false]);
    spots.push([0, 560, true], [0, -560, true], [560, 0, false], [-560, 0, false]);
    spots.forEach(([ox, oz, alongX], k) => {
      const cx = c.x + ox;
      const cz = c.z + oz;
      const hx = alongX ? RUNWAY_LENGTH / 2 : 0;
      const hz = alongX ? 0 : RUNWAY_LENGTH / 2;
      let score = k;
      for (let t = -1; t <= 1; t += 0.25) {
        const px = cx + hx * t;
        const pz = cz + hz * t;
        for (const o of near) if (Math.abs(o.x - px) < 420 && Math.abs(o.z - pz) < 420) score += 60;
        for (const o of near2) if (nearestOnSegment(px, pz, o).d < 260) score += 200;
        if (CORE_WORLD_BOXES.some((b) => px > b.minX - 200 && px < b.maxX + 200 && pz > b.minZ - 200 && pz < b.maxZ + 200)) score += 1000;
      }
      if (score >= 1000 || (best && best.score <= score)) return; // already beaten: no need to survey it
      for (let t = -1; t <= 1; t += 0.05) {
        for (const w of [-50, 0, 50]) if (landFactorAt(cx + hx * t + (alongX ? 0 : w), cz + hz * t + (alongX ? w : 0)) < 0.97) score += 1000;
      }
      if (score >= 1000 || (best && best.score <= score)) return;
      // the terminal sits on the town side of the runway, at the end nearest the city
      const lean = alongX ? -Math.sign(ox) * 200 : -Math.sign(oz) * 200;
      best = {
        score,
        s: {
          cityId: c.id,
          x1: cx - hx, z1: cz - hz, x2: cx + hx, z2: cz + hz,
          deskX: alongX ? cx + lean : cx - Math.sign(ox) * 70,
          deskZ: alongX ? cz - Math.sign(oz) * 70 : cz + lean,
        },
      };
    });
    if (best) out.push((best as { s: AirportSite }).s);
  }
  return out;
})();

// ---------------------------------------------------------------------------
// Highways
// ---------------------------------------------------------------------------

interface Gate {
  x: number;
  z: number;
  dx: number;
  dz: number;
  used: number;
}
interface NetNode {
  id: string;
  name: string;
  x: number;
  z: number;
  gates: Gate[];
}
export interface HighwayEdge {
  a: number;
  b: number;
  pts: Pt[];
  len: number;
}

const NODES: NetNode[] = [];
export const HIGHWAY_NODES = NODES;
export const HIGHWAY_EDGES: HighwayEdge[] = [];
export const NETWORK_ROADS: RoadSegment[] = [];

(() => {
  // Highway exits of the hand-built cores (authoring coordinates; districts are moved)
  const exits: Array<[string, Array<[number, number, number, number]>]> = [
    ['accra', [[-215, 0, -1, 0], [0, -560, 0, -1], [360, -560, 0, -1]]],
    ['kumasi', [[-640, 0, -1, 0], [-215, 0, 1, 0], [-320, -360, 0, -1]]],
    ['tamale', [[0, -760, 0, -1], [0, -290, 0, 1]]],
    ['takoradi', [[-520, 440, -1, 0], [-215, 440, 1, 0], [-320, 262, 0, -1]]],
  ];
  for (const [id, list] of exits) {
    const d = CORE_DISTRICTS.find((k) => k.id === id);
    const gates = list.map(([x, z, dx, dz]) => ({ x: x + (d?.dx ?? 0), z: z + (d?.dz ?? 0), dx, dz, used: 0 }));
    NODES.push({
      id,
      name: d ? d.name : 'Accra',
      x: gates.reduce((s, g) => s + g.x, 0) / gates.length,
      z: gates.reduce((s, g) => s + g.z, 0) / gates.length,
      gates,
    });
  }
  const R = CITY_FOOTPRINT_HALF;
  for (const c of PLACED_GEO_CITIES) {
    NODES.push({
      id: c.id,
      name: c.name,
      x: c.x,
      z: c.z,
      gates: [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dz]) => ({ x: c.x + dx * R, z: c.z + dz * R, dx, dz, used: 0 })),
    });
  }

  // Longest stretch of open water on the straight line between two places
  const seaRun = (a: NetNode, b: NetNode) => {
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const n = Math.ceil(len / 160);
    let run = 0;
    let worst = 0;
    for (let i = 0; i <= n; i++) {
      if (continentFactorAt(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n) < 0.5) worst = Math.max(worst, (run += len / n));
      else run = 0;
    }
    return worst;
  };

  // Relative-neighbourhood graph: two towns are joined unless a third lies between them
  const dist = (i: number, j: number) => Math.hypot(NODES[i].x - NODES[j].x, NODES[i].z - NODES[j].z);
  // A distance that certainly holds each place's 16 nearest, so only those few need sorting
  const reach = NODES.map((_, i) => {
    const best = new Float64Array(17).fill(Infinity);
    for (let j = 0; j < NODES.length; j++) {
      if (Math.abs(NODES[i].x - NODES[j].x) >= best[16] || Math.abs(NODES[i].z - NODES[j].z) >= best[16]) continue;
      const d = dist(i, j);
      if (d >= best[16]) continue;
      let k = 16;
      while (k > 0 && best[k - 1] > d) {
        best[k] = best[k - 1];
        k--;
      }
      best[k] = d;
    }
    return best[16] + 1;
  });
  const near = NODES.map((_, i) =>
    NODES.map((__, j) => j)
      .filter((j) => j !== i && Math.abs(NODES[i].x - NODES[j].x) < reach[i] && Math.abs(NODES[i].z - NODES[j].z) < reach[i])
      .map((j) => [j, dist(i, j)] as Pt)
      .filter((p) => p[1] < reach[i])
      .sort((p, q) => p[1] - q[1])
      .slice(0, 16),
  );
  const parent = NODES.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const links: Pt[] = [];
  const spare: Array<[number, number, number]> = [];
  near.forEach((list, i) => {
    for (const [j, d] of list) {
      if (j < i && near[j].some(([k]) => k === i)) continue;
      const blocked = list.some(([k, dk]) => dk < d && dist(j, k) < d);
      if (blocked) spare.push([i, j, d]);
      else if (seaRun(NODES[i], NODES[j]) > 1500) continue;
      else {
        links.push([i, j]);
        parent[find(i)] = find(j);
      }
    }
  });
  spare.sort((p, q) => p[2] - q[2]);
  for (const [i, j] of spare) {
    if (find(i) === find(j) || seaRun(NODES[i], NODES[j]) > 1500) continue;
    links.push([i, j]);
    parent[find(i)] = find(j);
  }

  // Obstacles, bucketed so each bend only looks at what is close
  const CELL = 1500;
  const grid = new Map<string, { cities: number[]; airports: AirportSite[] }>();
  const cellAt = (x: number, z: number) => {
    const k = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
    let g = grid.get(k);
    if (!g) grid.set(k, (g = { cities: [], airports: [] }));
    return g;
  };
  const spread = (x: number, z: number, f: (g: { cities: number[]; airports: AirportSite[] }) => void) => {
    for (const ox of [-1, 0, 1]) for (const oz of [-1, 0, 1]) f(cellAt(x + ox * CELL, z + oz * CELL));
  };
  NODES.forEach((n, i) => { if (i >= 4) spread(n.x, n.z, (g) => g.cities.push(i)); });
  for (const s of AIRPORT_SITES) spread((s.x1 + s.x2) / 2, (s.z1 + s.z2) / 2, (g) => g.airports.push(s));

  const pushOut = (p: Pt) => {
    const g = grid.get(`${Math.floor(p[0] / CELL)},${Math.floor(p[1] / CELL)}`);
    if (g) {
      for (const i of g.cities) {
        const c = NODES[i];
        const dx = p[0] - c.x;
        const dz = p[1] - c.z;
        const d = Math.hypot(dx, dz) || 1;
        if (d < 440) {
          p[0] = c.x + (dx / d) * 445;
          p[1] = c.z + (dz / d) * 445;
        }
      }
      for (const s of g.airports) {
        const q = nearestOnSegment(p[0], p[1], s);
        if (q.d < 150) {
          const k = q.d < 1 ? 1 : q.d;
          p[0] = q.x + ((p[0] - q.x) / k || 0.7) * 155;
          p[1] = q.z + ((p[1] - q.z) / k || 0.7) * 155;
        }
      }
    }
    for (const b of CORE_WORLD_BOXES) {
      const pad = 45;
      if (p[0] <= b.minX - pad || p[0] >= b.maxX + pad || p[1] <= b.minZ - pad || p[1] >= b.maxZ + pad) continue;
      const m = [p[0] - b.minX, b.maxX - p[0], p[1] - b.minZ, b.maxZ - p[1]];
      const k = m.indexOf(Math.min(...m));
      if (k === 0) p[0] = b.minX - pad;
      else if (k === 1) p[0] = b.maxX + pad;
      else if (k === 2) p[1] = b.minZ - pad;
      else p[1] = b.maxZ + pad;
    }
  };

  const pickGate = (n: NetNode, tx: number, tz: number) => {
    let best = n.gates[0];
    let bestS = -Infinity;
    for (const g of n.gates) {
      const l = Math.hypot(tx - g.x, tz - g.z) || 1;
      const s = ((tx - g.x) * g.dx + (tz - g.z) * g.dz) / l - g.used * 0.22 - l * 0.0002;
      if (s > bestS) {
        bestS = s;
        best = g;
      }
    }
    best.used++;
    return best;
  };

  links.sort((p, q) => dist(p[0], p[1]) - dist(q[0], q[1]));
  for (const [i, j] of links) {
    const A = NODES[i];
    const B = NODES[j];
    const ga = pickGate(A, B.x, B.z);
    const gb = pickGate(B, A.x, A.z);
    const lead = Math.min(110, dist(i, j) * 0.12);
    const p1: Pt = [ga.x + ga.dx * lead, ga.z + ga.dz * lead];
    const q1: Pt = [gb.x + gb.dx * lead, gb.z + gb.dz * lead];
    const span = Math.hypot(q1[0] - p1[0], q1[1] - p1[1]);
    const n = Math.max(2, Math.round(span / 260));
    const r = rng(hash(`${A.id}>${B.id}`));
    const amp = Math.min(span * 0.07, 240);
    const [w1, w2] = [(r() - 0.5) * 2, (r() - 0.5) * 1.4];
    const nx = -(q1[1] - p1[1]) / (span || 1);
    const nz = (q1[0] - p1[0]) / (span || 1);
    let mid: Pt[] = [];
    for (let k = 1; k < n; k++) {
      const t = k / n;
      const o = amp * (w1 * Math.sin(t * Math.PI) + w2 * Math.sin(t * Math.PI * 2) + (r() - 0.5) * 0.35);
      mid.push([p1[0] + (q1[0] - p1[0]) * t + nx * o, p1[1] + (q1[1] - p1[1]) * t + nz * o]);
    }
    for (let it = 0; it < 14; it++) {
      for (const p of mid) pushOut(p);
      const all: Pt[] = [p1, ...mid, q1];
      if (it < 13) mid = mid.map((p, k) => [p[0] * 0.6 + (all[k][0] + all[k + 2][0]) * 0.2, p[1] * 0.6 + (all[k][1] + all[k + 2][1]) * 0.2]);
    }
    let pts: Pt[] = [[ga.x, ga.z], p1, ...mid, q1, [gb.x, gb.z]];
    // round the bends (Chaikin), keeping both ends
    for (let pass = 0; pass < 2; pass++) {
      const next: Pt[] = [pts[0]];
      for (let k = 0; k + 1 < pts.length; k++) {
        const [a, b] = [pts[k], pts[k + 1]];
        if (k > 0) next.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
        if (k + 2 < pts.length) next.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
      }
      next.push(pts[pts.length - 1]);
      pts = next;
    }
    // drop points that add no visible bend
    const slim: Pt[] = [pts[0]];
    for (let k = 1; k + 1 < pts.length; k++) {
      const a = slim[slim.length - 1];
      const l = Math.hypot(pts[k][0] - a[0], pts[k][1] - a[1]);
      const h1 = Math.atan2(pts[k][1] - a[1], pts[k][0] - a[0]);
      const h2 = Math.atan2(pts[k + 1][1] - pts[k][1], pts[k + 1][0] - pts[k][0]);
      const turn = Math.abs(Math.atan2(Math.sin(h2 - h1), Math.cos(h2 - h1)));
      if (l > 24 && (turn * l > 14 || l > 420)) slim.push(pts[k]);
    }
    slim.push(pts[pts.length - 1]);
    let len = 0;
    for (let k = 0; k + 1 < slim.length; k++) len += Math.hypot(slim[k + 1][0] - slim[k][0], slim[k + 1][1] - slim[k][1]);
    HIGHWAY_EDGES.push({ a: i, b: j, pts: slim, len });
    NETWORK_ROADS.push(...ribbon(slim, 15, `${A.name} – ${B.name} Highway`));
  }

  // The two central streets of each city, and the road out to its airport
  const siteOf = new Map(AIRPORT_SITES.map((s) => [s.cityId, s]));
  PLACED_GEO_CITIES.forEach((c, ci) => {
    const g = NODES[ci + 4].gates;
    const reach = (k: number) => (g[k].used ? R : c.isTown ? 190 : 240);
    NETWORK_ROADS.push(
      { x1: c.x - reach(1), z1: c.z, x2: c.x + reach(0), z2: c.z, width: 14, lanes: 2, name: `${c.name} Main Street` },
      { x1: c.x, z1: c.z - reach(3), x2: c.x, z2: c.z + reach(2), width: 14, lanes: 2, name: `${c.name} Central Avenue` },
    );
    const s = siteOf.get(c.id);
    if (!s) return;
    const alongX = s.z1 === s.z2;
    const side = alongX ? Math.sign(s.deskZ - c.z) || 1 : Math.sign(s.deskX - c.x) || 1;
    // round the end of the terminal to the forecourt beside the departures desk
    const end: Pt = alongX ? [s.deskX - 66, s.deskZ] : [s.deskX, s.deskZ - 66];
    const start: Pt = alongX ? [c.x, c.z + side * reach(side > 0 ? 2 : 3)] : [c.x + side * reach(side > 0 ? 0 : 1), c.z];
    const pts: Pt[] = [];
    for (let k = 0; k <= 8; k++) {
      const t = k / 8;
      const e = t * t * (3 - 2 * t);
      pts.push(alongX ? [start[0] + (end[0] - start[0]) * e, start[1] + (end[1] - start[1]) * t] : [start[0] + (end[0] - start[0]) * t, start[1] + (end[1] - start[1]) * e]);
    }
    NETWORK_ROADS.push(...ribbon(pts, 12, `${c.name} Airport Road`));
  });
})();

// ---------------------------------------------------------------------------
// GPS: shortest way along the highways
// ---------------------------------------------------------------------------

const adjacency: Array<Array<{ to: number; edge: HighwayEdge }>> = NODES.map(() => []);
for (const e of HIGHWAY_EDGES) {
  adjacency[e.a].push({ to: e.b, edge: e });
  adjacency[e.b].push({ to: e.a, edge: e });
}

let cached: { key: string; to: number; next: Array<{ to: number; edge: HighwayEdge } | null>; cost: Float64Array } | null = null;

/** Highway tree leading to the node nearest the target (kept until the target moves). */
function treeTo(tx: number, tz: number) {
  const key = `${Math.round(tx / 50)},${Math.round(tz / 50)}`;
  if (cached?.key === key) return cached;
  let to = 0;
  NODES.forEach((n, i) => {
    if (Math.hypot(n.x - tx, n.z - tz) < Math.hypot(NODES[to].x - tx, NODES[to].z - tz)) to = i;
  });
  const cost = new Float64Array(NODES.length).fill(Infinity);
  const next: Array<{ to: number; edge: HighwayEdge } | null> = NODES.map(() => null);
  cost[to] = 0;
  const open = new Set([to]);
  while (open.size) {
    let u = -1;
    for (const i of open) if (u < 0 || cost[i] < cost[u]) u = i;
    open.delete(u);
    for (const { to: v, edge } of adjacency[u]) {
      const c = cost[u] + edge.len + 600;
      if (c < cost[v]) {
        cost[v] = c;
        next[v] = { to: u, edge };
        open.add(v);
      }
    }
  }
  return (cached = { key, to, next, cost });
}

/** Points along the highways from here towards the target, or null when no road leads there. */
export function highwayRoute(x: number, z: number, tx: number, tz: number, maxPts = 80): Array<{ x: number; z: number }> | null {
  const tree = treeTo(tx, tz);
  let start = -1;
  let bestD = Infinity;
  NODES.forEach((n, i) => {
    const d = Math.hypot(n.x - x, n.z - z);
    if (d < bestD) {
      bestD = d;
      start = i;
    }
  });
  const out: Array<{ x: number; z: number }> = [];
  // Already on a highway: carry on along it in the cheaper direction
  if (bestD > 330) {
    let on: { e: HighwayEdge; k: number; d: number } | null = null;
    for (const e of HIGHWAY_EDGES) {
      const A = NODES[e.a];
      const B = NODES[e.b];
      const m = e.len;
      if (Math.hypot(A.x - x, A.z - z) > m + 400 || Math.hypot(B.x - x, B.z - z) > m + 400) continue;
      for (let k = 0; k + 1 < e.pts.length; k++) {
        const d = nearestOnSegment(x, z, { x1: e.pts[k][0], z1: e.pts[k][1], x2: e.pts[k + 1][0], z2: e.pts[k + 1][1] }).d;
        if (d < 260 && (!on || d < on.d)) on = { e, k, d };
      }
    }
    if (on) {
      const { e, k } = on;
      const length = (from: number, to: number) => {
        let l = 0;
        for (let i = from; i < to; i++) l += Math.hypot(e.pts[i + 1][0] - e.pts[i][0], e.pts[i + 1][1] - e.pts[i][1]);
        return l;
      };
      const viaB = length(k, e.pts.length - 1) + tree.cost[e.b];
      const viaA = length(0, k) + tree.cost[e.a];
      if (viaA < Infinity || viaB < Infinity) {
        const s = { x1: e.pts[k][0], z1: e.pts[k][1], x2: e.pts[k + 1][0], z2: e.pts[k + 1][1] };
        const q = nearestOnSegment(x, z, s);
        out.push({ x: q.x, z: q.z });
        const rest = viaB < viaA ? e.pts.slice(k + 1) : e.pts.slice(0, k + 1).reverse();
        for (const p of rest) out.push({ x: p[0], z: p[1] });
        start = viaB < viaA ? e.b : e.a;
      }
    }
  }
  if (tree.cost[start] === Infinity) return null;
  let u = start;
  while (u !== tree.to && out.length < maxPts) {
    const step = tree.next[u];
    if (!step) return null;
    const fwd = step.edge.a === u;
    if (u >= 4) out.push({ x: NODES[u].x, z: NODES[u].z });
    for (const p of fwd ? step.edge.pts : step.edge.pts.slice().reverse()) out.push({ x: p[0], z: p[1] });
    u = step.to;
  }
  if (u === tree.to && u >= 4) out.push({ x: NODES[u].x, z: NODES[u].z });
  return out;
}
