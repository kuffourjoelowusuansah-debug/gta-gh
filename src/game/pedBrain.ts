/** The decisions people on the street make: where to walk, when to cross, what to run from. Pure functions. */
import type { RoadSegment } from './types';

export interface Mover {
  x: number;
  z: number;
  heading: number;
  speed: number;
  halfWidth: number;
  halfLength: number;
}

/**
 * Is this vehicle about to hit someone standing at (x, z)? Returns the seconds left and which way to
 * jump (a unit vector straight out of its path), or null when it will miss.
 */
export function carThreat(x: number, z: number, v: Mover, horizon = 2.2): { t: number; dx: number; dz: number } | null {
  const sp = Math.abs(v.speed);
  if (sp < 2.2) return null;
  const s = v.speed < 0 ? -1 : 1;
  const fx = Math.sin(v.heading) * s;
  const fz = Math.cos(v.heading) * s;
  const rx = x - v.x;
  const rz = z - v.z;
  const along = rx * fx + rz * fz;
  if (along < -v.halfLength || along > sp * horizon + v.halfLength) return null;
  // sideways offset from the car's line, right of it positive
  const side = rx * fz - rz * fx;
  if (Math.abs(side) > v.halfWidth + 0.75) return null;
  const out = side >= 0 ? 1 : -1;
  return { t: Math.max(0, (along - v.halfLength) / sp), dx: fz * out, dz: -fx * out };
}

/** Safe to step out here? `ahead` is a point in the road; `need` the seconds it takes to get across. */
export function clearToCross(ax: number, az: number, movers: Mover[], need: number): boolean {
  for (const v of movers) {
    if (v.speed < 1.5) continue;
    const fx = Math.sin(v.heading);
    const fz = Math.cos(v.heading);
    const along = (ax - v.x) * fx + (az - v.z) * fz;
    if (along < -2 || Math.abs((ax - v.x) * fz - (az - v.z) * fx) > 5.5) continue;
    if (along / v.speed < need) return false;
  }
  return true;
}

/**
 * Which way to run. Tries headings either side of straight away from the danger and takes the best one
 * that is not blocked; `open(yaw)` says how free that way is, 0 (a wall) to 1.
 */
export function fleeHeading(x: number, z: number, dangerX: number, dangerZ: number, current: number, open: (yaw: number) => number, bias = 0): number {
  const away = Math.atan2(x - dangerX, z - dangerZ);
  let best = away;
  let bestScore = -Infinity;
  for (const off of [0, 0.5, -0.5, 1, -1, 1.55, -1.55, 2.2, -2.2]) {
    const yaw = away + off;
    const score = Math.cos(off) * 1.1 + open(yaw) * 2 + Math.cos(yaw - current) * 0.35 + (Math.sign(off) === Math.sign(bias) ? 0.08 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = yaw;
    }
  }
  return best;
}

/**
 * A walk along the pavements of one street: down one side, over the road, back up the other. `lane`
 * (0..1) is how far from the kerb this person keeps. Starts at the corner after (x, z).
 */
export function pavementWalk(seg: RoadSegment, x: number, z: number, lane: number, reach = 70): { route: Array<[number, number]>; start: [number, number] } {
  const lx = seg.x2 - seg.x1;
  const lz = seg.z2 - seg.z1;
  const len = Math.hypot(lx, lz) || 1;
  const ux = lx / len;
  const uz = lz / len;
  const along = Math.max(1, Math.min(len - 1, (x - seg.x1) * ux + (z - seg.z1) * uz));
  const a = Math.max(Math.min(4, len * 0.1), along - reach);
  const b = Math.min(len - Math.min(4, len * 0.1), along + reach);
  const off = seg.width / 2 + 0.95 + lane * 0.9;
  const side = (x - seg.x1) * uz - (z - seg.z1) * ux >= 0 ? 1 : -1;
  const at = (t: number, s: number): [number, number] => [seg.x1 + ux * t + uz * off * s, seg.z1 + uz * t - ux * off * s];
  const fwd = lane * 97 % 1 < 0.5;
  const first = fwd ? b : a;
  const last = fwd ? a : b;
  return { route: [at(first, side), at(first, -side), at(last, -side), at(last, side)], start: at(along, side) };
}

/** What someone does about violence they have just noticed. */
export type Reaction = 'run' | 'freeze' | 'film' | 'call';

export function reactionTo(temper: string | undefined, dist: number, killing: boolean, roll: number): Reaction {
  if (temper === 'caller') return 'call';
  if (dist > 20 && roll < (killing ? 0.16 : 0.28)) return 'film';
  if (dist < 14 && roll > 0.74) return 'freeze';
  return 'run';
}
