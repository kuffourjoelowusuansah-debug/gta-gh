/**
 * How legs move. Each foot is planted on the ground for part of the cycle and carried forward for the
 * rest; hip and knee angles are solved from where the foot is, so a planted foot does not slide.
 * Pure numbers, no three.js: +z is forward, +y up, lengths in metres.
 */
export interface LegShape {
  thigh: number;
  shin: number;
  /** Ankle joint above the sole. */
  ankle: number;
  /** Ankle joint to the ball of the foot. */
  ball: number;
  /** Lean of each bone in the rest pose (forward positive). */
  thighRest: number;
  shinRest: number;
}

export const DEFAULT_LEG: LegShape = { thigh: 0.44, shin: 0.43, ankle: 0.08, ball: 0.13, thighRest: 0, shinRest: 0 };

export interface LegPose {
  /** Rotation about x for the thigh, the knee (relative to the thigh) and the foot (relative to level; toes down is positive). */
  hip: number;
  knee: number;
  foot: number;
}

// speed m/s | stride m | share of the cycle on the ground | hip drop | bob | foot lift | push-off pitch | landing pitch | landing reach
const GAIT = [
  [0.4, 0.72, 0.68, 0.012, 0.006, 0.05, 0.45, -0.12, 0.42],
  [1.25, 1.32, 0.62, 0.03, 0.012, 0.1, 0.85, -0.3, 0.42],
  [2.1, 1.72, 0.5, 0.055, 0.02, 0.16, 0.95, -0.2, 0.36],
  [3.2, 2.2, 0.37, 0.07, 0.034, 0.26, 1.02, -0.08, 0.26],
  [5, 2.85, 0.29, 0.08, 0.04, 0.38, 1.12, 0.05, 0.24],
  [7, 3.4, 0.24, 0.085, 0.042, 0.46, 1.18, 0.1, 0.22],
];

const row = new Float64Array(9);
function gaitAt(v: number): Float64Array {
  const last = GAIT.length - 1;
  let i = 0;
  while (i < last - 1 && v > GAIT[i + 1][0]) i++;
  const a = GAIT[i];
  const b = GAIT[i + 1];
  const t = Math.max(0, Math.min(1, (v - a[0]) / (b[0] - a[0])));
  for (let k = 0; k < 9; k++) row[k] = a[k] + (b[k] - a[k]) * t;
  // very slow shuffles take proportionally shorter steps
  if (v < a[0]) row[1] *= Math.max(0.35, v / a[0]);
  if (v > GAIT[last][0]) row[1] *= v / GAIT[last][0];
  return row;
}

/** Leg length compared with an average adult: long legs take longer, slower steps. */
export const legScale = (s: LegShape) => (s.thigh + s.shin) / 0.87;

/** How far the walk cycle (radians) advances per metre covered at this speed. */
export function cyclePerMetre(speed: number, scale = 1): number {
  return (Math.PI * 2) / (gaitAt(Math.abs(speed) / scale)[1] * scale);
}

/** Hip and knee angles that put the ankle at (z, y) from the hip. */
export function solveLeg(s: LegShape, z: number, y: number, foot: number, out: LegPose): LegPose {
  const reach = s.thigh + s.shin;
  const d = Math.max(0.12, Math.min(reach * 0.9985, Math.hypot(z, y)));
  const aim = Math.atan2(z, -y);
  const cosA = (s.thigh * s.thigh + d * d - s.shin * s.shin) / (2 * s.thigh * d);
  const cosK = (s.thigh * s.thigh + s.shin * s.shin - d * d) / (2 * s.thigh * s.shin);
  const thighFwd = aim + Math.acos(Math.max(-1, Math.min(1, cosA)));
  const flex = Math.PI - Math.acos(Math.max(-1, Math.min(1, cosK)));
  out.hip = -(thighFwd - s.thighRest);
  out.knee = -(thighFwd - flex - s.shinRest) - out.hip;
  out.foot = foot;
  return out;
}

/** Where a foot is in its cycle, 0 = just landed. The left foot lands at walkCycle 3π/2, the right at π/2. */
export function footPhase(walkCycle: number, left: boolean): number {
  const p = walkCycle / (Math.PI * 2) - (left ? 0.75 : 0.25);
  return p - Math.floor(p);
}

/** Height of the hips compared with standing straight. */
export function hipDrop(walkCycle: number, speed: number, scale = 1): number {
  const g = gaitAt(Math.abs(speed) / scale);
  // twice per cycle; walkers rise over the standing leg, runners sink onto it
  const mid = footPhase(walkCycle, true) - g[2] / 2;
  const wave = Math.cos(mid * Math.PI * 4);
  const runs = Math.max(0, Math.min(1, (g[0] - 1.8) / 0.8));
  return (-g[3] + g[4] * wave * (1 - 2 * runs)) * scale;
}

/** Pose of one leg. `drop` is the hip height actually used, compared with standing (see hipDrop). */
export function legPose(s: LegShape, phase: number, speed: number, drop: number, out: LegPose): LegPose {
  const k = legScale(s);
  const g = gaitAt(Math.abs(speed) / k);
  const stance = g[2];
  const travel = g[1] * k * stance;
  const toeLand = travel * g[8] + s.ball;
  const toeOff = toeLand - travel;
  const hip = s.thigh + s.shin + s.ankle + drop; // hip above the ground
  const rollFrom = stance > 0.45 ? 0.55 : 0.4;
  let z: number;
  let y: number;
  let pitch: number;
  const ankleOver = (toe: number, p: number) => {
    // the heel comes up around the ball of the foot
    z = toe - s.ball * Math.cos(p) + s.ankle * Math.sin(p);
    y = s.ankle * Math.cos(p) + s.ball * Math.sin(p);
  };
  z = y = pitch = 0;
  if (phase < stance) {
    const u = phase / stance;
    const toe = toeLand - travel * u;
    const roll = Math.max(0, (u - rollFrom) / (1 - rollFrom));
    pitch = g[6] * roll * roll;
    ankleOver(toe, pitch);
    // heel first: the toes come down over the first tenth of the step
    const slap = Math.max(0, 1 - u / 0.14);
    if (slap > 0) pitch += g[7] * slap;
  } else {
    const u = (phase - stance) / (1 - stance);
    ankleOver(toeOff, g[6]);
    const z0 = z;
    const y0 = y;
    const z1 = toeLand - s.ball;
    const m = -(travel / stance) * (1 - stance) * 0.34; // leaves and lands moving with the ground
    const u2 = u * u;
    const u3 = u2 * u;
    z = z0 * (2 * u3 - 3 * u2 + 1) + m * (u3 - 2 * u2 + u) + z1 * (3 * u2 - 2 * u3) + m * (u3 - u2);
    const e = u2 * (3 - 2 * u);
    y = y0 + (s.ankle - y0) * e + g[5] * k * Math.sin(Math.PI * Math.pow(u, 0.8)) ** 1.3;
    pitch = g[6] * (1 - e) ** 1.5 + g[7] * e * e;
  }
  return solveLeg(s, z, y - hip, pitch, out);
}
